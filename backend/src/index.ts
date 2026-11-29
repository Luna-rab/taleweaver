// API とワーカーを 1 つのプロセスで動かす。コンテナの PID 1 として node を直接起動する。
// npm run を挟むと、docker stop の SIGTERM が node に届かないことがある。

import { serve } from "@hono/node-server";

import { processJobs } from "./application/use-cases/process-jobs.js";
import { createApp } from "./presentation/http/app.js";
import { logger, wire } from "./presentation/wiring.js";
import { startJobWorker } from "./presentation/worker/job-worker.js";

const deps = wire();
const worker = await startJobWorker({
  drain: (signal) => processJobs(deps.processJobs, signal),
  listen: deps.listenForJobs,
  intervalMs: 60_000,
  logger,
});
const app = createApp(deps.app);
const server = serve({ fetch: app.fetch, port: 3000 }, (info) => {
  logger.info("API を起動した", { url: `http://localhost:${info.port}` });
});

// 受け付けを止め、処理中の仕事が終わるのを待ってから DB の接続を閉じる。待ちきれずに強制終了されても、
// 拾った仕事は押さえる時間が切れれば拾い直される。
async function shutdown(signal: NodeJS.Signals): Promise<void> {
  logger.info("止める", { signal });
  const closed = new Promise<void>((resolve) => server.close(() => resolve()));
  await worker.stop();
  await closed;
  await deps.close();
  process.exit(0);
}
process.once("SIGTERM", (signal) => void shutdown(signal));
process.once("SIGINT", (signal) => void shutdown(signal));
