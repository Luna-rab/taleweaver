import { Autocomplete } from "@base-ui/react/autocomplete";
import { cn } from "cn";
import { SearchIcon } from "lucide-react";
import { Fragment, type ReactNode, useId } from "react";
import { useTranslation } from "react-i18next";

import { LoadingRegion } from "@/components/loading";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxClear,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  ComboboxValue,
  useComboboxAnchor,
} from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { elementColors } from "@/features/catalog/appearance/element-colors";
import {
  type MatchField,
  SearchFilterChoice,
  type SearchFilterChoiceProps,
  SearchFilterMatch,
} from "@/features/catalog/components/search-filter/choice";
import { SearchFilterIllustrator } from "@/features/catalog/components/search-filter/illustrator";
import {
  SearchFilterCostX,
  SearchFilterRange,
  type SearchFilterRangeField,
} from "@/features/catalog/components/search-filter/range";
import { SearchFilterText } from "@/features/catalog/components/search-filter/text";

/** 打つ欄の地。検索欄・押して選ぶ項目と同じ薄い灰色で塗り、縁はフォーカスがあるときだけ出す。 */
const FILLED = "border-transparent bg-black/5 bg-clip-border";

/**
 * 「カードを追加」の、名前のほかの条件の欄。カードの効果に関わる欄（効果文・特徴・数・コストの種類と速さ）を先に、
 * 刷られた版（エディション）にだけ関わる欄（セット・レアリティ・イラストレーター）を最後にまとめ、細い線で分ける。
 * サブタイプ・セット・レアリティ・イラストレーターの選択肢を読む間は止まる。
 */
export function AddCardFilterFields() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col divide-y divide-border text-sm *:py-4 *:first:pt-0 *:last:pb-0">
      <Field label={t("cardFilter.field.text")}>
        {(id) => (
          <SearchFilterText
            id={id}
            placeholder={t("cardFilter.textExample")}
            render={<Input className={FILLED} />}
          />
        )}
      </Field>
      <Section>
        <SearchFilterChoice field="element">
          {(choice) => (
            <PickField {...choice} aside={<MatchToggle field="element" />} dots={elementColors} />
          )}
        </SearchFilterChoice>
        {(["type", "class"] as const).map((field) => (
          <SearchFilterChoice key={field} field={field}>
            {(choice) => <PickField {...choice} aside={<MatchToggle field={field} />} />}
          </SearchFilterChoice>
        ))}
        <SearchFilterChoice field="subtype">
          {(choice) => <ChoiceField {...choice} aside={<MatchToggle field="subtype" />} />}
        </SearchFilterChoice>
      </Section>
      {/* 見出し・下限・区切り・上限の 4 列。見出しの列は、言語ごとにいちばん長い見出しの幅になる */}
      <div className="grid grid-cols-[auto_1fr_auto_1fr] gap-x-2 gap-y-2">
        <RangeField field="cost" />
        <label className="col-span-4 flex items-center gap-1.5 text-xs text-muted-foreground">
          <SearchFilterCostX>{(check) => <Checkbox {...check} />}</SearchFilterCostX>
          {t("cardFilter.costX")}
        </label>
        {(["level", "life", "power", "durability"] as const).map((field) => (
          <RangeField key={field} field={field} />
        ))}
      </div>
      <Section>
        {(["costType", "speed"] as const).map((field) => (
          <SearchFilterChoice key={field} field={field}>
            {(choice) => <PickField {...choice} />}
          </SearchFilterChoice>
        ))}
      </Section>
      <Section>
        <SearchFilterChoice field="set">
          {(choice) => <ChoiceField {...choice} />}
        </SearchFilterChoice>
        <SearchFilterChoice field="rarity">
          {(choice) => <PickField {...choice} />}
        </SearchFilterChoice>
        <IllustratorField />
      </Section>
    </div>
  );
}

/** 選択肢を読み終えるまで、AddCardFilterFields と同じ並びで、見出しと欄の代わりに出す。 */
export function AddCardFilterFieldsSkeleton() {
  return (
    <LoadingRegion className="flex flex-col gap-4">
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="flex flex-col gap-1.5">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-8 w-full" />
        </div>
      ))}
    </LoadingRegion>
  );
}

function Section({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-3">{children}</div>;
}

function IllustratorField() {
  const { t } = useTranslation();
  return (
    <Field label={t("cardFilter.field.illustrator")}>
      {(id) => (
        <SearchFilterIllustrator>
          {(suggest) => (
            <Autocomplete.Root {...suggest}>
              <Autocomplete.Input id={id} render={<Input className={FILLED} />} />
              <Autocomplete.Portal>
                <Autocomplete.Positioner sideOffset={6} className="isolate z-50">
                  <Autocomplete.Popup className="max-h-(--available-height) w-(--anchor-width) overflow-hidden rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10">
                    <Autocomplete.List className="max-h-72 overflow-y-auto overscroll-contain p-1 data-empty:p-0">
                      {(name: string) => (
                        <Autocomplete.Item
                          key={name}
                          value={name}
                          className="flex cursor-default rounded-md px-1.5 py-1 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
                        >
                          {name}
                        </Autocomplete.Item>
                      )}
                    </Autocomplete.List>
                  </Autocomplete.Popup>
                </Autocomplete.Positioner>
              </Autocomplete.Portal>
            </Autocomplete.Root>
          )}
        </SearchFilterIllustrator>
      )}
    </Field>
  );
}

/** 見出しと、その欄の入力。children には、見出しと結び付ける id を渡す。 */
function Field({
  label,
  aside,
  children,
}: {
  label: string;
  /** 見出しの右に置くもの（AND と OR の切り替えなど）。 */
  aside?: ReactNode;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id} className="text-xs font-medium text-muted-foreground">
          {label}
        </Label>
        {aside}
      </div>
      {children(id)}
    </div>
  );
}

