import { XIcon } from "lucide-react";
import { Suspense, useRef } from "react";
import { ErrorBoundary, type FallbackProps } from "react-error-boundary";
import { useTranslation } from "react-i18next";

import { LabeledTooltip } from "@/components/labeled-tooltip";
import { LoadError } from "@/components/status-message";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { PanelBox } from "@/features/canvas/appearance/panel-box";
import {
  AddCardFilterFields,
  AddCardFilterFieldsSkeleton,
} from "@/features/canvas/components/add-card-filter";
import { FloatingPanel, FloatingPanelHandle } from "@/features/canvas/components/floating-panel";
import { SearchFilterClear } from "@/features/catalog/components/search-filter/clear";
import { useRetryCatalog } from "@/features/catalog/use-card";

/** カードを探す条件を選ぶパネル。CardSearch の中に置く。見出しの下の欄だけをスクロールする。 */
export function AddCardFilterPanel({
  id,
  open,
  defaultBox,
  onClose,
}: {
  id: string;
  open: boolean;
  defaultBox: PanelBox;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const retryCatalog = useRetryCatalog();
  const panel = useRef<HTMLDivElement>(null);
  return (
    <FloatingPanel
      id={id}
      label={t("cardSearch.filter")}
      open={open}
      defaultBox={defaultBox}
      panel={panel}
    >
      <FloatingPanelHandle className="items-center">
        <h2 className="flex-1 text-sm font-medium text-foreground">{t("cardSearch.filter")}</h2>
        <SearchFilterClear
          render={<Button variant="ghost" size="sm" />}
          // 押すとこのボタンは押せなくなり、フォーカスが body に落ちる。そのまま打った Backspace で、
          // キャンバスで選んでいるカードが消えないよう、パネルに移す
          onClick={() => panel.current!.focus({ preventScroll: true })}
        >
          {t("cardSearch.clearAll")}
        </SearchFilterClear>
        <LabeledTooltip
          label={t("cardSearch.closeFilter")}
          render={
            <Button variant="ghost" size="icon" onClick={onClose}>
              <XIcon />
            </Button>
          }
        />
      </FloatingPanelHandle>
      <ScrollArea className="min-h-0 flex-1">
        <div className="p-3">
          <ErrorBoundary onReset={retryCatalog} FallbackComponent={FilterOptionsError}>
            <Suspense fallback={<AddCardFilterFieldsSkeleton />}>
              <AddCardFilterFields />
            </Suspense>
          </ErrorBoundary>
        </div>
      </ScrollArea>
    </FloatingPanel>
  );
}

function FilterOptionsError({ resetErrorBoundary }: FallbackProps) {
  const { t } = useTranslation();
  return (
    <LoadError
      title={t("cardSearch.optionsLoadError")}
      variant="panel"
      onRetry={resetErrorBoundary}
    />
  );
}
