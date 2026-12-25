import { Autocomplete } from "@base-ui/react/autocomplete";
import { cn } from "cn";
import { ChevronDownIcon } from "lucide-react";
import { type ReactNode, useId } from "react";
import { useTranslation } from "react-i18next";

import { BarSlider } from "@/components/bar-slider";
import { LoadingRegion } from "@/components/loading";
import { Button } from "@/components/ui/button";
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
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { elementIcon, typeIcon } from "@/features/catalog/appearance/card-filter-icons";
import { COST_X_NAME, FIELD_NAMES } from "@/features/catalog/appearance/card-filter-names";
import {
  type MatchField,
  SearchFilterChoice,
  type SearchFilterChoiceProps,
  SearchFilterMatch,
  SearchFilterPick,
  type SearchFilterPickProps,
} from "@/features/catalog/components/search-filter/choice";
import { SearchFilterIllustrator } from "@/features/catalog/components/search-filter/illustrator";
import {
  type RangeField,
  SearchFilterCostX,
  SearchFilterRange,
} from "@/features/catalog/components/search-filter/range";
import { SearchFilterText } from "@/features/catalog/components/search-filter/text";

/** 見出しと入力の 1 行。見出しの列は、いちばん長い見出し（Rules text など）が 1 行に収まる幅にする。 */
const ROW = "grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-2";

/** ROW の見出し。 */
const HEADING = "text-xs font-medium text-muted-foreground";

/** 押して選ぶボタン。選ぶと selection で塗る。コストの種類の 4 つが 1 行に収まるよう、文字と余白を小さくする。 */
const PICK =
  "px-1.5 text-xs text-muted-foreground aria-pressed:border-selection aria-pressed:bg-selection aria-pressed:text-selection-foreground";

/** 候補の値から、アイコンの URL を引く。アイコンのない候補は null。 */
type ItemToIcon = (item: string) => string | null;

/** 候補の前にアイコンを出す欄。 */
const ITEM_ICONS: Partial<Record<MatchField, ItemToIcon>> = {
  element: elementIcon,
  type: typeIcon,
};

/**
 * 「カードを追加」の、名前のほかの条件の欄。カードの効果に関わる欄（効果文・特徴・数・コストの種類と速さ）を先に、
 * 刷られた版（エディション）にだけ関わる欄（セット・レアリティ・イラストレーター）を最後にまとめ、細い線で分ける。
 * サブタイプ・セット・レアリティ・イラストレーターの選択肢を読む間は止まる。
 */
export function AddCardFilterFields() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col divide-y divide-border text-sm *:py-4 *:first:pt-0 *:last:pb-0">
      <Field label={FIELD_NAMES.text}>
        {(id) => (
          <SearchFilterText id={id} placeholder={t("cardFilter.textExample")} render={<Input />} />
        )}
      </Field>
      <Section>
        {(["element", "class", "type", "subtype"] as const).map((field) => (
          <SearchFilterChoice key={field} field={field}>
            {(choice) => (
              <ChoiceField
                {...choice}
                itemToIcon={ITEM_ICONS[field]}
                end={<MatchToggle field={field} />}
              />
            )}
          </SearchFilterChoice>
        ))}
      </Section>
      <Section>
        <RangeRow field="cost">
          <SearchFilterCostX>
            {(toggle) => (
              // スライダーを長く取れるよう、X と Cost を縦に並べて幅を詰める
              <Toggle
                {...toggle}
                variant="outline"
                size="sm"
                aria-label={COST_X_NAME}
                className={cn(PICK, "h-6.5 min-w-0 flex-col gap-0.5 rounded-md px-[3px]")}
              >
                <span className="text-sm leading-[0.75]">X</span>
                <span className="text-[0.5625rem] leading-[0.75]">Cost</span>
              </Toggle>
            )}
          </SearchFilterCostX>
        </RangeRow>
        {(["level", "life", "power", "durability"] as const).map((field) => (
          <RangeRow key={field} field={field} />
        ))}
      </Section>
      <Section>
        {(["costType", "speed"] as const).map((field) => (
          <SearchFilterPick key={field} field={field}>
            {(pick) => <PickField {...pick} />}
          </SearchFilterPick>
        ))}
      </Section>
      <Section>
        {(["set", "rarity"] as const).map((field) => (
          <SearchFilterChoice key={field} field={field}>
            {(choice) => <ChoiceField {...choice} />}
          </SearchFilterChoice>
        ))}
        <IllustratorField />
      </Section>
    </div>
  );
}

