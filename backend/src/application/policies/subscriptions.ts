import type { BoardEvent } from "../../domain/aggregates/board/events.js";
import type { CardSetEvent } from "../../domain/aggregates/card-set/events.js";
import type { CardEvent } from "../../domain/aggregates/card/events.js";
import type { ImageEvent } from "../../domain/aggregates/image/events.js";
import type { JobRequest } from "../ports/job-queue.js";
import type { Logger } from "../ports/logger.js";
import type { Transaction } from "../ports/unit-of-work.js";
import type { AttachEditionImagesPayload } from "./attach-edition-images.js";

export type DomainEvent = BoardEvent | CardEvent | CardSetEvent | ImageEvent;

export type AggregateRef = {
  readonly type: "board" | "card" | "card_set" | "image";
  readonly id: string;
};

export const ATTACH_EDITION_IMAGES = "attach-edition-images";

/** イベントを受けて積む仕事。ここに載っていないイベントは何も積まない。 */
export function jobsFor(event: DomainEvent): readonly JobRequest[] {
  switch (event.type) {
    case "CardRegistered":
      return [attachImagesJob({ cardId: event.cardId, editionId: null })];
    // 取り下げたエディションは画像の仕事が選ばないので、取り下げている間に積まれた仕事では画像が付かない。
    // 戻ったときにもう一度積む。カードの取り下げはエディションを取り下げないので、CardReinstated では積まない。
    case "CardEditionAdded":
    case "CardEditionReinstated":
      return [attachImagesJob({ cardId: event.cardId, editionId: event.editionId })];
    default:
      return [];
  }
}

function attachImagesJob(payload: AttachEditionImagesPayload): JobRequest {
  return { kind: ATTACH_EDITION_IMAGES, payload };
}

/**
 * events が空でなければ、save で集約の状態を書いてから publish する。書いたら true を返す。
 * 状態を書いたのに仕事を積み忘れることがないよう、保存はこれを通す。
 */
export async function saveAndPublish(
  tx: Pick<Transaction, "jobs">,
  logger: Logger,
  aggregate: AggregateRef,
  events: readonly DomainEvent[],
  save: () => Promise<void>,
): Promise<boolean> {
  if (events.length === 0) return false;
  await save();
  await publish(tx, logger, aggregate, events);
  return true;
}

/**
 * 集約が出したイベントをログに残し、イベントから積む仕事を tx で積む。集約を保存したのと同じ tx に渡す。
 * コミットの後に積むと、その間にプロセスが落ちたとき仕事が失われる。
 * イベントは DB に残さない。変わった内容の記録はこのログだけになる。tx がロールバックしたときは、
 * 続けて保存しなかったことを知らせるログが出る。
 */
export async function publish(
  tx: Pick<Transaction, "jobs">,
  logger: Logger,
  aggregate: AggregateRef,
  events: readonly DomainEvent[],
): Promise<void> {
  events.forEach((event) => logger.info("イベント", { aggregate, event }));
  const jobs = events.flatMap(jobsFor);
  if (jobs.length > 0) await tx.jobs.enqueue(jobs);
}
