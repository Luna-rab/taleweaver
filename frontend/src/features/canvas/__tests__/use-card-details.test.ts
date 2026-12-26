import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { CardEditionId } from "@/domain/value-objects/card-edition-id";
import { CardId } from "@/domain/value-objects/card-id";
import { useCardDetails } from "@/features/canvas/use-card-details";

// jsdom には matchMedia がない
const setMobile = (matches: boolean) =>
  vi.stubGlobal("matchMedia", () => ({
    matches,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));

beforeEach(() => {
  localStorage.clear();
  setMobile(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const luBu = { cardId: CardId("lu-bu"), editionId: CardEditionId("lu-bu-1") };
const favor = { cardId: CardId("favor"), editionId: CardEditionId("favor-1") };

/** 画面を読み直した後の hook。 */
const reload = () => renderHook(() => useCardDetails()).result;

test("読み直しても、たどった道筋と裏返した面を保って開いておく", () => {
  const before = reload();
  act(() => before.current.open({ ...luBu, side: "front" }));
  act(() => before.current.flip());
  act(() => before.current.follow(favor));

  const after = reload();
  expect(after.current.trail).toEqual([
    { ...luBu, side: "back" },
    { ...favor, side: "front" },
  ]);
  act(() => after.current.back());
  expect(after.current.trail).toEqual([{ ...luBu, side: "back" }]);
});

test("閉じてから読み直すと、閉じたままにする", () => {
  const before = reload();
  act(() => before.current.open({ ...luBu, side: "front" }));
  act(() => before.current.close());
  expect(reload().current.trail).toEqual([]);
});

test("覚えた値が壊れていれば、閉じて始める", () => {
  localStorage.setItem("taleweaver.card-details-trail", '[{"cardId":1}]');
  expect(reload().current.trail).toEqual([]);
});

test("指で使う端末では、覚えた値によらず閉じて始める", () => {
  const before = reload();
  act(() => before.current.open({ ...luBu, side: "front" }));
  setMobile(true);
  expect(reload().current.trail).toEqual([]);
});
