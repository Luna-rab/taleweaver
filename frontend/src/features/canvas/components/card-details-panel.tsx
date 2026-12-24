import { ArrowLeftIcon } from "lucide-react";
import { type ReactNode, Suspense, useEffect, useRef, useState } from "react";
import { ErrorBoundary, useErrorBoundary } from "react-error-boundary";
import { useTranslation } from "react-i18next";

import { LoadError } from "@/components/status-message";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import type { CardPrint } from "@/domain/value-objects/card-print";
import { DEFAULT_MIN_SIZE, type PanelBox, type Size } from "@/features/canvas/appearance/panel-box";
import { FloatingPanel } from "@/features/canvas/components/floating-panel";
import type { useCardDetails, ViewedCard } from "@/features/canvas/use-card-details";
import { usePanelArea } from "@/features/canvas/use-panel";
import { CardDetails, CardDetailsHeading } from "@/features/catalog/components/card-details";
import { useRetryCards } from "@/features/catalog/use-card";

const PANEL_ID = "card-details";

/**
 * 初めは左上に置く。右には「カードを追加」と絞り込みのパネルが並ぶため。right は右端からの距離なので、
 * 画面より大きい値にして左端まで寄せる。上は左の一覧を開くボタンを、下は拡大縮小のボタンを避ける。
 * 画像の右に数値が並ぶ幅と、画像の下にルールテキストが見える高さにする。画面が狭ければ幅が縮み、すべて縦に並ぶ。
 */
const PANEL_BOX: PanelBox = { right: 10_000, top: 64, width: 688, height: 648 };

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
      <Details
        // 見せるカードを替えたら、スクロールの位置・選んだ面・読めなかった失敗を持ち越さない
        key={[trail.length, card.cardId, card.side].join(" ")}
        card={card}
        onOpen={(print) => {
          follow(print);
          focusPanel();
        }}
        onBack={
          trail.length > 1
            ? () => {
                back();
                focusPanel();
              }
            : null
        }
        onRetry={() => {
          retryCards();
          focusPanel();
        }}
      />
    </FloatingPanel>
  );
}

function Details({
  card,
  onOpen,
  onBack,
  onRetry,
}: {
  card: ViewedCard;
  onOpen: (print: CardPrint) => void;
  /** 戻れるカードがなければ null。 */
  onBack: (() => void) | null;
  onRetry: () => void;
}) {
  const [side, setSide] = useState(card.side);
  return (
    <ErrorBoundary
      onReset={onRetry}
      fallback={
        <Layout onBack={onBack}>
          <DetailsError />
        </Layout>
      }
    >
      <Suspense
        fallback={
          <Layout onBack={onBack}>
            <Skeleton className="aspect-5/7 w-77 rounded-xl" />
          </Layout>
        }
      >
        <Layout
          onBack={onBack}
          heading={
            <CardDetailsHeading
              cardId={card.cardId}
              side={side}
              onFlip={() => setSide(side === "front" ? "back" : "front")}
            />
          }
        >
          <CardDetails {...card} side={side} onOpen={onOpen} />
        </Layout>
      </Suspense>
    </ErrorBoundary>
  );
}

function DetailsError() {
  const { t } = useTranslation();
  const { resetBoundary } = useErrorBoundary();
  return <LoadError title={t("cardSearch.loadError")} variant="panel" onRetry={resetBoundary} />;
}

/**
 * 「戻る」と見出しを置く行と、その下でスクロールする中身。
 * 「戻る」は戻れないときも場所を空けておき、行の高さも変えない。カードを替えるたびに見出しと中身が動かないようにするため。
 */
function Layout({
  onBack,
  heading,
  children,
}: {
  onBack: (() => void) | null;
  heading?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <>
      <div className="flex h-11 shrink-0 items-center gap-1.5 border-b border-black/10 pr-3 pl-1.5">
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("cardDetails.back")}
          disabled={onBack === null}
          onClick={() => onBack?.()}
          className="disabled:opacity-30"
        >
          <ArrowLeftIcon />
        </Button>
        {heading}
      </div>
      <ScrollArea className="min-h-0 flex-1">
        <div className="p-3">{children}</div>
      </ScrollArea>
    </>
  );
}
