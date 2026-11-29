import { randomUUID } from "node:crypto";

import { describe, expect, it } from "vitest";

import { BoardId } from "../../../value-objects/board-id.js";
import { BoardName } from "../../../value-objects/board-name.js";
import { BoardAggregate } from "../board-aggregate.js";
import type { Board } from "../entities/board.js";
import type { BoardOperations } from "../operations.js";

const ID = BoardId(randomUUID());

function ops(boards: readonly Board[] = []): BoardOperations {
  return {
    findById: async (id) => boards.find((b) => b.id === id) ?? null,
    newBoardId: () => ID,
  };
}

const saved: Board = { id: ID, version: 3, name: BoardName("デッキ案") };

async function loadSaved() {
  const board = await BoardAggregate.load(ID, ops([saved]));
  if (board === null) throw new Error("保存したボードを読めない");
  return board;
}

describe("CreateBoard", () => {
  it("前後の空白を除いた名前で版 0 のボードを作り、BoardCreated を出す", async () => {
    const decision = await BoardAggregate.execute(
      { type: "CreateBoard", name: " デッキ案\n" },
      ops(),
    );

    expect(decision).toEqual({
      kind: "accepted",
      aggregate: expect.any(BoardAggregate),
      events: [{ type: "BoardCreated", boardId: ID }],
    });
    if (decision.kind === "rejected") return;
    expect(decision.aggregate.state).toEqual({ id: ID, version: 0, name: "デッキ案" });
  });

  it("空白だけの名前は拒否する", async () => {
    const decision = await BoardAggregate.execute({ type: "CreateBoard", name: "  " }, ops());

    expect(decision).toEqual({ kind: "rejected", reason: expect.any(String) });
  });
});

describe("load", () => {
  it("無いボードは null を返す", async () => {
    expect(await BoardAggregate.load(ID, ops())).toBeNull();
  });
});

describe("RenameBoard", () => {
  it("名前を変え、前後の名前を載せた BoardRenamed を出す。版は変えない", async () => {
    const board = await loadSaved();

    const decision = await board.execute({ type: "RenameBoard", name: " 改名 " });

    expect(decision).toEqual({
      kind: "accepted",
      events: [{ type: "BoardRenamed", boardId: ID, before: "デッキ案", after: "改名" }],
    });
    expect(board.state).toEqual({ ...saved, name: "改名" });
  });

  it("前と同じ名前なら空の events を返す", async () => {
    const board = await loadSaved();

    expect(await board.execute({ type: "RenameBoard", name: "デッキ案 " })).toEqual({
      kind: "accepted",
      events: [],
    });
  });

  it("規則に合わない名前は拒否し、名前を変えない", async () => {
    const board = await loadSaved();

    const decision = await board.execute({ type: "RenameBoard", name: "" });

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
