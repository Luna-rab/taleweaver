import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Suspense } from "react";
import { afterEach, expect, test, vi } from "vitest";

import { createQueryClient } from "@/app/query-client";
import { CardSearch } from "@/features/catalog/components/card-search";
import {
  CardSearchEmpty,
  CardSearchItem,
  CardSearchList,
} from "@/features/catalog/components/card-search-list";
import { CardSearchMore } from "@/features/catalog/components/card-search-more";
import {
  CardSearchNext,
  CardSearchPrev,
  CardSearchRange,
} from "@/features/catalog/components/card-search-pages";
import { SearchFilterName } from "@/features/catalog/components/search-filter/name";
import { type CardSearchMode, useCardSearch } from "@/features/catalog/use-card-search";
import type { CardSort } from "@/infrastructure/http/card-filter";

/** backend の代わりに、総数 total 枚のうち、問い合わせのページの分のカードを返す。送られた問い合わせを記録する。 */
function stubBackend(total: number) {
  const fetch = vi.fn(async (input: Request) => {
    const params = new URL(input.url).searchParams;
    const limit = Number(params.get("limit"));
    const offset = Number(params.get("offset"));
    const count = Math.max(0, Math.min(limit, total - offset));
    const items = Array.from({ length: count }, (_, i) => ({
      id: `card-${offset + i}`,
      front: { characteristics: { name: `Card ${offset + i}` } },
    }));
    return Response.json({ items, total, limit, offset });
  });
  vi.stubGlobal("fetch", fetch);
  return () => fetch.mock.calls.map(([req]) => Object.fromEntries(new URL(req.url).searchParams));
}

/**
 * 部品を組んで描く。結果を使う部品だけを Suspense で囲み、検索欄と前へはその外に置く。
 * ページ送りの部品か CardSearchMore かは mode に合わせて置く。
 */
function renderSearch({
  mode = "pages",
  onSelect = vi.fn(),
}: { mode?: CardSearchMode; onSelect?: () => void } = {}) {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <CardSearch limit={10} mode={mode} onSelect={onSelect}>
        <SearchFilterName aria-label="名前" />
        {mode === "pages" && <CardSearchPrev />}
        <Suspense fallback="読み込み中">
          <CardSearchEmpty>見つからない</CardSearchEmpty>
          <CardSearchList>
            {(card) => (
              <CardSearchItem key={card.id} card={card}>
                {card.front.characteristics.name}
              </CardSearchItem>
            )}
          </CardSearchList>
          {mode === "pages" ? (
            <>
              <CardSearchRange />
              <CardSearchNext />
            </>
          ) : (
            <CardSearchMore>続き</CardSearchMore>
          )}
        </Suspense>
      </CardSearch>
    </QueryClientProvider>,
  );
}

type Notify = (entries: Array<{ isIntersecting: boolean }>) => void;

/**
 * jsdom には IntersectionObserver がないので差し替える。visible を true にすると、見張っている目印が見えたと伝える。
 * 本物と同じく、見張り始めたときにも今見えているかを伝える。
 */
