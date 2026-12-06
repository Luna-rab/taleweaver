import { randomUUID } from "node:crypto";

import { describe, expect, it } from "vitest";

import { BoardId } from "../../../value-objects/board-id.js";
import { BoardName } from "../../../value-objects/board-name.js";
import { CanvasId } from "../../../value-objects/canvas-id.js";
import { CanvasName } from "../../../value-objects/canvas-name.js";
import { BoardAggregate } from "../board-aggregate.js";
import type { Board } from "../entities/board.js";
import type { Canvas } from "../entities/canvas.js";
import type { BoardOperations } from "../operations.js";

const ID = BoardId(randomUUID());
const CREATED_AT = new Date("2026-11-01T00:00:00Z");
const AT = new Date("2026-11-29T00:00:00Z");

const NEW_CANVAS_ID = CanvasId(randomUUID());

function ops(boards: readonly Board[] = []): BoardOperations {
  return {
    findById: async (id) => boards.find((b) => b.id === id) ?? null,
    newBoardId: () => ID,
    newCanvasId: () => NEW_CANVAS_ID,
  };
}

const canvas = (name: string): Canvas => ({ id: CanvasId(randomUUID()), name: CanvasName(name) });
const A = canvas("メイン");
const B = canvas("サイド");
const C = canvas("案");

const saved: Board = {
  id: ID,
  version: 3,
  name: BoardName("デッキ案"),
  canvases: [A, B, C],
  createdAt: CREATED_AT,
  updatedAt: CREATED_AT,
};

async function loadSaved() {
  const board = await BoardAggregate.load(ID, ops([saved]));
  if (board === null) throw new Error("保存したボードを読めない");
  return board;
}

