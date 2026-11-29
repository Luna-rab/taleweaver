import type { BoardId } from "../../value-objects/board-id.js";
import { BoardName } from "../../value-objects/board-name.js";
import { assertNever } from "../assert-never.js";
import { accepted, type BoundDecision, type Decision, decide } from "../decision.js";
import type { BoardCommand, BoardFactoryCommand, CreateBoard, RenameBoard } from "./commands.js";
import type { Board } from "./entities/board.js";
import type { BoardEvent } from "./events.js";
import type { BoardOperations } from "./operations.js";

/**
 * ボードのメタデータ（あることと名前）を扱う集約。中身は collab が持つので扱わない。
 *
 * 1 つのインスタンスは、作られたときから 1 つのボードに結び付く。static な execute が新しいボードを作り、
 * load が保存済みのボードを読んで、結び付いた集約を作る。保存したら、インスタンスは捨てる。
 */
export class BoardAggregate {
  #state: Board;

  private constructor(state: Board) {
    this.#state = state;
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
    return board === null ? null : new BoardAggregate(board);
  }

  async execute(command: BoardCommand): Promise<Decision<BoardEvent>> {
    const { type } = command;
    switch (type) {
      case "RenameBoard":
        return await this.#rename(command);
      case "DeleteBoard":
        return accepted([{ type: "BoardDeleted", boardId: this.#state.id }]);
      /* v8 ignore next -- @preserve 網羅は型検査で確かめるので、実行時には来ない */
      default:
        return assertNever(type);
    }
  }

  /** 名前が規則に合わなければ拒否する。 */
  static async #create(
    command: CreateBoard,
    ops: BoardOperations,
  ): Promise<BoundDecision<BoardAggregate, BoardEvent>> {
    return await decide(() => {
      const name = BoardName(command.name.trim());
      const id = ops.newBoardId();
      return {
        aggregate: new BoardAggregate({
          id,
          version: 0,
          name,
          createdAt: command.at,
          updatedAt: command.at,
        }),
        events: [{ type: "BoardCreated" as const, boardId: id }],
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
}
