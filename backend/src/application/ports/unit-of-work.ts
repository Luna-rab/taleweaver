import type { BoardRepository } from "../../domain/ports/board-repository.js";
import type { CardRepository } from "../../domain/ports/card-repository.js";
import type { CardSetRepository } from "../../domain/ports/card-set-repository.js";
import type { ImageRepository } from "../../domain/ports/image-repository.js";
import type { BoardViewReader } from "../queries/board-queries.js";
import type { JobRequest } from "./job-queue.js";

/**
 * 1 つの DB トランザクション。callback が解決すればコミットし、例外を投げればロールバックして同じ例外を投げる。
 * 集約の状態と、そのイベントから積む仕事を同じトランザクションで書き、状態だけが変わって仕事が失われないようにする。
 */
export interface UnitOfWork {
  run<T>(work: (tx: Transaction) => Promise<T>): Promise<T>;
}

/** トランザクションに結び付いた repository と、仕事の積み先。 */
export type Transaction = {
  readonly boards: BoardRepository;
  readonly boardViews: BoardViewReader;
  readonly cards: CardRepository;
  readonly cardSets: CardSetRepository;
  readonly images: ImageRepository;
  readonly jobs: JobWriter;
};

export interface JobWriter {
  /** 仕事を policy_jobs に積む。すぐに拾える。 */
  enqueue(jobs: readonly JobRequest[]): Promise<void>;
}
