import { cn } from "cn";
import { CloudOffIcon, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

/**
 * 置く場所ごとの形。
 * - page: 画面や欄の中央に出す
 * - outline: 一覧の場所に、点線の枠で出す
 * - panel: 狭いパネルに出す。外側にも余白があるので横の余白を詰める。行の長さをそろえる折り返し（text-balance）も切る。
 *   狭い幅では 1 行に収まる文まで 2 行に分け、語の途中で切るため
 * - card: 模様のある背景の上に出す。読めるよう地を敷く
 */
const VARIANTS = {
  page: "",
  outline: "border",
  panel: "px-0 text-wrap",
  card: "max-w-sm flex-none bg-background shadow-sm ring-1 ring-foreground/10",
};

type Variant = keyof typeof VARIANTS;

/**
 * 中身の代わりに、何が起きたかと次にできることを出す。読めなかったとき・見つからないとき・空のときに使う。
 * children には、次にできる操作のボタンを置く。
 */
export function StatusMessage({
  icon: Icon,
  title,
  description,
  variant = "page",
  children,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  variant?: Variant;
  children?: ReactNode;
}) {
  return (
    // 文字の色を決める。Empty は決めないので、灰色の文字の中に置くと見出しとボタンまで灰色になる。
    // 日本語は語の途中で折り返さないよう、文節で折り返す
    <Empty className={cn("text-foreground [word-break:auto-phrase]", VARIANTS[variant])}>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        {description && <EmptyDescription>{description}</EmptyDescription>}
      </EmptyHeader>
      {children && <EmptyContent>{children}</EmptyContent>}
    </Empty>
  );
}

/** 読めなかったことと、読み直すボタンを出す。onRetry は、覚えた失敗を忘れてから描き直す関数。 */
export function LoadError({
  title,
  description,
  variant,
  onRetry,
}: {
  title: string;
  description?: string;
  variant?: Variant;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  return (
    <StatusMessage icon={CloudOffIcon} title={title} description={description} variant={variant}>
      <Button variant="outline" onClick={onRetry}>
        {t("common.retry")}
      </Button>
    </StatusMessage>
  );
}
