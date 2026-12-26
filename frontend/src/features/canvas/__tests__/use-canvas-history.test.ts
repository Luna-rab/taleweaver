import { act, renderHook } from "@testing-library/react";
import { expect, test } from "vitest";
import * as Y from "yjs";

import { createHistory, updateCanvas } from "@/features/canvas/adapters/canvas-document";
import { frame } from "@/features/canvas/domain/__tests__/fixtures";
import { noChange } from "@/features/canvas/domain/raw/change";
import { useCanvasHistory } from "@/features/canvas/use-canvas-history";

const setup = () => {
  const doc = new Y.Doc();
  const history = createHistory(doc);
  const { result } = renderHook(() => useCanvasHistory(history));
  return { doc, result };
};

/** 自分の操作として、枠を 1 つ置く。 */
const addFrame = (doc: Y.Doc) => updateCanvas(doc, () => ({ ...noChange, add: [frame("a")] }));

test("書くと元に戻せるようになり、元に戻すとやり直せるようになる", () => {
  const { doc, result } = setup();
  expect(result.current).toMatchObject({ canUndo: false, canRedo: false });

  act(() => addFrame(doc));
  expect(result.current).toMatchObject({ canUndo: true, canRedo: false });

  act(() => result.current.undo());
  expect(result.current).toMatchObject({ canUndo: false, canRedo: true });

  act(() => result.current.redo());
  expect(result.current).toMatchObject({ canUndo: true, canRedo: false });
});

test("自分が置いたものを他人が消していて、戻すものがなければ、押した後に元に戻せなくなる", () => {
  const { doc, result } = setup();
  act(() => addFrame(doc));
  act(() => doc.transact(() => doc.getMap("objects").delete("a"), "他人"));
  expect(result.current.canUndo).toBe(true);

  act(() => result.current.undo());
  expect(result.current).toMatchObject({ canUndo: false, canRedo: false });
});