function stubIntersection() {
  const state = { visible: false };
  const observers: Notify[] = [];
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      readonly #notify: Notify;
      constructor(notify: Notify) {
        this.#notify = notify;
      }
      observe() {
        observers.push(this.#notify);
        this.#notify([{ isIntersecting: state.visible }]);
      }
      disconnect() {
        observers.splice(observers.indexOf(this.#notify), 1);
      }
    },
  );
  return {
    show: () => {
      state.visible = true;
      [...observers].forEach((notify) => notify([{ isIntersecting: true }]));
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

/** 並んでいるカードのボタン。 */
const cards = () => screen.queryAllByRole("button", { name: /^Card / });

/** カードを並べている要素。 */
const list = () => screen.getByRole("button", { name: "Card 0" }).parentElement;

test("初めて読み終えるまで Suspense の fallback を出し、検索欄は止めない", async () => {
  const sent = stubBackend(30);
  renderSearch();

  expect(screen.getByText("読み込み中")).toBeInTheDocument();
  expect(screen.getByLabelText("名前")).toBeInTheDocument();
  await screen.findByText("Card 0");
  expect(screen.queryByText("読み込み中")).not.toBeInTheDocument();
  expect(cards()).toHaveLength(10);
  expect(sent()).toEqual([{ limit: "10", offset: "0" }]);
});

test("次のページを読んでいる間は、fallback に替えず前のページを data-loading 付きで出す", async () => {
  stubBackend(30);
  renderSearch();
  await screen.findByText("Card 0");

  fireEvent.click(screen.getByRole("button", { name: "次へ" }));

  expect(screen.getByText("Card 0")).toBeInTheDocument();
  expect(screen.queryByText("読み込み中")).not.toBeInTheDocument();
  expect(list()).toHaveAttribute("data-loading");
  await screen.findByText("Card 10");
  expect(screen.getByRole("button", { name: "Card 10" }).parentElement).not.toHaveAttribute(
    "data-loading",
  );
});

test("カードを押すと、そのカードを onSelect に渡す", async () => {
  stubBackend(30);
  const onSelect = vi.fn();
  renderSearch({ onSelect });

  fireEvent.click(await screen.findByText("Card 3"));

  expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: "card-3" }));
});

test("次へで次のページを読み、前がある間だけ前へを押せる", async () => {
  const sent = stubBackend(30);
  renderSearch();
  await screen.findByText("Card 0");
  expect(screen.getByRole("button", { name: "前へ" })).toBeDisabled();

  fireEvent.click(screen.getByRole("button", { name: "次へ" }));

  await screen.findByText("11〜20");
  expect(sent().at(-1)).toEqual({ limit: "10", offset: "10" });
  expect(screen.getByRole("button", { name: "前へ" })).toBeEnabled();
});

test("最後のページでは次へを押せない", async () => {
  stubBackend(15);
  renderSearch();
  await screen.findByText("Card 0");

  fireEvent.click(screen.getByRole("button", { name: "次へ" }));

  await screen.findByText("11〜15");
  expect(screen.getByRole("button", { name: "次へ" })).toBeDisabled();
});

test("名前を打つと、打ち終えてから前後の空白を除いた名前で 1 ページ目を読み直す", async () => {
  const sent = stubBackend(30);
  renderSearch();
  await screen.findByText("Card 0");
  fireEvent.click(screen.getByRole("button", { name: "次へ" }));
  await screen.findByText("11〜20");

  fireEvent.change(screen.getByLabelText("名前"), { target: { value: "  champ " } });

  await waitFor(() => expect(sent().at(-1)).toEqual({ limit: "10", offset: "0", name: "champ" }));
  expect(sent().filter((q) => q.name !== undefined)).toHaveLength(1);
});

test("合うカードがなければ CardSearchEmpty を出し、一覧は出さない", async () => {
  stubBackend(0);
  renderSearch();

  await screen.findByText("見つからない");
  expect(cards()).toHaveLength(0);
});

test("render で検索欄・一覧・1 枚の要素を差し替えても、打った値で探し、押したカードを渡す", async () => {
  const sent = stubBackend(3);
  const onSelect = vi.fn();
  render(
    <QueryClientProvider client={createQueryClient()}>
      <CardSearch limit={10} onSelect={onSelect}>
        <SearchFilterName render={<textarea aria-label="名前" />} />
        <Suspense>
          <CardSearchList render={<ul />}>
            {(card) => (
              <CardSearchItem key={card.id} card={card} render={<li />}>
                {card.front.characteristics.name}
              </CardSearchItem>
            )}
          </CardSearchList>
        </Suspense>
      </CardSearch>
    </QueryClientProvider>,
  );

  fireEvent.click(await screen.findByText("Card 1"));
  fireEvent.change(screen.getByRole("textbox", { name: "名前" }), { target: { value: "champ" } });

  expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: "card-1" }));
  expect(screen.getAllByRole("listitem")).toHaveLength(3);
  await waitFor(() => expect(sent().at(-1)).toEqual({ limit: "10", offset: "0", name: "champ" }));
});

