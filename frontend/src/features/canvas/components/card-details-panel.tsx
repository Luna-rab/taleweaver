import { ArrowLeftIcon } from "lucide-react";
import { Suspense, useEffect, useRef } from "react";
import { ErrorBoundary, type FallbackProps } from "react-error-boundary";
import { useTranslation } from "react-i18next";

import { LoadError } from "@/components/status-message";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { DEFAULT_MIN_SIZE, type PanelBox, type Size } from "@/features/canvas/appearance/panel-box";
import { FloatingPanel } from "@/features/canvas/components/floating-panel";
import type { useCardDetails } from "@/features/canvas/use-card-details";
import { usePanelArea } from "@/features/canvas/use-panel";
import { CardDetails } from "@/features/catalog/components/card-details";
import { useRetryCards } from "@/features/catalog/use-card";

const PANEL_ID = "card-details";

/**
 * 初めは左上に置く。右には「カードを追加」と絞り込みのパネルが並ぶため。right は右端からの距離なので、
 * 画面より大きい値にして左端まで寄せる。上は左の一覧を開くボタンを、下は拡大縮小のボタンを避ける。
 * 画像の右に数値が並ぶ幅と、画像の下にルールテキストが見える高さにする。画面が狭ければ幅が縮み、すべて縦に並ぶ。
 */
const PANEL_BOX: PanelBox = { right: 10_000, top: 64, width: 688, height: 608 };

/** カードの画像がちょうど収まる幅。 */
const PANEL_MIN_SIZE: Size = { ...DEFAULT_MIN_SIZE, width: 336 };

/** キャンバスのカードをダブルクリックしたときに、そのカードの詳細を見せるパネル。開いていなければ何も出さない。 */
export function CardDetailsPanel(details: ReturnType<typeof useCardDetails>) {
  return details.trail.length === 0 ? null : <OpenPanel {...details} />;
}

function OpenPanel({ trail, follow, back, close }: ReturnType<typeof useCardDetails>) {
  const { t } = useTranslation();
  const { raise } = usePanelArea();
  const retryCards = useRetryCards();
  const panel = useRef<HTMLDivElement>(null);
  const card = trail.at(-1)!;

  // 開いたままほかのパネルの後ろにあるときも、別のカードを開いたら手前に出す
  useEffect(() => {
    raise(PANEL_ID);
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- card は、別のカードを開いた合図に使う
  }, [card, raise]);

  // 押したボタンが消えると、フォーカスが body に落ちる。そのまま打った Backspace で、
  // キャンバスで選んでいるカードが消えないよう、パネルに移す
  const focusPanel = () => panel.current!.focus({ preventScroll: true });

  return (
    <FloatingPanel
      id={PANEL_ID}
      label={t("cardDetails.title")}
      defaultBox={PANEL_BOX}
      minSize={PANEL_MIN_SIZE}
      panel={panel}
      closeLabel={t("cardDetails.close")}
      onClose={close}
    >
      {trail.length > 1 && (
        <div className="shrink-0 border-b border-black/10 px-1.5 py-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              back();
              focusPanel();
            }}
          >
            <ArrowLeftIcon />
            {t("cardDetails.back")}
          </Button>
        </div>
      )}
      {/* 見せるカードを替えたら、スクロールの位置・選んだタブ・読めなかった失敗を持ち越さない */}
      <ScrollArea key={[trail.length, card.cardId, card.side].join(" ")} className="min-h-0 flex-1">
        <div className="p-3">
          <ErrorBoundary
            onReset={() => {
              retryCards();
              focusPanel();
            }}
            FallbackComponent={DetailsError}
          >
            <Suspense fallback={<Skeleton className="aspect-5/7 w-77 rounded-xl" />}>
              <CardDetails
                {...card}
                onOpen={(print) => {
                  follow(print);
                  focusPanel();
                }}
              />
            </Suspense>
          </ErrorBoundary>
        </div>
      </ScrollArea>
    </FloatingPanel>
  );
}

function DetailsError({ resetErrorBoundary }: FallbackProps) {
  const { t } = useTranslation();
  return (
    <LoadError title={t("cardSearch.loadError")} variant="panel" onRetry={resetErrorBoundary} />
  );
}