describe("CreateBoard", () => {
  it("前後の空白を除いた名前で版 0 のボードを作り、作った時刻を at にし、「キャンバス」という名前のキャンバスを 1 つ持たせる", async () => {
    const decision = await BoardAggregate.execute(
      { type: "CreateBoard", name: " デッキ案\n", at: AT },
      ops(),
    );

    expect(decision).toEqual({
      kind: "accepted",
      aggregate: expect.any(BoardAggregate),
      events: [
        { type: "BoardCreated", boardId: ID },
        { type: "CanvasAdded", boardId: ID, canvasId: NEW_CANVAS_ID },
      ],
    });
    if (decision.kind === "rejected") return;
    expect(decision.aggregate.state).toEqual({
      id: ID,
      version: 0,
      name: "デッキ案",
      canvases: [{ id: NEW_CANVAS_ID, name: "キャンバス" }],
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

describe("AddCanvas", () => {
  it("「キャンバス」という名前のキャンバスを末尾に足し、CanvasAdded を出す。updatedAt は進めない", async () => {
    const board = await loadSaved();

    expect(await board.execute({ type: "AddCanvas" })).toEqual({
      kind: "accepted",
      events: [{ type: "CanvasAdded", boardId: ID, canvasId: NEW_CANVAS_ID }],
    });
    expect(board.state).toEqual({
      ...saved,
      canvases: [A, B, C, { id: NEW_CANVAS_ID, name: "キャンバス" }],
    });
  });
});

describe("RenameCanvas", () => {
  it("前後の空白を除いた名前に変え、前後の名前を載せた CanvasRenamed を出す", async () => {
    const board = await loadSaved();

    const decision = await board.execute({ type: "RenameCanvas", canvasId: B.id, name: " 控え " });

    expect(decision).toEqual({
      kind: "accepted",
      events: [
        { type: "CanvasRenamed", boardId: ID, canvasId: B.id, before: "サイド", after: "控え" },
      ],
    });
    expect(board.state.canvases).toEqual([A, { ...B, name: "控え" }, C]);
  });

  it("前と同じ名前なら空の events を返す", async () => {
    const board = await loadSaved();

    expect(await board.execute({ type: "RenameCanvas", canvasId: B.id, name: "サイド" })).toEqual({
      kind: "accepted",
      events: [],
    });
  });

  it("規則に合わない名前は拒否し、名前を変えない", async () => {
    const board = await loadSaved();

    const decision = await board.execute({ type: "RenameCanvas", canvasId: B.id, name: " " });

    expect(decision).toEqual({ kind: "rejected", reason: expect.any(String) });
    expect(board.state).toEqual(saved);
  });
});

describe("MoveCanvas", () => {
  it.each([
    { index: 0, after: [C, A, B] },
    { index: 1, after: [A, C, B] },
  ])("index $index に動かすと、動かした後の並びでその位置に来る", async ({ index, after }) => {
    const board = await loadSaved();

    const decision = await board.execute({ type: "MoveCanvas", canvasId: C.id, index });

    expect(decision).toEqual({
      kind: "accepted",
      events: [{ type: "CanvasMoved", boardId: ID, canvasId: C.id, before: 2, after: index }],
    });
    expect(board.state.canvases).toEqual(after);
  });

  it("前に動かすときも、動かした後の並びで数える", async () => {
    const board = await loadSaved();

    await board.execute({ type: "MoveCanvas", canvasId: A.id, index: 2 });

    expect(board.state.canvases).toEqual([B, C, A]);
  });

  it("今と同じ位置なら空の events を返す", async () => {
    const board = await loadSaved();

    expect(await board.execute({ type: "MoveCanvas", canvasId: B.id, index: 1 })).toEqual({
      kind: "accepted",
      events: [],
    });
  });

  it.each([-1, 3, 0.5])("並びの外の index %d は拒否する", async (index) => {
    const board = await loadSaved();

    const decision = await board.execute({ type: "MoveCanvas", canvasId: B.id, index });

    expect(decision).toEqual({ kind: "rejected", reason: expect.any(String) });
    expect(board.state).toEqual(saved);
  });
});

describe("DuplicateCanvas", () => {
  it("名前に「のコピー」を付けた写しを写し元のすぐ後ろに足し、写し元を載せた CanvasDuplicated を出す", async () => {
    const board = await loadSaved();

    const decision = await board.execute({ type: "DuplicateCanvas", canvasId: A.id });

    expect(decision).toEqual({
      kind: "accepted",
      events: [
        { type: "CanvasDuplicated", boardId: ID, canvasId: NEW_CANVAS_ID, sourceCanvasId: A.id },
      ],
    });
    expect(board.state.canvases).toEqual([A, { id: NEW_CANVAS_ID, name: "メイン のコピー" }, B, C]);
  });

  it("「のコピー」を付けると 100 文字を超えるなら、写し元の名前の後ろを削って 100 文字にする", async () => {
    const long = { ...A, name: CanvasName("あ".repeat(100)) };
    const board = await BoardAggregate.load(ID, ops([{ ...saved, canvases: [long] }]));

    await board!.execute({ type: "DuplicateCanvas", canvasId: long.id });

    expect(board!.state.canvases[1]?.name).toBe(`${"あ".repeat(95)} のコピー`);
  });
});

describe("RemoveCanvas", () => {
  it("キャンバスを並びから除き、CanvasRemoved を出す", async () => {
    const board = await loadSaved();

    expect(await board.execute({ type: "RemoveCanvas", canvasId: B.id })).toEqual({
      kind: "accepted",
      events: [{ type: "CanvasRemoved", boardId: ID, canvasId: B.id }],
    });
    expect(board.state.canvases).toEqual([A, C]);
  });

  it("最後の 1 つは拒否する", async () => {
    const board = await BoardAggregate.load(ID, ops([{ ...saved, canvases: [A] }]));

    const decision = await board!.execute({ type: "RemoveCanvas", canvasId: A.id });

    expect(decision).toEqual({ kind: "rejected", reason: expect.any(String) });
    expect(board!.state.canvases).toEqual([A]);
  });
});

describe("ボードにないキャンバスを指すコマンド", () => {
  it.each([
    { type: "RenameCanvas", canvasId: NEW_CANVAS_ID, name: "名前" },
    { type: "MoveCanvas", canvasId: NEW_CANVAS_ID, index: 0 },
    { type: "DuplicateCanvas", canvasId: NEW_CANVAS_ID },
    { type: "RemoveCanvas", canvasId: NEW_CANVAS_ID },
  ] as const)("$type は拒否する", async (command) => {
    const board = await loadSaved();

    expect(await board.execute(command)).toEqual({
      kind: "rejected",
      reason: expect.any(String),
    });
    expect(board.state).toEqual(saved);
  });
});
