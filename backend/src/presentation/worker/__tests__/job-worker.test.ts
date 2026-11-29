import { describe, expect, it, vi } from "vitest";

import type { ProcessJobsSummary } from "../../../application/use-cases/process-jobs.js";
import { startJobWorker } from "../job-worker.js";

const silent = { info: () => {}, warn: () => {}, error: () => {} };
const none: ProcessJobsSummary = { completed: 0, retrying: 0, failed: 0 };

/** 呼ばれるたびに、外から resolve するまで終わらない drain。 */
function controlledDrain() {
  const pending: (() => void)[] = [];
  const signals: AbortSignal[] = [];
  const drain = (signal: AbortSignal) =>
    new Promise<ProcessJobsSummary>((resolve) => {
      signals.push(signal);
      pending.push(() => resolve(none));
    });
  /** いちばん古い drain を終わらせ、続く処理（回し直しなど）が進むまで待つ。 */
  const finishNext = async () => {
    pending.shift()!();
    await new Promise((resolve) => setImmediate(resolve));
  };
  return { drain, signals, finishNext, calls: () => signals.length };
}

describe("startJobWorker", () => {
  it("回している間に何度通知が来ても重ねず、終わった後に 1 回だけ回し直す", async () => {
    const d = controlledDrain();
    const notifyRef: { notify?: () => void } = {};
    const worker = await startJobWorker({
      drain: d.drain,
      listen: async (onNotify) => {
        notifyRef.notify = onNotify;
        onNotify();
        return { close: async () => {} };
      },
      intervalMs: 60_000,
      logger: silent,
    });
    expect(d.calls()).toBe(1);
    notifyRef.notify!();
    notifyRef.notify!();
    expect(d.calls()).toBe(1);
    await d.finishNext();
    expect(d.calls()).toBe(2);
    await d.finishNext();
    expect(d.calls()).toBe(2);
    await worker.stop();
  });

  it("間隔ごとにも回す", async () => {
    vi.useFakeTimers();
    try {
      const drain = vi.fn(async () => none);
      const worker = await startJobWorker({
        drain,
        listen: async () => ({ close: async () => {} }),
        intervalMs: 1_000,
        logger: silent,
      });
      await vi.advanceTimersByTimeAsync(3_000);
      expect(drain).toHaveBeenCalledTimes(3);
      await worker.stop();
    } finally {
      vi.useRealTimers();
    }
  });

  it("止めた後に通知が来ても回さない", async () => {
    const drain = vi.fn(async () => none);
    const notifyRef: { notify?: () => void } = {};
    const worker = await startJobWorker({
      drain,
      listen: async (onNotify) => {
        notifyRef.notify = onNotify;
        return { close: async () => {} };
      },
      intervalMs: 60_000,
      logger: silent,
    });
    await worker.stop();
    notifyRef.notify!();
    expect(drain).not.toHaveBeenCalled();
  });

  it("処理した仕事があったときだけ、その数をログに出す", async () => {
    const summaries = [{ completed: 1, retrying: 2, failed: 3 }, none];
    const drain = vi.fn(async () => summaries[drain.mock.calls.length - 1]!);
    const info = vi.fn();
    const notifyRef: { notify?: () => void } = {};
    const worker = await startJobWorker({
      drain,
      listen: async (onNotify) => {
        notifyRef.notify = onNotify;
        return { close: async () => {} };
      },
      intervalMs: 60_000,
      logger: { ...silent, info },
    });
    notifyRef.notify!();
    await vi.waitFor(() => expect(info).toHaveBeenCalledWith(expect.any(String), summaries[0]));
    notifyRef.notify!();
    await vi.waitFor(() => expect(drain).toHaveBeenCalledTimes(2));
    await worker.stop();
    expect(info).toHaveBeenCalledTimes(1);
  });

  it("drain が例外を投げてもワーカーは止まらず、例外をログに残して次のきっかけでまた回す", async () => {
    const broken = new Error("DB に繋がらない");
    const drain = vi.fn(async () => {
      if (drain.mock.calls.length === 1) throw broken;
      return none;
    });
    const error = vi.fn();
    const notifyRef: { notify?: () => void } = {};
    const worker = await startJobWorker({
      drain,
      listen: async (onNotify) => {
        notifyRef.notify = onNotify;
        return { close: async () => {} };
      },
      intervalMs: 60_000,
      logger: { ...silent, error },
    });
    notifyRef.notify!();
    await vi.waitFor(() =>
      expect(error).toHaveBeenCalledWith(expect.any(String), { error: broken }),
    );
    notifyRef.notify!();
    await vi.waitFor(() => expect(drain).toHaveBeenCalledTimes(2));
    await worker.stop();
  });

  it("止めると、回している drain に中断を伝えて終わるのを待ち、通知を閉じる", async () => {
    const d = controlledDrain();
    const close = vi.fn(async () => {});
    const worker = await startJobWorker({
      drain: d.drain,
      listen: async (onNotify) => (onNotify(), { close }),
      intervalMs: 60_000,
      logger: silent,
    });
    const stopped = vi.fn();
    const stopping = worker.stop().then(stopped);
    await vi.waitFor(() => expect(d.signals[0]!.aborted).toBe(true));
    expect(close).toHaveBeenCalled();
    expect(stopped).not.toHaveBeenCalled();
    await d.finishNext();
    await stopping;
    expect(stopped).toHaveBeenCalled();
  });
});
