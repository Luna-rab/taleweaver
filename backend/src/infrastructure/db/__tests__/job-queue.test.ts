import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { Job, JobRequest } from "../../../application/ports/job-queue.js";
import { DrizzleJobQueue } from "../job-queue.js";
import { policyJobs } from "../schema.js";
import { DrizzleUnitOfWork } from "../unit-of-work.js";
import { createTestDatabase, type TestDatabase } from "./helpers/test-database.js";

let database: TestDatabase;
let uow: DrizzleUnitOfWork;
let queue: DrizzleJobQueue;

beforeAll(async () => {
  database = await createTestDatabase();
  uow = new DrizzleUnitOfWork(database.db);
  queue = new DrizzleJobQueue(database.db);
});

afterAll(async () => {
  await database.drop();
});

beforeEach(async () => {
  await database.db.delete(policyJobs);
});

/** 1 件ずつ別のトランザクションで積む。run_after の既定値はトランザクションの開始時刻なので、積んだ順に並ぶ。 */
async function enqueue(...jobs: JobRequest[]): Promise<void> {
  for (const job of jobs) await uow.run((tx) => tx.jobs.enqueue([job]));
}

function request(kind: string): JobRequest {
  return { kind, payload: { cardId: `${kind}-card` } };
}

async function claimOne(): Promise<Job> {
  const [job] = await queue.claim(1);
  if (job === undefined) throw new Error("拾える仕事がない");
  return job;
}

/** 押さえる時間や試し直しの待ちが切れたことにする。 */
async function expire(job: Job): Promise<void> {
  await database.db.execute(
    sql`UPDATE ${policyJobs} SET run_after = now() - interval '1 second' WHERE id = ${job.id}`,
  );
}

/** run_after が DB の今から何秒先か。 */
async function secondsUntilRun(job: Job): Promise<number> {
  const { rows } = await database.db.execute<{ seconds: number }>(
    sql`SELECT extract(epoch FROM run_after - now())::float8 AS seconds FROM ${policyJobs} WHERE id = ${job.id}`,
  );
  return rows[0]!.seconds;
}

async function row(job: Job) {
  const [found] = await database.db.select().from(policyJobs).where(eq(policyJobs.id, job.id));
  return found;
}

describe("DrizzleJobQueue", () => {
  it("積んだ仕事を、試行の回数を 1 にして kind と payload ごと拾う", async () => {
    await enqueue(request("a"));
    expect(await queue.claim(10)).toEqual([
      { id: expect.any(String), kind: "a", payload: { cardId: "a-card" }, attempts: 1 },
    ]);
  });

  it("拾える仕事がなければ空の配列を返す", async () => {
    expect(await queue.claim(10)).toEqual([]);
  });

  // 返す配列の並びは約束しない。どれを拾うかだけが積んだ順で決まる。
  it("limit 件まで、先に積んだ仕事から拾う", async () => {
    await enqueue(request("a"), request("b"), request("c"));
    expect((await queue.claim(2)).map((j) => j.kind).toSorted()).toEqual(["a", "b"]);
    expect((await queue.claim(2)).map((j) => j.kind)).toEqual(["c"]);
  });

  it("拾った仕事は 5 分のあいだ拾えず、その後に complete も fail もされていなければまた拾える", async () => {
    await enqueue(request("a"));
    const job = await claimOne();

    expect(await queue.claim(10)).toEqual([]);
    const seconds = await secondsUntilRun(job);
    expect(seconds).toBeGreaterThan(5 * 60 - 5);
    expect(seconds).toBeLessThanOrEqual(5 * 60);

    await expire(job);
    expect(await queue.claim(10)).toEqual([{ ...job, attempts: 2 }]);
  });

  it("同時に拾っても、同じ仕事を 2 か所で拾わない", async () => {
    await enqueue(request("a"), request("b"));
    const claimed = (await Promise.all([queue.claim(1), queue.claim(1), queue.claim(1)])).flat();
    expect(claimed.map((j) => j.kind).toSorted()).toEqual(["a", "b"]);
  });

  it("complete した仕事は消え、二度と拾わない", async () => {
    await enqueue(request("a"));
    const job = await claimOne();
    await queue.complete(job);

    expect(await row(job)).toBeUndefined();
  });

  it("試し直す仕事は、失敗を記録して retryAfterMs 後まで拾わず、その後に試行の回数を増やして拾う", async () => {
    await enqueue(request("a"));
    const job = await claimOne();
    await queue.fail(job, { error: "Error: boom", retryAfterMs: 90_500 });

    expect(await queue.claim(10)).toEqual([]);
    const seconds = await secondsUntilRun(job);
    expect(seconds).toBeGreaterThan(90.5 - 5);
    expect(seconds).toBeLessThanOrEqual(90.5);
    expect(await row(job)).toMatchObject({ lastError: "Error: boom", failedAt: null });

    await expire(job);
    expect(await queue.claim(10)).toEqual([{ ...job, attempts: 2 }]);
  });

  it("あきらめた仕事は、失敗を記録して残し、待ちが過ぎても拾わない", async () => {
    await enqueue(request("a"));
    const job = await claimOne();
    await queue.fail(job, { error: "Error: boom", retryAfterMs: null });

    expect(await row(job)).toMatchObject({ lastError: "Error: boom", failedAt: expect.any(Date) });
    await expire(job);
    expect(await queue.claim(10)).toEqual([]);
  });

  it("形の合わない行は返さずに試し直さない失敗として記録し、ほかの仕事は返す", async () => {
    await enqueue(request("broken"), request("ok"));
    // 拾うと 1 増えるので、-5 は拾った後も試行の回数として合わない。
    await database.db.execute(sql`UPDATE ${policyJobs} SET attempts = -5 WHERE kind = 'broken'`);

    expect((await queue.claim(10)).map((j) => j.kind)).toEqual(["ok"]);
    const [broken] = await database.db
      .select()
      .from(policyJobs)
      .where(eq(policyJobs.kind, "broken"));
    expect(broken).toMatchObject({
      lastError: expect.stringContaining("CorruptRowError"),
      failedAt: expect.any(Date),
    });
  });
});
