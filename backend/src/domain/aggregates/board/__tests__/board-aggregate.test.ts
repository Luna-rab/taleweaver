import { randomUUID } from "node:crypto";

import { describe, expect, it } from "vitest";

import { BoardId } from "../../../value-objects/board-id.js";
import { BoardName } from "../../../value-objects/board-name.js";
import { BoardAggregate } from "../board-aggregate.js";
import type { Board } from "../entities/board.js";
import type { BoardOperations } from "../operations.js";

const ID = BoardId(randomUUID());
const CREATED_AT = new Date("2026-11-01T00:00:00Z");
const AT = new Date("2026-11-29T00:00:00Z");

function ops(boards: readonly Board[] = []): BoardOperations {
  return {
    findById: async (id) => boards.find((b) => b.id === id) ?? null,
    newBoardId: () => ID,
  };
}

const saved: Board = {
  id: ID,
  version: 3,
  name: BoardName("デッキ案"),
  createdAt: CREATED_AT,
  updatedAt: CREATED_AT,
};

async function loadSaved() {
  const board = await BoardAggregate.load(ID, ops([saved]));
  if (board === null) throw new Error("保存したボードを読めない");
  return board;
}

describe("CreateBoard", () => {
  it("前後の空白を除いた名前で版 0 のボードを作り、作った時刻を at にし、BoardCreated を出す", async () => {
    const decision = await BoardAggregate.execute(
      { type: "CreateBoard", name: " デッキ案\n", at: AT },
      ops(),
    );

    expect(decision).toEqual({
      kind: "accepted",
      aggregate: expect.any(BoardAggregate),
      events: [{ type: "BoardCreated", boardId: ID }],
    });
    if (decision.kind === "rejected") return;
    expect(decision.aggregate.state).toEqual({
      id: ID,
      version: 0,
      name: "デッキ案",
      createdAt: AT,
      updatedAt: AT,
    });
  });

  it("空白だけの名前は拒否する", async () => {
    const decision = await BoardAggregate.execute(
      { type: "CreateBoard", name: "  ", at: AT },
      ops(),
    );

    expect(decision).toEqual({ kind: "rejected", reason: expect.any(String) });
  });
});

describe("load", () => {
  it("無いボードは null を返す", async () => {
    expect(await BoardAggregate.load(ID, ops())).toBeNull();
  });
});

describe("RenameBoard", () => {
  it("名前を変えて updatedAt を at に進め、前後の名前を載せた BoardRenamed を出す。版と作った時刻は変えない", async () => {
    const board = await loadSaved();

    const decision = await board.execute({ type: "RenameBoard", name: " 改名 ", at: AT });

    expect(decision).toEqual({
      kind: "accepted",
      events: [{ type: "BoardRenamed", boardId: ID, before: "デッキ案", after: "改名" }],
    });
    expect(board.state).toEqual({ ...saved, name: "改名", updatedAt: AT });
  });

  it("前と同じ名前なら空の events を返し、updatedAt も進めない", async () => {
    const board = await loadSaved();

    expect(await board.execute({ type: "RenameBoard", name: "デッキ案 ", at: AT })).toEqual({
      kind: "accepted",
      events: [],
    });
    expect(board.state).toEqual(saved);
  });

  it("規則に合わない名前は拒否し、名前を変えない", async () => {
    const board = await loadSaved();

    const decision = await board.execute({ type: "RenameBoard", name: "", at: AT });

    expect(decision).toEqual({ kind: "rejected", reason: expect.any(String) });
    expect(board.state).toEqual(saved);
  });
});

describe("DeleteBoard", () => {
  it("BoardDeleted を出す", async () => {
    const board = await loadSaved();

    expect(await board.execute({ type: "DeleteBoard" })).toEqual({
      kind: "accepted",
      events: [{ type: "BoardDeleted", boardId: ID }],
    });
  });
});
