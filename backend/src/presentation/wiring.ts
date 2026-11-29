import { attachEditionImages } from "../application/policies/attach-edition-images.js";
import { ATTACH_EDITION_IMAGES } from "../application/policies/subscriptions.js";
import type { Logger } from "../application/ports/logger.js";
import { boardCommands } from "../application/use-cases/board-commands.js";
import type { ProcessJobsDeps } from "../application/use-cases/process-jobs.js";
import type { SyncCatalogDeps } from "../application/use-cases/sync-catalog.js";
import { loadConfig } from "../infrastructure/config.js";
import { connect } from "../infrastructure/db/client.js";
import { type JobNotifications, listenForJobs } from "../infrastructure/db/job-notifications.js";
import { DrizzleJobQueue } from "../infrastructure/db/job-queue.js";
import { DrizzleBoardQueries } from "../infrastructure/db/queries/board-queries.js";
import { DrizzleCatalogQueries } from "../infrastructure/db/queries/catalog-queries.js";
import { DrizzleUnitOfWork } from "../infrastructure/db/unit-of-work.js";
import { GatcgCatalogSource } from "../infrastructure/gatcg/catalog/catalog-source.js";
import { fetchAllCards } from "../infrastructure/gatcg/catalog/client.js";
import { GatcgSourceImageFetcher } from "../infrastructure/gatcg/source-image-fetcher.js";
import { UuidV7IdGenerator } from "../infrastructure/id-generator.js";
import { S3ImageStorage } from "../infrastructure/storage/s3-image-storage.js";
import { newStorageKey } from "../infrastructure/storage/storage-key.js";
import type { AppDeps } from "./http/app.js";

export const logger: Logger = {
  info: (message, details) => console.log(message, details ?? ""),
  warn: (message, details) => console.warn(message, details ?? ""),
  error: (message, details) => console.error(message, details ?? ""),
};

const now = () => new Date();

/** サーバーと CLI が使う実装を組み立てる。使い終えたら close を呼び、DB の接続を閉じる。 */
export function wire(): {
  syncCatalog: SyncCatalogDeps;
  processJobs: ProcessJobsDeps;
  app: AppDeps;
  /** 仕事が積まれたら onNotify を呼ぶ。ワーカーだけが使い、DB の接続を 1 本持ち続ける。 */
  listenForJobs: (onNotify: () => void) => Promise<JobNotifications>;
  close: () => Promise<void>;
} {
  const config = loadConfig();
  const { db, close } = connect(config.DATABASE_URL);
  const ids = new UuidV7IdGenerator();
  const unitOfWork = new DrizzleUnitOfWork(db);
  const handlers = new Map([
    [
      ATTACH_EDITION_IMAGES,
      attachEditionImages({
        unitOfWork,
        fetcher: new GatcgSourceImageFetcher(config.GATCG_BASE_URL),
        storage: new S3ImageStorage(config),
        ids,
        newStorageKey,
        logger,
        now,
      }),
    ],
  ]);
  return {
    syncCatalog: {
      source: new GatcgCatalogSource(() => fetchAllCards(config.GATCG_BASE_URL)),
      unitOfWork,
      ids,
      logger,
      now,
    },
    processJobs: { queue: new DrizzleJobQueue(db), handlers, logger },
    app: {
      catalog: new DrizzleCatalogQueries(db),
      boards: new DrizzleBoardQueries(db),
      boardCommands: boardCommands({ unitOfWork, ids, logger, now }),
    },
    listenForJobs: (onNotify) => listenForJobs(config.DATABASE_URL, onNotify, logger),
    close,
  };
}

/**
 * CLI を 1 回動かす。結果を JSON で出し、failed なら終了コードを 1 にする。例外で止まっても 1 にし、
 * 最後に DB の接続を閉じる。
 */
export async function runCli<S>(
  run: (deps: Pick<ReturnType<typeof wire>, "syncCatalog" | "processJobs">) => Promise<S>,
  failed: (summary: S) => boolean,
  stoppedMessage: string,
): Promise<void> {
  const deps = wire();
  try {
    const summary = await run(deps);
    console.log(JSON.stringify(summary, null, 2));
    process.exitCode = failed(summary) ? 1 : 0;
  } catch (error) {
    logger.error(stoppedMessage, { error });
    process.exitCode = 1;
  } finally {
    await deps.close();
  }
}
