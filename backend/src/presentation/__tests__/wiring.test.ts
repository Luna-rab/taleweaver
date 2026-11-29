import { sql } from "drizzle-orm";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { processJobs } from "../../application/use-cases/process-jobs.js";
import { syncCatalog } from "../../application/use-cases/sync-catalog.js";
import {
  type TestDatabase,
  createTestDatabase,
} from "../../infrastructure/db/__tests__/helpers/test-database.js";
import { startTestServer } from "../../infrastructure/gatcg/__tests__/helpers/test-server.js";
import { card } from "../../infrastructure/gatcg/catalog/__tests__/helpers/gatcg-card.js";
import { logger, runCli, wire } from "../wiring.js";

describe("logger", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  // Logger の details は省いてよく、省く呼び出しが本番にもある（sync-catalog.ts の、取り下げを決めなかったときの warn）。
  it("details を渡さなければ、console に undefined を渡さない", () => {
    const consoles = [
      vi.spyOn(console, "log").mockImplementation(() => {}),
      vi.spyOn(console, "warn").mockImplementation(() => {}),
      vi.spyOn(console, "error").mockImplementation(() => {}),
    ];

    logger.info("m");
    logger.warn("m");
    logger.error("m");

    consoles.forEach((c) => expect(c.mock.calls[0]).not.toContain(undefined));
  });
});

// wire は process.env を読む。DATABASE_URL には、TEST_DATABASE_URL のサーバーにテストごとに作る DB を渡し、
// 開発用の DB にはつながない。.env.development を読むと DATABASE_URL に開発用の DB が入るので、各テストの前に差し替える。
describe("wiring", () => {
  let database: TestDatabase;
  const saved = {
    DATABASE_URL: process.env.DATABASE_URL,
    GATCG_BASE_URL: process.env.GATCG_BASE_URL,
  };
  const savedExitCode = process.exitCode;

  beforeAll(() => {
    if (process.env.S3_REGION === undefined) process.loadEnvFile(".env.development");
  });

  beforeEach(async () => {
    database = await createTestDatabase();
    process.env.DATABASE_URL = database.url;
  });

  afterEach(async () => {
    await database.drop();
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    process.exitCode = savedExitCode;
    vi.restoreAllMocks();
  });

  describe("runCli", () => {
    it("結果を JSON で出し、failed が false なら終了コードを 0 にして、DB の接続を閉じる", async () => {
      const log = vi.spyOn(console, "log").mockImplementation(() => {});
      let captured: Parameters<Parameters<typeof runCli>[0]>[0] | undefined;

      await runCli(
        async (deps) => {
          captured = deps;
          return await processJobs(deps.processJobs);
        },
        () => false,
        "止まった",
      );

      expect(process.exitCode).toBe(0);
      expect(JSON.parse(String(log.mock.calls.at(-1)![0]))).toEqual({
        completed: 0,
        retrying: 0,
        failed: 0,
      });
      await expect(captured!.processJobs.queue.claim(1)).rejects.toThrow();
    });

    it("failed が true なら終了コードを 1 にする", async () => {
      vi.spyOn(console, "log").mockImplementation(() => {});

      await runCli(
        async () => ({ failures: 1 }),
        (summary) => summary.failures > 0,
        "止まった",
      );

      expect(process.exitCode).toBe(1);
    });

    it("run が例外を投げたら、その例外をログに出し、終了コードを 1 にして DB の接続を閉じる", async () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const thrown = new Error("boom");
      let captured: Parameters<Parameters<typeof runCli>[0]>[0] | undefined;

      await runCli(
        async (deps) => {
          captured = deps;
          await deps.processJobs.queue.claim(1);
          throw thrown;
        },
        () => false,
        "止まった",
      );

      expect(process.exitCode).toBe(1);
      expect(error).toHaveBeenCalledWith("止まった", { error: thrown });
      await expect(captured!.processJobs.queue.claim(1)).rejects.toThrow();
    });
  });

  describe("wire", () => {
    it("GATCG_BASE_URL の取得元から取ったカタログを、DATABASE_URL の DB に取り込む", async () => {
      const server = await startTestServer((_, response) => {
        response.writeHead(200, { "content-type": "application/json" });
        response.end(
          JSON.stringify({ data: [card("a"), { name: "no id" }], total_cards: 2, has_more: false }),
        );
      });
      process.env.GATCG_BASE_URL = server.baseUrl;
      const log = vi.spyOn(console, "log").mockImplementation(() => {});
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        await runCli(
          (deps) => syncCatalog(deps.syncCatalog),
          () => false,
          "止まった",
        );
      } finally {
        await server.close();
      }

      expect(server.requests).toHaveLength(1);
      expect(process.exitCode).toBe(0);
      expect(JSON.parse(String(log.mock.calls.at(-1)![0]))).toMatchObject({
        sets: { registered: 1 },
        cards: { registered: 1 },
        withdrawalsDecided: false,
      });
      expect(warn).toHaveBeenCalled();
      const { rows } = await database.db.execute<{ source_id: string }>(
        sql`SELECT source_id FROM card_faces ORDER BY source_id`,
      );
      expect(rows).toEqual([{ source_id: "a" }, { source_id: "a-back" }]);
    });

    it("仕事の通知を DATABASE_URL の DB で受ける", async () => {
      const deps = wire();
      const onNotify = vi.fn();
      const notifications = await deps.listenForJobs(onNotify);
      try {
        // つないだ直後に 1 回呼ぶ。
        expect(onNotify).toHaveBeenCalledTimes(1);
        await database.db.execute(sql`NOTIFY policy_jobs`);
        await vi.waitFor(() => expect(onNotify).toHaveBeenCalledTimes(2));
      } finally {
        await notifications.close();
        await deps.close();
      }
    });
  });
});
