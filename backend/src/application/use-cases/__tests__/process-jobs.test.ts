import { describe, expect, it } from "vitest";

import type { Job, JobFailure, JobQueue } from "../../ports/job-queue.js";
import { MAX_ATTEMPTS, processJobs, retryAfterMs } from "../process-jobs.js";

const silent = { info: () => {}, warn: () => {}, error: () => {} };

describe("retryAfterMs", () => {
  it("1 分から倍にして待ち、MAX_ATTEMPTS 回目の失敗であきらめる", () => {
    expect([1, 2, 3, 4].map(retryAfterMs)).toEqual([60_000, 120_000, 240_000, 480_000]);
    expect(retryAfterMs(MAX_ATTEMPTS)).toBeNull();
  });
});

describe("processJobs", () => {
  it("拾えるものがなくなるまで処理し、失敗した仕事は試し直すかあきらめるかを記録する", async () => {
    const jobs: Job[] = [
      { id: "ok", kind: "work", payload: {}, attempts: 1 },
      { id: "retry", kind: "work", payload: {}, attempts: 1 },
      { id: "unknown", kind: "nobody", payload: {}, attempts: MAX_ATTEMPTS },
    ];
    const completed: string[] = [];
    const failed: [string, JobFailure][] = [];
    const queue: JobQueue = {
      claim: async (limit) => jobs.splice(0, limit),
      complete: async (job) => void completed.push(job.id),
      fail: async (job, failure) => void failed.push([job.id, failure]),
    };
    const handlers = new Map([
      [
        "work",
        async (job: Job) => {
          if (job.id === "retry") throw new Error("boom", { cause: new Error("ECONNRESET") });
        },
      ],
    ]);

    const summary = await processJobs({ queue, handlers, logger: silent });

    expect(summary).toEqual({ completed: 1, retrying: 1, failed: 1 });
    expect(completed).toEqual(["ok"]);
    expect(Object.fromEntries(failed)).toEqual({
      retry: { error: "Error: boom <- Error: ECONNRESET", retryAfterMs: 60_000 },
      unknown: { error: "Error: 処理のない仕事の種類: nobody", retryAfterMs: null },
    });
  });

  it("Error でない値が投げられても、失敗として文字列にして記録する", async () => {
    const jobs: Job[] = [{ id: "odd", kind: "work", payload: {}, attempts: 1 }];
    const failed: JobFailure[] = [];
    const queue: JobQueue = {
      claim: async (limit) => jobs.splice(0, limit),
      complete: async () => {},
      fail: async (_, failure) => void failed.push(failure),
    };
    const handlers = new Map([
      [
        "work",
        async () => {
          throw "文字列を投げた";
        },
      ],
    ]);

    const summary = await processJobs({ queue, handlers, logger: silent });

    expect(summary).toEqual({ completed: 0, retrying: 1, failed: 0 });
    expect(failed).toEqual([{ error: "文字列を投げた", retryAfterMs: 60_000 }]);
  });

  it("中断されたら新しい仕事を拾わず、処理中の仕事は最後まで処理する", async () => {
    const abort = new AbortController();
    const jobs: Job[] = Array.from({ length: 10 }, (_, i) => ({
      id: `j${i}`,
      kind: "work",
      payload: {},
      attempts: 1,
    }));
    const completed: string[] = [];
    const queue: JobQueue = {
      claim: async (limit) => jobs.splice(0, limit),
      complete: async (job) => void completed.push(job.id),
      fail: async () => {},
    };
    // 最初の仕事を処理している間に中断する。並べて拾った残りの 3 件も最後まで処理する。
    const handlers = new Map([["work", async () => abort.abort()]]);

    const summary = await processJobs({ queue, handlers, logger: silent }, abort.signal);

    expect(summary.completed).toBe(4);
    expect(jobs).toHaveLength(6);
  });

  it("キューの操作が例外を投げたら、ほかも新しい仕事を拾わず、全部が止まってから例外を投げる", async () => {
    const jobs: Job[] = Array.from({ length: 10 }, (_, i) => ({
      id: `j${i}`,
      kind: "work",
      payload: {},
      attempts: 1,
    }));
    const completed: string[] = [];
    const broken = Promise.withResolvers<void>();
    const queue: JobQueue = {
      claim: async (limit) => jobs.splice(0, limit),
      complete: async (job) => {
        if (job.id === "j0") {
          broken.resolve();
          throw new Error("接続が切れた");
        }
        completed.push(job.id);
      },
      fail: async () => {},
    };
    // 並べて拾った j1〜j3 は、j0 の complete が例外を投げるまで終わらない。
    const handlers = new Map([
      ["work", async (job: Job) => (job.id === "j0" ? undefined : await broken.promise)],
    ]);

    await expect(processJobs({ queue, handlers, logger: silent })).rejects.toThrow("接続が切れた");

    expect(completed).toEqual(["j1", "j2", "j3"]);
    expect(jobs).toHaveLength(6);
  });
});
