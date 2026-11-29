import type { CardSetEvent } from "../../domain/aggregates/card-set/events.js";
import type { CardEvent } from "../../domain/aggregates/card/events.js";
import type { ImageEvent } from "../../domain/aggregates/image/events.js";
import type { JobRequest } from "../ports/job-queue.js";
import type { Logger } from "../ports/logger.js";
import type { Transaction } from "../ports/unit-of-work.js";
import type { AttachEditionImagesPayload } from "./attach-edition-images.js";

export type DomainEvent = CardEvent | CardSetEvent | ImageEvent;

export type AggregateRef = {
  readonly type: "card" | "card_set" | "image";
  readonly id: string;
};

export const ATTACH_EDITION_IMAGES = "attach-edition-images";

/** イベントを受けて積む仕事。ここに載っていないイベントは何も積まない。 */
export function jobsFor(event: DomainEvent): readonly JobRequest[] {
  switch (event.type) {
    case "CardRegistered":
      return [attachEditionImages({ cardId: event.cardId, editionId: null })];
    case "CardEditionAdded":
      return [attachEditionImages({ cardId: event.cardId, editionId: event.editionId })];
    default:
      return [];
  }
}

function attachEditionImages(payload: AttachEditionImagesPayload): JobRequest {
  return { kind: ATTACH_EDITION_IMAGES, payload };
}

/**
 * 集約が出したイベントをログに残し、イベントから積む仕事を tx で積む。集約を保存したのと同じ tx に渡す。
 * コミットの後に積むと、その間にプロセスが落ちたとき仕事が失われる。
 * イベントは DB に残さない。変わった内容の記録はこのログだけになる。tx がロールバックしたときは、
 * 続けて保存しなかったことを知らせるログが出る。
 */
export async function publish(
  tx: Transaction,
  logger: Logger,
  aggregate: AggregateRef,
  events: readonly DomainEvent[],
): Promise<void> {
  events.forEach((event) => logger.info("イベント", { aggregate, event }));
  const jobs = events.flatMap(jobsFor);
  if (jobs.length > 0) await tx.jobs.enqueue(jobs);
}
