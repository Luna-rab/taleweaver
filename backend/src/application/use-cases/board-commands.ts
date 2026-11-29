import { BoardAggregate } from "../../domain/aggregates/board/board-aggregate.js";
import type { BoardCommand } from "../../domain/aggregates/board/commands.js";
import type { Board } from "../../domain/aggregates/board/entities/board.js";
import type { BoardEvent } from "../../domain/aggregates/board/events.js";
import type { IdGenerator } from "../../domain/ports/id-generator.js";
import { SaveConflictError } from "../../domain/ports/save-conflict-error.js";
import type { BoardId } from "../../domain/value-objects/board-id.js";
import { saveAndPublish } from "../policies/subscriptions.js";
import type { Logger } from "../ports/logger.js";
import type { Transaction, UnitOfWork } from "../ports/unit-of-work.js";
import type { BoardView } from "../queries/board-queries.js";
import type { BoardCommands } from "./board-command-results.js";

export type BoardCommandsDeps = {
  readonly unitOfWork: UnitOfWork;
  readonly ids: Pick<IdGenerator, "newBoardId">;
  readonly logger: Logger;
};

/**
 * 書いたのと同じトランザクションでボードを読み直す。ほかの要求はコミットまでこの行を消せないので、
 * 読めなければ手順の誤り。
 */
async function reread(tx: Transaction, id: BoardId): Promise<BoardView> {
  const board = await tx.boardViews.findBoard(id);
  if (board === null) throw new Error(`書いたボード ${id} を同じトランザクションで読めない`);
  return board;
}

/** 読んだ後にほかの要求が同じボードを保存したか消して、版が合わなかったら conflicted を返す。 */
async function orConflicted<T>(
  run: () => Promise<T>,
): Promise<T | { readonly kind: "conflicted" }> {
  try {
    return await run();
  } catch (error) {
    if (!(error instanceof SaveConflictError)) throw error;
    return { kind: "conflicted" };
  }
}

export function boardCommands(deps: BoardCommandsDeps): BoardCommands {
  const { unitOfWork, ids, logger } = deps;
  const ops = (tx: Transaction) => ({
    findById: (id: BoardId) => tx.boards.findById(id),
    newBoardId: () => ids.newBoardId(),
  });

  /** events が空でなければ書く。BoardDeleted があれば行を消し、なければ state を保存する。 */
  const write = (tx: Transaction, state: Board, events: readonly BoardEvent[]) =>
    saveAndPublish(tx, logger, { type: "board", id: state.id }, events, () =>
      events.some((e) => e.type === "BoardDeleted")
        ? tx.boards.remove(state)
        : tx.boards.save(state),
    );

  /** 保存済みのボードに command を送り、イベントがあれば書く。送れなかったときだけ、その理由を返す。 */
  const send = async (tx: Transaction, id: BoardId, command: BoardCommand) => {
    const board = await BoardAggregate.load(id, ops(tx));
    if (board === null) return { kind: "notFound" as const };
    const decision = await board.execute(command);
    if (decision.kind === "rejected") return decision;
    await write(tx, board.state, decision.events);
    return null;
  };

  return {
    create: async (name) =>
      await unitOfWork.run(async (tx) => {
        const decision = await BoardAggregate.execute({ type: "CreateBoard", name }, ops(tx));
        if (decision.kind === "rejected") return decision;
        const { state } = decision.aggregate;
        await write(tx, state, decision.events);
        return { kind: "created", board: await reread(tx, state.id) };
      }),
    rename: (id, name) =>
      orConflicted(() =>
        unitOfWork.run(async (tx) => {
          const failed = await send(tx, id, { type: "RenameBoard", name });
          return failed ?? { kind: "renamed" as const, board: await reread(tx, id) };
        }),
      ),
    remove: (id) =>
      orConflicted(() =>
        unitOfWork.run(async (tx) => {
          const failed = await send(tx, id, { type: "DeleteBoard" });
          return failed ?? { kind: "deleted" as const };
        }),
      ),
  };
}
