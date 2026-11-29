import { Client } from "pg";

import type { Logger } from "../../application/ports/logger.js";

/** 仕事を積んだことを知らせる Postgres の通知のチャンネル。DrizzleJobWriter が送り、ワーカーが受ける。 */
export const JOB_CHANNEL = "policy_jobs";

export const RECONNECT_MS = 5_000;

export type JobNotifications = {
  /** LISTEN をやめて接続を閉じる。つなぎ直しの待ちも止める。 */
  close(): Promise<void>;
};

/**
 * 仕事が積まれるたびに onNotify を呼ぶ。つないだ直後と、つなぎ直した直後にも 1 回呼ぶ。
 * 通知は、コミットした時点で LISTEN している接続にだけ届き、切れていた間のものは二度と届かないため。
 * 最初の接続に失敗したら例外を投げる。その後に切れたら、RECONNECT_MS ごとにつなぎ直す。
 */
export async function listenForJobs(
  url: string,
  onNotify: () => void,
  logger: Logger,
): Promise<JobNotifications> {
  const listener = new Listener(url, onNotify, logger);
  await listener.connect();
  return listener;
}

// プールの接続は返すとほかの用途に使い回され、LISTEN が切れる。専用の接続を 1 本持ち続ける。
// 接続を付け替えるので、例外として #client などに代入し直す。
class Listener implements JobNotifications {
  readonly #url: string;
  readonly #onNotify: () => void;
  readonly #logger: Logger;
  #client: Client | null = null;
  #retry: NodeJS.Timeout | null = null;
  #closed = false;

  constructor(url: string, onNotify: () => void, logger: Logger) {
    this.#url = url;
    this.#onNotify = onNotify;
    this.#logger = logger;
  }

  async connect(): Promise<void> {
    const client = new Client({ connectionString: this.#url });
    client.on("notification", () => this.#onNotify());
    client.on("error", (error) => this.#lost(client, error));
    client.on("end", () => this.#lost(client, null));
    try {
      await client.connect();
      await client.query(`LISTEN ${JOB_CHANNEL}`);
    } catch (error) {
      await client.end().catch(() => {});
      throw error;
    }
    // つなぎ直している間に close されたら、つないだ接続をそのまま閉じる。
    if (this.#closed) {
      await client.end();
      return;
    }
    this.#client = client;
    this.#onNotify();
  }

  async close(): Promise<void> {
    this.#closed = true;
    if (this.#retry !== null) clearTimeout(this.#retry);
    await this.#client?.end();
  }

  /** 使っている接続が切れたら、捨ててつなぎ直す。閉じた後と、捨てた接続の知らせは無視する。 */
  #lost(client: Client, error: Error | null): void {
    if (this.#closed || this.#client !== client) return;
    this.#client = null;
    this.#logger.warn("仕事の通知を受ける接続が切れたので、つなぎ直す", { error: error?.message });
    void client.end().catch(() => {});
    this.#reconnectLater();
  }

  #reconnectLater(): void {
    this.#retry = setTimeout(() => {
      this.#retry = null;
      this.connect().catch((error: unknown) => {
        this.#logger.warn("仕事の通知を受ける接続をつなぎ直せなかった", { error });
        if (!this.#closed) this.#reconnectLater();
      });
    }, RECONNECT_MS);
  }
}