/** 選択肢を読み終えるまで、AddCardFilterFields と同じ並びで、見出しと欄の代わりに出す。 */
export function AddCardFilterFieldsSkeleton() {
  return (
    <LoadingRegion className="flex flex-col gap-3.5">
      {Array.from({ length: 10 }, (_, i) => (
        <div key={i} className={cn(ROW, "items-center")}>
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-8 w-full" />
        </div>
      ))}
    </LoadingRegion>
  );
}

function Section({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-3.5">{children}</div>;
}

function IllustratorField() {
  return (
    <Field label={FIELD_NAMES.illustrator}>
      {(id) => (
        <SearchFilterIllustrator>
          {(suggest) => (
            <Autocomplete.Root {...suggest}>
              <Autocomplete.Input id={id} render={<Input />} />
              <Autocomplete.Portal>
                <Autocomplete.Positioner sideOffset={6} className="isolate z-50">
                  <Autocomplete.Popup className="light max-h-(--available-height) w-(--anchor-width) overflow-hidden rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10">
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

/** 見出しを左、入力を右に置いた 1 行。children には、見出しと結び付ける id を渡す。 */
function Field({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    // 値が折り返して入力が高くなっても、見出しは 1 行目の文字にそろえる
    <div className={cn(ROW, "items-baseline")}>
      <Label htmlFor={id} className={HEADING}>
        {label}
      </Label>
      {children(id)}
    </div>
  );
}

/**
 * 選んだ値をすべて持つ（AND）か、どれかを持つ（OR）か。今の方だけを出し、押すと入れ替わる。
 * 入れ替えても大きさが変わらないよう、幅を AND に合わせて決める。
 */
function MatchToggle({ field }: { field: MatchField }) {
  const { t } = useTranslation();
  return (
    <SearchFilterMatch field={field}>
      {({ all, toggle }) => (
        <Tooltip>
          <TooltipTrigger
            // 同じボタンが 4 つ並ぶので、読み上げではどの欄のものかと今の方も伝える
            aria-label={t("cardFilter.matchOf", {
              field: FIELD_NAMES[field],
              match: all ? "AND" : "OR",
            })}
            render={
              <Button
                variant="ghost"
                size="xs"
                className="w-10 bg-muted px-0 text-[0.6875rem] text-muted-foreground hover:bg-foreground/16"
                onClick={toggle}
              />
            }
          >
            {all ? "AND" : "OR"}
          </TooltipTrigger>
          <TooltipContent>{t("cardFilter.match")}</TooltipContent>
        </Tooltip>
      )}
    </SearchFilterMatch>
  );
}

/** 打って絞った候補から選ぶ欄。選んだ値は欄の中にチップで並べ、右端の × で全部外す。end は、さらに右に置く。 */
function ChoiceField({
  label,
  valueToLabel,
  itemToIcon,
  end,
  ...root
}: SearchFilterChoiceProps & { itemToIcon?: ItemToIcon; end?: ReactNode }) {
  const { t } = useTranslation();
  const anchor = useComboboxAnchor();
  const empty = root.value.length === 0;
  return (
    <Field label={label}>
      {(id) => (
        <Combobox multiple autoHighlight {...root}>
          {/* 上下は、既定の余白（4px）では高さ 24px のボタンが入ると欄が 32px を超える。
              右は、値を選ぶと既定の余白が変わり、右端のボタンが動くので固定する */}
          <ComboboxChips ref={anchor} className="flex-nowrap items-start py-[3px] pr-1">
            {/* 値だけを折り返し、右のボタンは 1 行目に留める */}
            <div className="flex min-h-6 min-w-0 flex-1 flex-wrap items-center gap-1">
              <ComboboxValue>
                {(values: string[]) =>
                  values.map((v) => <ComboboxChip key={v}>{valueToLabel(v)}</ComboboxChip>)
                }
              </ComboboxValue>
              <ComboboxChipsInput
                id={id}
                aria-label={label}
                // 空白 1 つは、打っていないことを :placeholder-shown で見分けるため
                placeholder={empty ? t("cardFilter.any") : " "}
                // 選んだ後は、打つまで場所を取らない（-ml-1 は gap の分）。取ると、値で埋まった行の下に空の行ができる
                className={
                  empty
                    ? undefined
                    : "-ml-1 min-w-0 indent-1 not-placeholder-shown:ml-0 not-placeholder-shown:min-w-16"
                }
              />
            </div>
            <div className="flex h-6 shrink-0 items-center gap-0.5">
              {empty ? (
                <ChevronDownIcon
                  aria-hidden
                  className="pointer-events-none mx-1 size-4 text-muted-foreground"
                />
              ) : (
                <ComboboxClear
                  aria-label={t("cardFilter.clear", { field: label })}
                  className="text-muted-foreground"
                />
              )}
              {end}
            </div>
          </ComboboxChips>
          {/* 長い候補（セットの名前）も 1 行で出すよう、欄より広がるのを許す。画面に入りきらない分は省く。
              body に描くので、light を付けてパネルの中身と同じ明るさにする */}
          <ComboboxContent anchor={anchor} className="light w-auto">
            <ComboboxEmpty>{t("cardSearch.notFound")}</ComboboxEmpty>
            <ComboboxList>
              {(v: string) => (
                <ComboboxItem key={v} value={v}>
                  {itemToIcon && <ItemIcon src={itemToIcon(v)} />}
                  <span className="truncate">{root.itemToStringLabel(v)}</span>
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
      )}
    </Field>
  );
}

/** 候補の前のアイコン。ない候補も同じ幅を空け、名前の左端をそろえる。名前が隣にあるので読み上げない。 */
function ItemIcon({ src }: { src: string | null }) {
  return (
    <span className="size-5 shrink-0">
      {src !== null && <img src={src} alt="" className="size-full object-contain" />}
    </span>
  );
}

/** 1 つだけ選ぶ欄。選択肢を全部並べ、押して選ぶ。選んだ項目は selection で塗り、もう一度押すと外れる。 */
function PickField({
  label,
  items,
  value,
  onValueChange,
  itemToStringLabel,
}: SearchFilterPickProps) {
  return (
    <Field label={label}>
      {() => (
        <ToggleGroup
          variant="outline"
          size="sm"
          spacing={1}
          aria-label={label}
          className="flex-wrap"
          value={value}
          onValueChange={onValueChange}
        >
          {items.map((item) => (
            <ToggleGroupItem key={item} value={item} className={cn(PICK, "min-w-10")}>
              {itemToStringLabel(item)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
    </Field>
  );
}

/**
 * 下限と上限のつまみを動かして選ぶ欄。選んだ範囲を右端に出す。children はその左に置く。
 * ない行は幅を空けず、スライダーを伸ばす。目盛りの多い Life で、1 目盛りを狙えるようにするため。
 */
function RangeRow({ field, children }: { field: RangeField; children?: ReactNode }) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <SearchFilterRange field={field}>
      {({ label, text, slider }) => (
        <div className={cn(ROW, "items-center")}>
          <span id={id} className={HEADING}>
            {label}
          </span>
          <div className="flex h-7 items-center gap-2">
            <BarSlider
              {...slider}
              aria-labelledby={id}
              // 絞っている行だけを目立たせる
              muted={text === null}
              className="min-w-0 flex-1"
            />
            {children}
            <span
              className={cn(
                "w-12 shrink-0 text-right text-xs whitespace-nowrap tabular-nums",
                text === null && "text-muted-foreground",
              )}
            >
              {text ?? t("cardFilter.any")}
            </span>
          </div>
        </div>
      )}
    </SearchFilterRange>
  );
}
