import type { BoardId } from "../../value-objects/board-id.js";
import { BoardName } from "../../value-objects/board-name.js";
import type { CanvasId } from "../../value-objects/canvas-id.js";
import { CANVAS_NAME_MAX_LENGTH, CanvasName } from "../../value-objects/canvas-name.js";
import { ensure } from "../../value-objects/utils/rule-violation.js";
import { assertNever } from "../assert-never.js";
import { accepted, type BoundDecision, type Decision, decide } from "../decision.js";
import type {
  BoardCommand,
  BoardFactoryCommand,
  CreateBoard,
  DuplicateCanvas,
  MoveCanvas,
  RemoveCanvas,
  RenameBoard,
  RenameCanvas,
} from "./commands.js";
import type { Board } from "./entities/board.js";
import type { Canvas } from "./entities/canvas.js";
import type { BoardEvent } from "./events.js";
import type { BoardOperations } from "./operations.js";

/** 新しく作るキャンバスの名前。 */
const NEW_CANVAS_NAME = CanvasName("キャンバス");

/** 写したキャンバスの名前の末尾に付ける。 */
const COPY_SUFFIX = " のコピー";

/**
 * ボードのメタデータ（あること・名前・キャンバスの名前と並び順）を扱う集約。中身は collab が持つので扱わない。
 *
 * 1 つのインスタンスは、作られたときから 1 つのボードに結び付く。static な execute が新しいボードを作り、
 * load が保存済みのボードを読んで、結び付いた集約を作る。保存したら、インスタンスは捨てる。
 */
export class BoardAggregate {
  #state: Board;
  readonly #ops: BoardOperations;

  private constructor(state: Board, ops: BoardOperations) {
    this.#state = state;
    this.#ops = ops;
  }

  /** 最後のコマンドを処理した後の状態。拒否したときは前の状態のまま。 */
  get state(): Board {
    return this.#state;
  }

  static async execute(
    command: BoardFactoryCommand,
    ops: BoardOperations,
  ): Promise<BoundDecision<BoardAggregate, BoardEvent>> {
    const { type } = command;
    switch (type) {
      case "CreateBoard":
        return await BoardAggregate.#create(command, ops);
      /* v8 ignore next -- @preserve 網羅は型検査で確かめるので、実行時には来ない */
      default:
        return assertNever(type);
    }
  }

  /**
   * 保存済みのボードを読んで集約にする。ほかの集約の load と違い、無ければ null を返す。
   * id は API の利用者が指したもので、消したボードを指すことがあるため。
   */
  static async load(id: BoardId, ops: BoardOperations): Promise<BoardAggregate | null> {
    const board = await ops.findById(id);
    return board === null ? null : new BoardAggregate(board, ops);
  }

