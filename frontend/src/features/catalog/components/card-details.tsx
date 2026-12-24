import { cn } from "cn";
import { ChevronRightIcon, RefreshCwIcon } from "lucide-react";
import { type ReactNode, Suspense } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { CardCharacteristics } from "@/domain/value-objects/card-characteristics";
import type { CardId } from "@/domain/value-objects/card-id";
import type { CardPrint } from "@/domain/value-objects/card-print";
import type { CardSide } from "@/domain/value-objects/card-side";
import {
  costIcon,
  elementIcon,
  REST_ICON,
  STAT_ICONS,
  typeIcon,
} from "@/features/catalog/appearance/card-filter-icons";
import { FIELD_NAMES, titleCase } from "@/features/catalog/appearance/card-filter-names";
import { type RulesTextPart, rulesTextLines } from "@/features/catalog/appearance/rules-text";
import { CardImage } from "@/features/catalog/components/card-image";
import { useCard, useCardsById } from "@/features/catalog/use-card";
import type { Card } from "@/infrastructure/http/catalog";

/** CardDetails の見出し。side の面の名前と、両面のカードなら裏返すボタンを並べる。読み込み中は止まる。 */
export function CardDetailsHeading({
  cardId,
  side,
  onFlip,
}: {
  cardId: CardId;
  side: CardSide;
  onFlip: () => void;
}) {
  const { t } = useTranslation();
  const card = useCard(cardId);
  if (card === null) return null;
  const { name } = (card[side] ?? card.front).characteristics;
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3 text-foreground">
      <h3 title={name} className="flex-1 truncate text-lg font-semibold">
        {name}
      </h3>
      {card.back !== null && (
        // 裏を見せている間は黒くする
        <Button
          variant={side === "back" ? "default" : "outline"}
          size="icon"
          aria-label={t("cardDetails.flip")}
          aria-pressed={side === "back"}
          onClick={onFlip}
        >
          <RefreshCwIcon />
        </Button>
      )}
    </div>
  );
}

/**
 * カードの、名前のほかのルールに関わる情報。読み込み中は止まるので、使う側が Suspense で囲む。
 * 値とゲームの用語は、画面の言語によらず原文の英語で出す（card-filter-names.ts）。
 */
export function CardDetails({
  side,
  onOpen,
  ...print
}: CardPrint & {
  side: CardSide;
  /** 関連カードを押した。 */
  onOpen: (print: CardPrint) => void;
}) {
  const { t } = useTranslation();
  const card = useCard(print.cardId);
  if (card === null) return <p className="text-sm">{t("cardSearch.missingCard")}</p>;
  const { characteristics } = card[side] ?? card.front;
  const { name, effect } = characteristics;
  return (
    <div className="@container flex flex-col gap-4 text-sm text-foreground">
      {/* 幅があれば、画像の右に数値を並べる。文は長いので、幅によらず画像の下に全幅で出す */}
      <div className="grid gap-x-5 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
        {/* 幅は、「カードを追加」のパネルの大きいカードと同じ */}
        <CardImage
          {...print}
          side={side}
          className="aspect-5/7 w-77 max-w-full justify-self-center rounded-xl shadow-md ring-1 ring-foreground/10"
        />
        <Characteristics {...characteristics} />
      </div>
      <div className="flex flex-col gap-4 empty:hidden @xl:mx-3">
        {effect !== null && (
          <div className="border-t border-border pt-4">
            <RulesText text={effect} name={name} />
          </div>
        )}
        <Restrictions legality={card.legality} />
        <References references={card.references} onOpen={onOpen} />
        <Rulings rulings={card.rulings} name={card.front.characteristics.name} />
      </div>
    </div>
  );
}

/** 名前とルールテキストのほかの特性。画像の横に並べるときは、画像の高さまで場所が余るので、大きくゆったり並べる。 */
function Characteristics(characteristics: CardCharacteristics) {
  const { elements, types } = characteristics;
  return (
    <div className="flex min-w-0 flex-col gap-4 @xl:gap-7 @xl:pt-2">
      <div className="flex flex-col gap-1.5 text-base leading-snug font-semibold @xl:gap-3.5">
        <p className="flex items-center gap-1.5 @xl:gap-2">
          {types.map((type) => (
            <Icon key={type} src={typeIcon(type)} />
          ))}
          {typeline(characteristics)}
        </p>
        <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 @xl:gap-x-5">
          {elements.map((element) => (
            <li key={element} className="flex items-center gap-1.5 @xl:gap-2">
              <Icon src={elementIcon(element)} />
              {titleCase(element)}
            </li>
          ))}
        </ul>
      </div>
      <Stats {...characteristics} />
    </div>
  );
}

