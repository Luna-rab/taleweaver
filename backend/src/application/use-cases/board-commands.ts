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
import { toBoardView } from "../queries/board-queries.js";
import type { BoardCommands } from "./board-command-results.js";

export type BoardCommandsDeps = {
  readonly unitOfWork: UnitOfWork;
  readonly ids: Pick<IdGenerator, "newBoardId" | "newCanvasId">;
  readonly logger: Logger;
  readonly now: () => Date;
};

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
  const { unitOfWork, ids, logger, now } = deps;
  const ops = (tx: Transaction) => ({
    findById: (id: BoardId) => tx.boards.findById(id),
    newBoardId: () => ids.newBoardId(),
    newCanvasId: () => ids.newCanvasId(),
  });

  /** events が空でなければ書く。BoardDeleted があれば行を消し、なければ state を保存する。 */
  const write = (tx: Transaction, state: Board, events: readonly BoardEvent[]) =>
    saveAndPublish(tx, logger, { type: "board", id: state.id }, events, () =>
      events.some((e) => e.type === "BoardDeleted")
        ? tx.boards.remove(state)
        : tx.boards.save(state),
    );

  /** 保存済みのボードに command を送り、イベントがあれば書く。送れたら、送った後の状態を返す。 */
  const send = async (tx: Transaction, id: BoardId, command: BoardCommand) => {
    const board = await BoardAggregate.load(id, ops(tx));
    if (board === null) return { kind: "notFound" as const };
    const decision = await board.execute(command);
    if (decision.kind === "rejected") return decision;
    await write(tx, board.state, decision.events);
    return { kind: "sent" as const, state: board.state, events: decision.events };
  };

  /** キャンバスを変えるコマンドを送り、変えた後のボードを返す。 */
  const changeCanvas = (id: BoardId, command: BoardCommand) =>
    orConflicted(() =>
      unitOfWork.run(async (tx) => {
        const sent = await send(tx, id, command);
        return sent.kind === "sent"
          ? { kind: "changed" as const, board: toBoardView(sent.state) }
          : sent;
      }),
    );

  /** キャンバスを足すコマンドを送り、足した後のボードと、足したキャンバスの id を返す。 */
  const addTo = (id: BoardId, command: BoardCommand) =>
    orConflicted(() =>
      unitOfWork.run(async (tx) => {
        const sent = await send(tx, id, command);
        if (sent.kind !== "sent") return sent;
        const added = sent.events.find(
          (e) => e.type === "CanvasAdded" || e.type === "CanvasDuplicated",
        );
        if (added === undefined) throw new Error(`キャンバスを足すイベントがない: ${command.type}`);
        return {
          kind: "added" as const,
          board: toBoardView(sent.state),
          canvasId: added.canvasId,
        };
      }),
    );

  return {
    create: (name) =>
      unitOfWork.run(async (tx) => {
        const command = { type: "CreateBoard" as const, name, at: now() };
        const decision = await BoardAggregate.execute(command, ops(tx));
        if (decision.kind === "rejected") return decision;
        const { state } = decision.aggregate;
        await write(tx, state, decision.events);
        return { kind: "created", board: toBoardView(state) };
      }),
    rename: (id, name) =>
      orConflicted(() =>
        unitOfWork.run(async (tx) => {
          const sent = await send(tx, id, { type: "RenameBoard", name, at: now() });
          return sent.kind === "sent"
            ? { kind: "renamed" as const, board: toBoardView(sent.state) }
            : sent;
        }),
      ),
    remove: (id) =>
      orConflicted(() =>
        unitOfWork.run(async (tx) => {
          const sent = await send(tx, id, { type: "DeleteBoard" });
          return sent.kind === "sent" ? { kind: "deleted" as const } : sent;
        }),
      ),
    addCanvas: (id) => addTo(id, { type: "AddCanvas" }),
    renameCanvas: (id, canvasId, name) =>
      changeCanvas(id, { type: "RenameCanvas", canvasId, name }),
    moveCanvas: (id, canvasId, index) => changeCanvas(id, { type: "MoveCanvas", canvasId, index }),
    duplicateCanvas: (id, canvasId) => addTo(id, { type: "DuplicateCanvas", canvasId }),
    removeCanvas: (id, canvasId) => changeCanvas(id, { type: "RemoveCanvas", canvasId }),
  };
}
