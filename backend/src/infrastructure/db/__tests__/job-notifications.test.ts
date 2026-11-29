import { Client } from "pg";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import type { Logger } from "../../../application/ports/logger.js";
import { JOB_CHANNEL, type JobNotifications, listenForJobs } from "../job-notifications.js";
import { DrizzleUnitOfWork } from "../unit-of-work.js";
import { createTestDatabase, type TestDatabase, testDatabaseUrl } from "./helpers/test-database.js";

const RECONNECT_MS = 5_000;

let database: TestDatabase;
let uow: DrizzleUnitOfWork;
let name: string;
/** 接続を切ったり、DB への接続を止めたりする管理用の接続。テスト用の DB の外につなぐ。 */
let admin: Client;
/** close していない listener。テストが途中で失敗しても、afterEach で閉じる。 */
let open: JobNotifications[] = [];

beforeAll(async () => {
  database = await createTestDatabase();
  uow = new DrizzleUnitOfWork(database.db);
  name = new URL(database.url).pathname.slice(1);
  admin = new Client({ connectionString: testDatabaseUrl() });
  await admin.connect();
});

afterAll(async () => {
  await admin.end();
  await database.drop();
});

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  await allowConnections(true);
  await Promise.all(open.map((n) => n.close()));
  open = [];
  // 閉じた接続のバックエンドが消えるのを待つ。残っていると、次のテストが切る接続を 1 つに決められない。
  while ((await listeners()) > 0);
});

/** LISTEN している接続のバックエンドの数。 */
async function listeners(): Promise<number> {
  const { rows } = await admin.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = $1 AND query = $2`,
    [name, `LISTEN ${JOB_CHANNEL}`],
  );
  return rows[0]!.n;
}

/**
 * check が真になるまで待つ。偽のタイマーを進めないよう、vi.waitFor ではなく setImmediate で回す。
 * vi.waitFor は偽のタイマーを使っている間、確かめるたびにタイマーを進めてしまう。
 */
async function until(check: () => boolean): Promise<void> {
  while (!check()) await new Promise((resolve) => setImmediate(resolve));
}

/** onNotify と logger.warn の呼ばれた回数を数えながら、仕事の通知を受け始める。 */
async function listen(): Promise<{
  notifications: JobNotifications;
  notified: () => number;
  warned: () => number;
}> {
  const counts = { notified: 0, warned: 0 };
  const logger: Logger = {
    info: () => {},
    warn: () => {
      counts.warned += 1;
    },
    error: () => {},
  };
  const notifications = await listenForJobs(
    database.url,
    () => {
      counts.notified += 1;
    },
    logger,
  );
  open = [...open, notifications];
  const close = async () => {
    open = open.filter((n) => n !== notifications);
    await notifications.close();
  };
  return { notifications: { close }, notified: () => counts.notified, warned: () => counts.warned };
}

async function enqueue(): Promise<void> {
  await uow.run((tx) => tx.jobs.enqueue([{ kind: "k", payload: {} }]));
}

/** LISTEN している接続を、DB の側から切る。 */
async function terminateListener(): Promise<void> {
  const { rowCount } = await admin.query(
    `SELECT pg_terminate_backend(pid) FROM pg_stat_activity
     WHERE datname = $1 AND query = $2`,
    [name, `LISTEN ${JOB_CHANNEL}`],
  );
  expect(rowCount).toBe(1);
}

async function allowConnections(allow: boolean): Promise<void> {
  await admin.query(`ALTER DATABASE ${name} WITH ALLOW_CONNECTIONS ${allow}`);
}

/** RECONNECT_MS を待つ代わりに偽のタイマーを進める。つなぎ直しの connect はタイマーの中で同期的に始まる。 */
function elapseReconnectWait(): void {
  vi.advanceTimersByTime(RECONNECT_MS);
}

/** 偽にするのはつなぎ直しを待つタイマーだけ。ソケットの読み書きは本物のまま動かす。 */
function useFakeTimers(): void {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
}

describe("listenForJobs", () => {
  it("つないだ直後に 1 回 onNotify を呼び、その後は仕事を積んだトランザクションがコミットするたびに呼ぶ", async () => {
    const { notifications, notified } = await listen();
    expect(notified()).toBe(1);

    await enqueue();
    await until(() => notified() === 2);
    await enqueue();
    await until(() => notified() === 3);

    await notifications.close();
  });

  it("最初の接続に失敗したら、例外を投げる", async () => {
    const url = new URL(database.url);
    url.pathname = "/taleweaver_test_missing";
    await expect(listenForJobs(url.toString(), () => {}, console)).rejects.toMatchObject({
      code: "3D000",
    });
  });

  it("接続が切れたら RECONNECT_MS 後につなぎ直し、直後に onNotify を呼び、その後の通知も受ける", async () => {
    const { notifications, notified, warned } = await listen();
    useFakeTimers();

    await terminateListener();
    await until(() => warned() === 1);
    elapseReconnectWait();
    await until(() => notified() === 2);

    await enqueue();
    await until(() => notified() === 3);
    // 切れた接続は error を 2 回と end を出すが、つなぎ直すのは 1 回だけ。
    expect(warned()).toBe(1);
    expect(await listeners()).toBe(1);
    await notifications.close();
  });

  it("つなぎ直しに失敗したら、また RECONNECT_MS 待ってつなぎ直す", async () => {
    const { notifications, notified, warned } = await listen();
    useFakeTimers();

    await allowConnections(false);
    await terminateListener();
    await until(() => warned() === 1);
    elapseReconnectWait();
    await until(() => warned() === 2);
    expect(notified()).toBe(1);

    await allowConnections(true);
    elapseReconnectWait();
    await until(() => notified() === 2);
    await notifications.close();
  });

  it("つなぎ直しを待っている間に close すると、つなぎ直さない", async () => {
    const { notifications, warned } = await listen();
    useFakeTimers();

    await terminateListener();
    await until(() => warned() === 1);
    await notifications.close();

    const connect = vi.spyOn(Client.prototype, "connect");
    elapseReconnectWait();
    expect(connect).not.toHaveBeenCalled();
  });

  it("つなぎ直している最中に close すると、つないだ接続を閉じ、onNotify を呼ばない", async () => {
    const { notifications, notified, warned } = await listen();
    useFakeTimers();

    await terminateListener();
    await until(() => warned() === 1);
    const end = vi.spyOn(Client.prototype, "end");
    elapseReconnectWait();
    await notifications.close();

    await until(() => end.mock.calls.length === 1);
    await end.mock.results[0]!.value;
    expect(notified()).toBe(1);
  });

  it("つなぎ直しに失敗している最中に close すると、もうつなぎ直さない", async () => {
    const { notifications, warned } = await listen();
    useFakeTimers();

    await allowConnections(false);
    await terminateListener();
    await until(() => warned() === 1);
    elapseReconnectWait();
    await notifications.close();
    await until(() => warned() === 2);

    await allowConnections(true);
    const connect = vi.spyOn(Client.prototype, "connect");
    elapseReconnectWait();
    expect(connect).not.toHaveBeenCalled();
  });
});