/** 横に添えた名前の飾り。アイコンがなければ何も出さない。 */
function Icon({ src, className }: { src: string | null; className?: string }) {
  if (src === null) return null;
  return (
    <img
      src={src}
      alt=""
      className={cn("size-6.5 shrink-0 object-contain @xl:size-8", className)}
    />
  );
}

/** カードの数値を、何の数字か分かるようアイコンと名前を付けて並べる。値のないものは出さない。 */
function Stats({ cost, level, power, life, durability, speed }: CardCharacteristics) {
  return (
    // 4 つあるときは、1 行に収まるよう間を詰める
    <ul className="flex flex-wrap gap-x-3 gap-y-3 border-t border-border pt-3 empty:hidden @xl:pt-7 @xl:not-has-[>:nth-child(4)]:gap-x-7">
      {cost.type !== "none" && (
        // 種類は、カードと同じく玉の色で示す
        <Stat name={FIELD_NAMES.cost} value={cost.value}>
          {/* 画像の縁に余白があるので、ほかのアイコンと同じ大きさに見えるよう広げる */}
          <Icon src={costIcon(cost.type)} className="scale-107" />
        </Stat>
      )}
      <Stat name={FIELD_NAMES.level} value={level}>
        <StatBadge>
          <span className="tracking-tighter">Lv.</span>
        </StatBadge>
      </Stat>
      <Stat name={FIELD_NAMES.power} value={power}>
        <StatIcon src={STAT_ICONS.power} />
      </Stat>
      <Stat name={FIELD_NAMES.life} value={life}>
        <StatIcon src={STAT_ICONS.life} />
      </Stat>
      <Stat name={FIELD_NAMES.durability} value={durability}>
        <StatIcon src={STAT_ICONS.durability} />
      </Stat>
      <Stat name={FIELD_NAMES.speed} value={speed && titleCase(speed)}>
        <StatIcon src={STAT_ICONS.speed} />
      </Stat>
    </ul>
  );
}

function Stat({
  name,
  value,
  children,
}: {
  name: string;
  value: number | string | null;
  /** 名前と同じ意味のアイコン。読み上げない。 */
  children: ReactNode;
}) {
  if (value === null) return null;
  return (
    <li className="flex items-center gap-1.5 @xl:gap-2">
      <span aria-hidden>{children}</span>
      {/* 数字の上端と名前の下端を、アイコンの上下にそろえる。0.71 は Geist の大文字の高さで、行の余白がなくなる。数字は
          大文字より少し高いので、1px 下げる */}
      <span className="flex h-6.5 flex-col justify-between pt-px leading-[0.71] @xl:h-8">
        <span className="text-[19px] font-semibold tabular-nums @xl:text-[24px]">{value}</span>{" "}
        <span className="text-[11px] text-neutral-500 @xl:text-[13px]">{name}</span>
      </span>
    </li>
  );
}

/** 数値のアイコンの地。カードに印刷された数値と同じく、黒い地に淡い黄色で描く。 */
function StatBadge({ children }: { children: ReactNode }) {
  return (
    <span className="flex size-6.5 items-center justify-center rounded-full bg-neutral-900 text-sm font-semibold text-amber-200 @xl:size-8 @xl:text-[17px]">
      {children}
    </span>
  );
}

function StatIcon({ src }: { src: string }) {
  return (
    <StatBadge>
      <span
        className="size-3.75 bg-current mask-contain mask-center mask-no-repeat @xl:size-4.5"
        style={{ maskImage: `url("${src}")` }}
      />
    </StatBadge>
  );
}

/**
 * 種別の行。公式のカード検索と同じく、「Unique Ally — Assassin/Mage Human」のようにクラスどうしを / でつなぐ。
 * 取得元のサブタイプにはクラスも入っているので、二重に出さないよう除く。
 */
const typeline = ({ types, classes, subtypes }: CardCharacteristics) =>
  [
    types.map(titleCase),
    [
      classes.map(titleCase).join("/"),
      ...subtypes.filter((v) => !classes.some((c) => c === v)).map(titleCase),
    ],
  ]
    .map((words) => words.filter((word) => word !== "").join(" "))
    .filter((part) => part !== "")
    .join(" — ");

function RulesText({ text, name }: { text: string; name: string }) {
  return (
    <div className="flex flex-col gap-2 leading-relaxed">
      {rulesTextLines(text, name).map((line, i) => (
        <p key={i}>
          {line.map((part, j) => (
            <RulesTextPiece key={j} {...part} />
          ))}
        </p>
      ))}
    </div>
  );
}

