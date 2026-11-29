import { z } from "zod";

import { CardAggregate } from "../../domain/aggregates/card/card-aggregate.js";
import type { Card } from "../../domain/aggregates/card/entities/card.js";
import { ImageAggregate } from "../../domain/aggregates/image/image-aggregate.js";
import type { ImageOperations } from "../../domain/aggregates/image/operations.js";
import type { IdGenerator } from "../../domain/ports/id-generator.js";
import { CardEditionId } from "../../domain/value-objects/card-edition-id.js";
import { CardId } from "../../domain/value-objects/card-id.js";
import { FaceSide } from "../../domain/value-objects/face-side.js";
import type { ImageId } from "../../domain/value-objects/image-id.js";
import type { ImageSourcePath } from "../../domain/value-objects/image-source-path.js";
import type { ImageStorage } from "../ports/image-storage.js";
import type { Logger } from "../ports/logger.js";
import type { SourceImageFetcher } from "../ports/source-image-fetcher.js";
import type { UnitOfWork } from "../ports/unit-of-work.js";
import type { JobHandler } from "../use-cases/process-jobs.js";
import { sequential } from "../utils/sequential.js";
import { saveAndPublish } from "./subscriptions.js";

export type AttachEditionImagesDeps = {
  readonly unitOfWork: UnitOfWork;
  readonly fetcher: SourceImageFetcher;
  readonly storage: ImageStorage;
  readonly ids: IdGenerator;
  readonly newStorageKey: ImageOperations["newStorageKey"];
  readonly logger: Logger;
  readonly now: () => Date;
};

type TargetFace = {
  readonly editionId: CardEditionId;
  readonly side: FaceSide;
  readonly imageSourcePath: ImageSourcePath;
};

/** editionId が null なら、カードの全エディションを見る（CardRegistered から積んだとき）。 */
export type AttachEditionImagesPayload = {
  readonly cardId: CardId;
  readonly editionId: CardEditionId | null;
};

// payload は DB から読むので、積んだときの形のままとは限らない。合わなければ ZodError で仕事を失敗させる。
const payloadSchema = z.object({
  cardId: z.uuid().transform(CardId),
  editionId: z.uuid().transform(CardEditionId).nullable(),
}) satisfies z.ZodType<AttachEditionImagesPayload, unknown>;

/**
 * CardRegistered と CardEditionAdded から積んだ仕事を受けて、エディションの面の画像を取得し、保存して
 * 面に結び付ける。仕事は id しか持たないので、今のカードを読み、画像のない面だけを選ぶ。そのため何度
 * 試しても、結び付け終えた面を取り直さない。
 */
export function attachEditionImages(deps: AttachEditionImagesDeps): JobHandler {
  return async (job) => {
    const { cardId, editionId } = payloadSchema.parse(job.payload);
    const card = await deps.unitOfWork.run((tx) => tx.cards.findById(cardId));
    if (card === null) throw new Error(`カードがない: ${cardId}`);
    await sequential(facesToAttach(card, editionId), (face) => attachFace(deps, card.id, face));
  };
}

/**
 * editionId が null ならカードの全エディション、そうでなければそのエディションから、画像のない面を選ぶ。
 * 取り下げたエディションは選ばない。取得元から消えたエディションの画像は取得元にも無いため。
 */
function facesToAttach(card: Card, editionId: CardEditionId | null): readonly TargetFace[] {
  return card.editions
    .filter((e) => e.withdrawnAt === null && (editionId === null || e.id === editionId))
    .flatMap((e) =>
      [
        { side: FaceSide("front"), face: e.front },
        ...(e.back === null ? [] : [{ side: FaceSide("back"), face: e.back }]),
      ]
        .filter(({ face }) => face.imageId === null)
        .map(({ side, face }) => ({
          editionId: e.id,
          side,
          imageSourcePath: face.imageSourcePath,
        })),
    );
}

/**
 * 面 1 つの画像を取得し、ファイルを置いてから、画像と面への結び付けを 1 つのトランザクションで保存する。
 * 保存に失敗するとファイルだけが残るが、どこからも参照されないので害はない。
 */
async function attachFace(deps: AttachEditionImagesDeps, cardId: CardId, face: TargetFace) {
  const download = await deps.fetcher.fetch(face.imageSourcePath);
  const decision = await ImageAggregate.execute(
    { type: "RegisterSourceImage", fetched: download.result, at: deps.now() },
    {
      findById: (id) => deps.unitOfWork.run((tx) => tx.images.findById(id)),
      newImageId: () => deps.ids.newImageId(),
      newStorageKey: deps.newStorageKey,
    },
  );
  if (decision.kind === "rejected") {
    // 面は画像のないまま残る。もう一度取得させるイベントが出るまで取り直さない。
    deps.logger.warn("画像を登録しなかった", { cardId, ...face, reason: decision.reason });
    return;
  }
  // accepted になるのは取得できたときだけなので、bytes がある。
  const { bytes } = download as { readonly bytes: Uint8Array };
  const { state } = decision.aggregate;
  await deps.storage.put(state.storageKey, bytes, state.contentType);

  await deps.unitOfWork.run(async (tx) => {
    // 前の面を結び付けると版が上がるので、面ごとにこのトランザクションで読み直す。
    const card = await CardAggregate.load(cardId, { findById: (id) => tx.cards.findById(id) });
    // 同じカードの別の仕事（全エディションの仕事と、足したエディションの仕事など）が、取得している間に
    // 先に結び付けていれば、済んだものとして画像を保存しない。置いたファイルは、どこからも参照されずに残る。
    if (imageIdOf(card.state, face) !== null) {
      deps.logger.info("別の仕事が先に画像を結び付けていた", { cardId, ...face });
      return;
    }
    await saveAndPublish(tx, deps.logger, { type: "image", id: state.id }, decision.events, () =>
      tx.images.save(state),
    );

    const attached = card.execute({
      type: "AttachEditionImage",
      editionId: face.editionId,
      side: face.side,
      imageId: state.id,
    });
    // AttachEditionImage は拒否しない。
    /* v8 ignore else -- @preserve AttachEditionImage は rejected を返さない */
    if (attached.kind === "accepted") {
      await saveAndPublish(tx, deps.logger, { type: "card", id: cardId }, attached.events, () =>
        tx.cards.save(card.state),
      );
    }
  });
}

function imageIdOf(card: Card, face: TargetFace): ImageId | null {
  const edition = card.editions.find((e) => e.id === face.editionId);
  const target = face.side === "front" ? edition?.front : edition?.back;
  return target?.imageId ?? null;
}