/** 今出している結果の並べ方。 */
function ShownSort() {
  return <output>{useCardSearch().query.sort}</output>;
}

/** 並べ方を変えられるように描く。返す関数で、sort を渡して描き直す。 */
function renderSorted(sort: CardSort) {
  const client = createQueryClient();
  const search = (current: CardSort) => (
    <QueryClientProvider client={client}>
      <CardSearch limit={10} sort={current} onSelect={vi.fn()}>
        <SearchFilterName aria-label="名前" />
        <Suspense>
          <CardSearchList>{(card) => <span key={card.id}>{card.id}</span>}</CardSearchList>
          <CardSearchNext>次へ</CardSearchNext>
        </Suspense>
        <ShownSort />
      </CardSearch>
    </QueryClientProvider>
  );
  const { rerender } = render(search(sort));
  return (next: CardSort) => rerender(search(next));
}

test("sort を変えると、その並べ方で 1 ページ目から読み直す", async () => {
  const sent = stubBackend(25);
  const sortBy = renderSorted("nameAsc");
  fireEvent.click(await screen.findByRole("button", { name: "次へ" }));
  await screen.findByText("card-10");

  sortBy("costDesc");

  await screen.findByText("card-0");
  expect(sent()).toEqual([
    { limit: "10", offset: "0", sort: "nameAsc" },
    { limit: "10", offset: "10", sort: "nameAsc" },
    { limit: "10", offset: "0", sort: "costDesc" },
  ]);
});

test("名前で探している間は sort を送らず、名前を消すと元の並べ方に戻す", async () => {
  const sent = stubBackend(3);
  renderSorted("costAsc");
  await screen.findByText("card-0");
  const name = screen.getByRole("textbox", { name: "名前" });

  fireEvent.change(name, { target: { value: "fire" } });
  await waitFor(() => expect(sent().at(-1)).toEqual({ limit: "10", offset: "0", name: "fire" }));
  await waitFor(() => expect(screen.getByRole("status")).toBeEmptyDOMElement());
  fireEvent.change(name, { target: { value: "" } });

  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("costAsc"));
  // 元の並べ方の結果は読み終えているので、もう一度は送らない
  expect(sent()).toHaveLength(2);
});

test("infinite では、目印が見えるまでは最初のページだけを並べる", async () => {
  const sent = stubBackend(25);
  stubIntersection();
  renderSearch({ mode: "infinite" });

  await screen.findByText("Card 0");

  expect(cards()).toHaveLength(10);
  expect(sent()).toEqual([{ limit: "10", offset: "0" }]);
});

test("infinite では、目印が見えたら続きを読み足して後ろに並べ、終わりまで読んだら目印を消す", async () => {
  const sent = stubBackend(25);
  const intersection = stubIntersection();
  renderSearch({ mode: "infinite" });
  await screen.findByText("Card 0");

  // 読み足しても目印が見えたままなので、終わりまで続けて読み足す
  intersection.show();

  await screen.findByText("Card 24");
  expect(cards()).toHaveLength(25);
  expect(screen.queryByText("続き")).not.toBeInTheDocument();
  expect(sent().map((q) => q.offset)).toEqual(["0", "10", "20"]);
});

test("mode に合わない部品を置くと、例外を投げる", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});

  expect(() =>
    render(
      <CardSearch limit={10} mode="infinite" onSelect={vi.fn()}>
        <CardSearchPrev />
      </CardSearch>,
    ),
  ).toThrow('CardSearchPrev は CardSearch の mode="pages" で使う');
});

function Outside() {
  useCardSearch();
  return null;
}

test("CardSearch の外で部品を使うと、例外を投げる", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});

  expect(() => render(<Outside />)).toThrow("CardSearch の下で呼ぶ");
});