  async execute(command: BoardCommand): Promise<Decision<BoardEvent>> {
    const { type } = command;
    switch (type) {
      case "RenameBoard":
        return await this.#rename(command);
      case "DeleteBoard":
        return accepted([{ type: "BoardDeleted", boardId: this.#state.id }]);
      case "AddCanvas":
        return this.#addCanvas();
      case "RenameCanvas":
        return await this.#renameCanvas(command);
      case "MoveCanvas":
        return await this.#moveCanvas(command);
      case "DuplicateCanvas":
        return await this.#duplicateCanvas(command);
      case "RemoveCanvas":
        return await this.#removeCanvas(command);
      /* v8 ignore next -- @preserve 網羅は型検査で確かめるので、実行時には来ない */
      default:
        return assertNever(type);
    }
  }

  /** 名前が規則に合わなければ拒否する。名前を「キャンバス」にした最初のキャンバスも作る。 */
  static async #create(
    command: CreateBoard,
    ops: BoardOperations,
  ): Promise<BoundDecision<BoardAggregate, BoardEvent>> {
    return await decide(() => {
      const name = BoardName(command.name.trim());
      const id = ops.newBoardId();
      const canvas = { id: ops.newCanvasId(), name: NEW_CANVAS_NAME };
      return {
        aggregate: new BoardAggregate(
          {
            id,
            version: 0,
            name,
            canvases: [canvas],
            createdAt: command.at,
            updatedAt: command.at,
          },
          ops,
        ),
        events: [
          { type: "BoardCreated" as const, boardId: id },
          { type: "CanvasAdded" as const, boardId: id, canvasId: canvas.id },
        ],
      };
    });
  }

  /** 名前が規則に合わなければ拒否する。前と同じ名前なら、updatedAt も進めず空の events を返す。 */
  async #rename(command: RenameBoard): Promise<Decision<BoardEvent>> {
    const existing = this.#state;
    return await decide(() => {
      const name = BoardName(command.name.trim());
      if (name === existing.name) return { events: [] };
      this.#state = { ...existing, name, updatedAt: command.at };
      return {
        events: [
          {
            type: "BoardRenamed" as const,
            boardId: existing.id,
            before: existing.name,
            after: name,
          },
        ],
      };
    });
  }

  #addCanvas(): Decision<BoardEvent> {
    const existing = this.#state;
    const canvas = { id: this.#ops.newCanvasId(), name: NEW_CANVAS_NAME };
    this.#state = { ...existing, canvases: [...existing.canvases, canvas] };
    return accepted([{ type: "CanvasAdded", boardId: existing.id, canvasId: canvas.id }]);
  }

  /** 名前が規則に合わなければ拒否する。前と同じ名前なら空の events を返す。 */
  async #renameCanvas(command: RenameCanvas): Promise<Decision<BoardEvent>> {
    const existing = this.#state;
    return await decide(() => {
      const { canvas, index } = this.#find(command.canvasId);
      const name = CanvasName(command.name.trim());
      if (name === canvas.name) return { events: [] };
      this.#state = {
        ...existing,
        canvases: replaceAt(existing.canvases, index, { ...canvas, name }),
      };
      return {
        events: [
          {
            type: "CanvasRenamed" as const,
            boardId: existing.id,
            canvasId: canvas.id,
            before: canvas.name,
            after: name,
          },
        ],
      };
    });
  }

  /** index が並びの外なら拒否する。今と同じ位置なら空の events を返す。 */
  async #moveCanvas(command: MoveCanvas): Promise<Decision<BoardEvent>> {
    const existing = this.#state;
    return await decide(() => {
      const { canvas, index } = this.#find(command.canvasId);
      const to = command.index;
      ensure(
        Number.isInteger(to) && to >= 0 && to < existing.canvases.length,
        `キャンバスを動かす先が 0〜${existing.canvases.length - 1} ではない: ${to}`,
      );
      if (to === index) return { events: [] };
      const others = existing.canvases.filter((c) => c.id !== canvas.id);
      this.#state = {
        ...existing,
        canvases: nonEmpty([...others.slice(0, to), canvas, ...others.slice(to)]),
      };
      return {
        events: [
          {
            type: "CanvasMoved" as const,
            boardId: existing.id,
            canvasId: canvas.id,
            before: index,
            after: to,
          },
        ],
      };
    });
  }

  /** 写しの名前は、写し元の名前に「のコピー」を付ける。100 文字に収まらなければ、写し元の名前の後ろを削る。 */
  async #duplicateCanvas(command: DuplicateCanvas): Promise<Decision<BoardEvent>> {
    const existing = this.#state;
    return await decide(() => {
      const { canvas, index } = this.#find(command.canvasId);
      const copy = { id: this.#ops.newCanvasId(), name: copyName(canvas.name) };
      this.#state = {
        ...existing,
        canvases: nonEmpty([
          ...existing.canvases.slice(0, index + 1),
          copy,
          ...existing.canvases.slice(index + 1),
        ]),
      };
      return {
        events: [
          {
            type: "CanvasDuplicated" as const,
            boardId: existing.id,
            canvasId: copy.id,
            sourceCanvasId: canvas.id,
          },
        ],
      };
    });
  }

  /** 最後の 1 つは拒否する。ボードは必ず 1 つ以上のキャンバスを持つ。 */
  async #removeCanvas(command: RemoveCanvas): Promise<Decision<BoardEvent>> {
    const existing = this.#state;
    return await decide(() => {
      const { canvas } = this.#find(command.canvasId);
      ensure(existing.canvases.length > 1, "ボードの最後のキャンバスは削除できない");
      this.#state = {
        ...existing,
        canvases: nonEmpty(existing.canvases.filter((c) => c.id !== canvas.id)),
      };
      return {
        events: [{ type: "CanvasRemoved" as const, boardId: existing.id, canvasId: canvas.id }],
      };
    });
  }

  /** ボードにないキャンバスなら拒否する。ほかの人が先に削除したキャンバスを指すことがあるため。 */
  #find(id: CanvasId): { readonly canvas: Canvas; readonly index: number } {
    const index = this.#state.canvases.findIndex((c) => c.id === id);
    ensure(index >= 0, `ボードにキャンバスがない: ${id}`);
    return { canvas: this.#state.canvases[index]!, index };
  }
}

function replaceAt(
  canvases: readonly [Canvas, ...Canvas[]],
  index: number,
  canvas: Canvas,
): readonly [Canvas, ...Canvas[]] {
  return nonEmpty(canvases.map((c, i) => (i === index ? canvas : c)));
}

/** 並びが空でないことを型に載せる。呼ぶ側が空にならないことを確かめてから呼ぶ。 */
function nonEmpty(canvases: readonly Canvas[]): readonly [Canvas, ...Canvas[]] {
  const [first, ...rest] = canvases;
  if (first === undefined) throw new Error("キャンバスの並びが空になった");
  return [first, ...rest];
}

function copyName(name: CanvasName): CanvasName {
  const room = CANVAS_NAME_MAX_LENGTH - [...COPY_SUFFIX].length;
  return CanvasName(`${[...name].slice(0, room).join("").trimEnd()}${COPY_SUFFIX}`);
}
