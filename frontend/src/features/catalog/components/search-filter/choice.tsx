import type { ReactNode } from "react";

import {
  costTypeName,
  FIELD_NAMES,
  rarityName,
  titleCase,
} from "@/features/catalog/appearance/card-filter-names";
import { useCardFilterOptions, useCardSets } from "@/features/catalog/use-card-filter-options";
import { useCardSearchFilter } from "@/features/catalog/use-card-search";
import { CHOICES, type Choice } from "@/infrastructure/http/card-filter";

// 値の並びから選ぶ欄。Combobox・ToggleGroup の根は要素でないので、
// render で差し替えるのではなく、根に渡す props を children の関数に渡す。

/** 1 枚が複数持ちうるので、AND と OR を切り替えられる欄。 */
export type MatchField = "element" | "class" | "type" | "subtype";

/** SearchFilterChoice が children に渡す props。label・valueToLabel のほかは Combobox の Root に渡せる。 */
export type SearchFilterChoiceProps = {
  /** 欄の見出し（例: Element）。 */
  label: string;
  items: readonly string[];
  value: string[];
  onValueChange: (value: string[]) => void;
  /** 候補の書き方。打った文字はこれと比べて絞る。 */
  itemToStringLabel: (item: string) => string;
  /** 選んだ値の書き方（チップなど）。 */
  valueToLabel: (item: string) => string;
};

type ChoiceChildren = (props: SearchFilterChoiceProps) => ReactNode;

/**
 * 値の並びから選ぶ欄を、Combobox で組むための props を children に渡す。
 * サブタイプ・セット・レアリティは選択肢を読む間は止まる。ほかは止まらない。
 */
export function SearchFilterChoice({
  field,
  children,
}: {
  field: MatchField | "set" | "rarity";
  children: ChoiceChildren;
}) {
  switch (field) {
    case "subtype":
      return <SubtypeChoice>{children}</SubtypeChoice>;
    case "set":
      return <SetChoice>{children}</SetChoice>;
    case "rarity":
      return <RarityChoice>{children}</RarityChoice>;
    default:
      return (
        <MatchChoice field={field} items={CHOICES[field]}>
          {children}
        </MatchChoice>
      );
  }
}

/** SearchFilterPick が children に渡す props。label・itemToStringLabel のほかは、1 つだけ選ぶ ToggleGroup の Root に渡せる。 */
export type SearchFilterPickProps = Omit<SearchFilterChoiceProps, "valueToLabel">;

/**
 * どれか 1 つを選ぶか、何も選ばない欄を、ToggleGroup で組むための props を children に渡す。
 * 選んだ値をもう一度押すと外れる。止まらない。
 */
export function SearchFilterPick({
  field,
  children,
}: {
  field: "costType" | "speed";
  children: (props: SearchFilterPickProps) => ReactNode;
}) {
  const { filter, change } = useCardSearchFilter();
  const picked = filter[field];
  return children({
    label: FIELD_NAMES[field],
    items: CHOICES[field],
    value: picked === undefined ? [] : [picked],
    onValueChange: ([value]) => change({ [field]: value }),
    itemToStringLabel: field === "costType" ? costTypeName : titleCase,
  });
}

/**
 * OR だけで探す欄の props を作る。Combobox の値は文字列なので、レアリティの数は文字列にして渡し、
 * 受け取ったら選択肢から引き直す。選んだ値は、選択肢の順に並べ直す。候補の書き方は、既定で選んだ値と同じにする。
 */
function orChoice<T extends string | number>(
  label: string,
  values: readonly T[],
  selected: readonly T[] | undefined,
  name: (v: T) => string,
  onChange: (selected: T[]) => void,
  itemName: (v: T) => string = name,
): SearchFilterChoiceProps {
  const byKey = new Map(values.map((v) => [String(v), v]));
  return {
    label,
    items: values.map(String),
    value: (selected ?? []).map(String),
    onValueChange: (keys) => onChange(values.filter((v) => keys.includes(String(v)))),
    itemToStringLabel: (key) => itemName(byKey.get(key)!),
    valueToLabel: (key) => name(byKey.get(key)!),
  };
}

function RarityChoice({ children }: { children: ChoiceChildren }) {
  const { rarities } = useCardFilterOptions();
  const { filter, change } = useCardSearchFilter();
  return children(
    orChoice(FIELD_NAMES.rarity, rarities, filter.rarity, rarityName, (rarity) =>
      change({ rarity }),
    ),
  );
}

// 描くたびに作ると、ほかの欄に打つたびに値が変わったとみなされ、空の欄まで描き直す
const EMPTY_CHOICE: Choice<string> = { values: [], all: false };

/** 欄の Choice と、片方（選んだ値か AND か）だけを書き換え、もう片方を保つ関数。 */
function useChoice(field: MatchField) {
  const { filter, change } = useCardSearchFilter();
  const choice: Choice<string> = filter[field] ?? EMPTY_CHOICE;
  return {
    choice,
    set: (fields: Partial<Choice<string>>) => change({ [field]: { ...choice, ...fields } }),
  };
}

function MatchChoice({
  field,
  items,
  children,
}: {
  field: MatchField;
  items: readonly string[];
  children: ChoiceChildren;
}) {
  const { choice, set } = useChoice(field);
  return children({
    label: FIELD_NAMES[field],
    items,
    value: [...choice.values],
    onValueChange: (values) => set({ values }),
    itemToStringLabel: titleCase,
    valueToLabel: titleCase,
  });
}

function SubtypeChoice({ children }: { children: ChoiceChildren }) {
  const { subtypes } = useCardFilterOptions();
  return (
    <MatchChoice field="subtype" items={subtypes}>
      {children}
    </MatchChoice>
  );
}

/**
 * セットは略号で選ぶ。候補には名前も出し、名前でも探せるようにする。1 枚は 1 つのセットにしか入らない。
 * 探すのは新しいセットのことが多いので、発売の新しい順に並べる。発売日のないセットは最後に置く。
 */
function SetChoice({ children }: { children: ChoiceChildren }) {
  const sets = useCardSets();
  const { filter, change } = useCardSearchFilter();
  const names = new Map<string, string>(sets.map((s) => [s.prefix, s.name]));
  const newestFirst = sets.toSorted((a, b) =>
    (b.releaseDate ?? "").localeCompare(a.releaseDate ?? ""),
  );
  return children(
    orChoice(
      FIELD_NAMES.set,
      newestFirst.map((s) => s.prefix),
      filter.set,
      String,
      (set) => change({ set }),
      (prefix) => `${prefix} — ${names.get(prefix)}`,
    ),
  );
}

/** SearchFilterMatch が children に渡す値。 */
export type SearchFilterMatchProps = {
  /** 選んだ値をすべて持つカードを探す（AND）か。false なら、どれかを持つカードを探す（OR）。 */
  all: boolean;
  /** AND と OR を入れ替える。 */
  toggle: () => void;
};

/** AND と OR を切り替えるボタンを組むための値を children に渡す。値を選ぶ前にも切り替えられる。止まらない。 */
export function SearchFilterMatch({
  field,
  children,
}: {
  field: MatchField;
  children: (props: SearchFilterMatchProps) => ReactNode;
}) {
  const { choice, set } = useChoice(field);
  return children({ all: choice.all, toggle: () => set({ all: !choice.all }) });
}