/** 文の一片。記号は、カードの印刷に似せて描く。 */
function RulesTextPiece(part: RulesTextPart) {
  switch (part.kind) {
    case "text":
      return (
        <span className={cn(part.bold && "font-semibold", part.italic && "italic")}>
          {part.text}
        </span>
      );
    case "condition":
      return (
        <span className="inline-block rounded-full bg-neutral-900 px-2 text-xs/4.5 font-semibold whitespace-nowrap text-white">
          {part.text}
        </span>
      );
    case "cost":
      return (
        <span className="inline-block min-w-6.5 rounded-full bg-[#e8d64a] px-1.5 text-center text-[13px]/4.5 font-semibold whitespace-nowrap text-neutral-900 tabular-nums">
          {part.text}
        </span>
      );
    case "power":
    case "life":
      return (
        // 直前の数と別の行に分かれないよう、inline-block にせず、改行を禁じる文字（U+2060）の余白に描く
        <span
          role="img"
          aria-label={FIELD_NAMES[part.kind]}
          className="ml-px bg-current mask-contain mask-center mask-no-repeat px-1.5"
          style={{ maskImage: `url("${STAT_ICONS[part.kind]}")` }}
        >
          {"\u2060"}
        </span>
      );
    case "rest":
      return <img src={REST_ICON} alt="REST" className="inline-block h-4 w-auto align-[-3px]" />;
  }
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 border-t border-border pt-3">
      <h3 className="font-semibold">{title}</h3>
      {children}
    </section>
  );
}

/** フォーマットごとの枚数の制限。取得元は、禁止か枚数の制限があるフォーマットだけを載せる。 */
function Restrictions({ legality }: { legality: Card["legality"] }) {
  const { t } = useTranslation();
  const limits = Object.entries(legality);
  if (limits.length === 0) return null;
  return (
    <Section title={t("cardDetails.restrictions")}>
      <ul className="flex flex-col gap-1">
        {limits.map(([format, limit]) => (
          <li key={format} className="flex justify-between gap-2">
            <span>{titleCase(format)}</span>
            <span className={cn("font-medium", limit === 0 && "text-destructive")}>
              {limit === 0 ? t("cardDetails.banned") : t("cardDetails.limit", { number: limit })}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function References({
  references,
  onOpen,
}: {
  references: Card["references"];
  onOpen: (print: CardPrint) => void;
}) {
  const { t } = useTranslation();
  // 取得元にないカードを指す参照がある。名前も分からないので出さない
  const known = references.flatMap(({ kind, targetCardId }) =>
    targetCardId === null ? [] : [{ kind, targetCardId }],
  );
  if (known.length === 0) return null;
  return (
    <Section title={t("cardDetails.references")}>
      <Suspense fallback={<Skeleton className="h-8" />}>
        <ReferenceList references={known} onOpen={onOpen} />
      </Suspense>
    </Section>
  );
}

function ReferenceList({
  references,
  onOpen,
}: {
  references: readonly {
    readonly kind: string;
    readonly targetCardId: CardPrint["cardId"];
  }[];
  onOpen: (print: CardPrint) => void;
}) {
  const cards = useCardsById(references.map((r) => r.targetCardId));
  return (
    <ul className="-mx-2 flex flex-col">
      {references.map(({ kind, targetCardId }) => {
        const card = cards.get(targetCardId);
        if (card === undefined) return null;
        return (
          <li key={`${kind} ${targetCardId}`}>
            <button
              type="button"
              className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              onClick={() => onOpen({ cardId: card.id, editionId: card.defaultEditionId })}
            >
              <span className="flex-1">{card.front.characteristics.name}</span>
              <span className="text-xs text-muted-foreground">{titleCase(kind)}</span>
              <ChevronRightIcon aria-hidden className="size-4 text-muted-foreground" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** 裁定とエラッタ。文が長いので、閉じておく。 */
function Rulings({ rulings, name }: { rulings: Card["rulings"]; name: string }) {
  const { t } = useTranslation();
  if (rulings.length === 0) return null;
  return (
    <details className="group/rulings border-t border-border pt-3">
      {/* 矢印は、関連カードの行とそろえて右端に置く */}
      <summary className="-mx-2 flex cursor-pointer list-none items-center justify-between rounded-md px-2 py-1 font-semibold outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        {t("cardDetails.rulings", { number: rulings.length })}
        <ChevronRightIcon
          aria-hidden
          className="size-4 text-muted-foreground group-open/rulings:rotate-90"
        />
      </summary>
      <ul className="flex flex-col gap-2 pt-2">
        {rulings.map(({ title, addedOn, description }) => (
          <li
            key={`${addedOn} ${title} ${description}`}
            className="flex flex-col gap-1.5 rounded-lg bg-neutral-100 px-3 py-2.5"
          >
            <p className="flex items-center gap-2 text-xs text-neutral-600">
              <time dateTime={addedOn} className="tabular-nums">
                {addedOn}
              </time>
              {title !== null && (
                <span className="rounded border border-neutral-400 px-1.5 font-semibold text-neutral-700">
                  {titleCase(title)}
                </span>
              )}
            </p>
            <RulesText text={description} name={name} />
          </li>
        ))}
      </ul>
    </details>
  );
}