/** 選んだ値をすべて持つ（AND）か、どれかを持つ（OR）かの切り替え。見出しより目立たない形にする。 */
function MatchToggle({ field }: { field: MatchField }) {
  return (
    <SearchFilterMatch field={field}>
      {(root) => (
        <ToggleGroup className="gap-0 rounded-md bg-muted p-0.5" {...root}>
          {(
            [
              ["all", "AND"],
              ["any", "OR"],
            ] as const
          ).map(([value, label]) => (
            <ToggleGroupItem
              key={value}
              value={value}
              // 薄い溝の中で、選んでいる方だけを白く浮かせる
              className="h-5 min-w-9 rounded-[5px] px-1.5 text-[0.6875rem] text-muted-foreground hover:bg-transparent aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs"
            >
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
    </SearchFilterMatch>
  );
}

/**
 * 打って絞った候補から選ぶ欄。選んだ値は欄の中にチップで並べ、右端の × で全部外す。
 * AND と OR を切り替えられる欄は、チップのあいだに今の当て方を書き、切り替えた結果を値の並びで読めるようにする。
 */
function ChoiceField({
  label,
  valueToLabel,
  all,
  aside,
  ...root
}: SearchFilterChoiceProps & { aside?: ReactNode }) {
  const { t } = useTranslation();
  const anchor = useComboboxAnchor();
  return (
    <Field label={label} aside={aside}>
      {(id) => (
        <Combobox multiple autoHighlight {...root}>
          <ComboboxChips ref={anchor} className={FILLED}>
            <SearchIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
            <ComboboxValue>
              {(values: string[]) => (
                <>
                  {values.map((v, i) => (
                    <Fragment key={v}>
                      {all !== undefined && i > 0 && (
                        <span className="text-[0.625rem] font-medium text-muted-foreground">
                          {all ? "AND" : "OR"}
                        </span>
                      )}
                      <ComboboxChip>{valueToLabel(v)}</ComboboxChip>
                    </Fragment>
                  ))}
                  <ComboboxChipsInput id={id} aria-label={label} />
                </>
              )}
            </ComboboxValue>
            <ComboboxClear
              aria-label={t("cardFilter.clear", { field: label })}
              className="ml-auto text-muted-foreground"
            />
          </ComboboxChips>
          <ComboboxContent anchor={anchor}>
            <ComboboxEmpty>{t("cardSearch.notFound")}</ComboboxEmpty>
            <ComboboxList>
              {(v: string) => (
                <ComboboxItem key={v} value={v}>
                  {root.itemToStringLabel(v)}
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
      )}
    </Field>
  );
}

/** 選択肢が少ない欄を、全部並べて押して選ぶ。選んだ項目は、トレイで持っている道具と同じ黒い地で示す。 */
function PickField({
  label,
  items,
  value,
  onValueChange,
  itemToStringLabel,
  aside,
  dots,
}: SearchFilterChoiceProps & {
  aside?: ReactNode;
  /** 値ごとの、名前の前に付ける丸の色のクラス。 */
  dots?: Readonly<Record<string, string>>;
}) {
  return (
    <Field label={label} aside={aside}>
      {() => (
        <ToggleGroup
          multiple
          size="sm"
          spacing={1}
          aria-label={label}
          className="flex-wrap"
          value={value}
          onValueChange={onValueChange}
        >
          {items.map((item) => (
            <ToggleGroupItem
              key={item}
              value={item}
              className="min-w-10 cursor-pointer gap-1.5 bg-black/5 px-2 text-neutral-700 hover:bg-black/10 aria-pressed:bg-neutral-900 aria-pressed:text-white"
            >
              {dots !== undefined && (
                // 黒い地の上でも暗い色の丸が見えるよう、白い縁を付ける
                <span
                  aria-hidden
                  className={cn("size-2.5 rounded-full ring-1 ring-white/70", dots[item])}
                />
              )}
              {itemToStringLabel(item)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
    </Field>
  );
}

/** 下限と上限を打つ欄。縦を詰めるため、見出しは左に置く。2 列に並べても欄の縦がそろうよう、親の格子の 4 列に載せる。 */
function RangeField({ field }: { field: SearchFilterRangeField }) {
  const { t } = useTranslation();
  const id = useId();
  const input = <Input className={cn(FILLED, "h-7 px-1 text-center tabular-nums")} />;
  return (
    <div className="col-span-4 grid grid-cols-subgrid items-center">
      <Label htmlFor={id} className="text-xs font-medium whitespace-nowrap text-muted-foreground">
        {t(`cardFilter.field.${field}`)}
      </Label>
      <SearchFilterRange
        field={field}
        side="min"
        id={id}
        placeholder={t("cardFilter.min")}
        render={input}
      />
      <span className="text-xs text-muted-foreground">{t("cardFilter.rangeSeparator")}</span>
      <SearchFilterRange
        field={field}
        side="max"
        placeholder={t("cardFilter.max")}
        render={input}
      />
    </div>
  );
}
