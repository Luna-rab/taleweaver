import type { Logger } from "../../application/ports/logger.js";
import type { ProcessJobsSummary } from "../../application/use-cases/process-jobs.js";

export type JobWorkerDeps = {
  /** 拾える仕事がなくなるまで処理する。signal が中断されたら新しい仕事を拾わない。 */
  readonly drain: (signal: AbortSignal) => Promise<ProcessJobsSummary>;
  /** 仕事が積まれるたびに onNotify を呼ぶ通知を始める。始めた直後にも 1 回呼ぶ。 */
  readonly listen: (onNotify: () => void) => Promise<{ close(): Promise<void> }>;
  /**
   * 通知の来ない仕事を拾う間隔。試し直しを待つ仕事と、処理中に落ちて押さえる時間が切れた仕事は、
   * 時刻が過ぎるだけで拾えるようになり、通知が来ない。
   */
  readonly intervalMs: number;
  readonly logger: Logger;
};

export type JobWorker = {
  /** 新しい仕事を拾うのをやめ、処理中の仕事が終わるのを待つ。 */
  stop(): Promise<void>;
};

/** 仕事が積まれたという通知と、一定の間隔の両方をきっかけに、積まれた仕事を処理する。 */
export async function startJobWorker(deps: JobWorkerDeps): Promise<JobWorker> {
  const drainer = new Drainer(deps.drain, deps.logger);
  const notifications = await deps.listen(() => drainer.request());
  const timer = setInterval(() => drainer.request(), deps.intervalMs);
  return {
    stop: async () => {
      clearInterval(timer);
      await notifications.close();
      await drainer.stop();
    },
  };
}

// drain を重ねずに回す。回している間に頼まれたら、終わった後にもう 1 回だけ回す。
// 回している間に積まれた仕事を、次の通知や間隔まで待たせないため。
// 回しているかどうかを覚えるので、例外として #running と #again に代入し直す。
class Drainer {
  readonly #drain: JobWorkerDeps["drain"];
  readonly #logger: Logger;
  readonly #abort = new AbortController();
  #running: Promise<void> | null = null;
  #again = false;

  constructor(drain: JobWorkerDeps["drain"], logger: Logger) {
    this.#drain = drain;
    this.#logger = logger;
  }

  request(): void {
    if (this.#abort.signal.aborted) return;
    if (this.#running !== null) {
      this.#again = true;
      return;
    }
    this.#running = this.#loop().finally(() => {
      this.#running = null;
    });
  }

  async stop(): Promise<void> {
    this.#abort.abort();
    await this.#running;
  }

  async #loop(): Promise<void> {
    this.#again = false;
    try {
      const summary = await this.#drain(this.#abort.signal);
      if (summary.completed + summary.retrying + summary.failed > 0) {
        this.#logger.info("仕事を処理した", summary);
      }
    } catch (error) {
      this.#logger.error("仕事の処理が止まった", { error });
    }
    if (this.#again && !this.#abort.signal.aborted) await this.#loop();
  }
}
