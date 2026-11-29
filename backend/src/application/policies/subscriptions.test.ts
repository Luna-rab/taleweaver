import { randomUUID } from "node:crypto";

import { describe, expect, it } from "vitest";

import { CardEditionId } from "../../domain/value-objects/card-edition-id.js";
import { CardId } from "../../domain/value-objects/card-id.js";
import type { JobRequest } from "../ports/job-queue.js";
import { ATTACH_EDITION_IMAGES, jobsFor, publish } from "./subscriptions.js";

const cardId = CardId(randomUUID());
const editionId = CardEditionId(randomUUID());

describe("jobsFor", () => {
  it("CardRegistered はカードの全エディション、CardEditionAdded と CardEditionReinstated はそのエディションの画像の仕事を積む", () => {
    expect(jobsFor({ type: "CardRegistered", cardId })).toEqual([
      { kind: ATTACH_EDITION_IMAGES, payload: { cardId, editionId: null } },
    ]);
    expect(jobsFor({ type: "CardEditionAdded", cardId, editionId })).toEqual([
      { kind: ATTACH_EDITION_IMAGES, payload: { cardId, editionId } },
    ]);
    expect(jobsFor({ type: "CardEditionReinstated", cardId, editionId })).toEqual([
      { kind: ATTACH_EDITION_IMAGES, payload: { cardId, editionId } },
    ]);
  });

  it("ポリシーを結んでいないイベントは何も積まない", () => {
    expect(jobsFor({ type: "CardWithdrawn", cardId })).toEqual([]);
    expect(jobsFor({ type: "CardReinstated", cardId })).toEqual([]);
  });
});

describe("publish", () => {
  it("イベントをログに出し、積む仕事があるときだけ enqueue を呼ぶ", async () => {
    const calls: (readonly JobRequest[])[] = [];
    const logged: unknown[] = [];
    const tx = {
      jobs: { enqueue: async (jobs: readonly JobRequest[]) => void calls.push(jobs) },
    };
    const logger = {
      info: (_: string, details?: Record<string, unknown>) => void logged.push(details!.event),
      warn: () => {},
      error: () => {},
    };
    const withdrawn = { type: "CardWithdrawn", cardId } as const;
    await publish(tx, logger, { type: "card", id: cardId }, [withdrawn]);
    expect(calls).toEqual([]);
    await publish(tx, logger, { type: "card", id: cardId }, [
      { type: "CardRegistered", cardId },
      { type: "CardEditionAdded", cardId, editionId },
    ]);
    expect(calls.map((jobs) => jobs.length)).toEqual([2]);
    expect(logged).toHaveLength(3);
  });
});
