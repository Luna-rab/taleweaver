import { Suspense } from "react";
import { ErrorBoundary, type FallbackProps } from "react-error-boundary";
import { useTranslation } from "react-i18next";

import { LoadError } from "@/components/status-message";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { PanelBox } from "@/features/canvas/appearance/panel-box";
import {
  AddCardFilterFields,
  AddCardFilterFieldsSkeleton,
} from "@/features/canvas/components/add-card-filter";
import { BoardPanel } from "@/features/canvas/components/board-panel";
import { usePanelFocus } from "@/features/canvas/use-panel";
import { SearchFilterClear } from "@/features/catalog/components/search-filter/clear";
import { useRetryCatalog } from "@/features/catalog/use-card";

/** カードを探す条件を選ぶパネル。CardSearch の中に置く。欄だけをスクロールし、「すべて解除」は下端に留める。 */
export function AddCardFilterPanel({
  open,
  id,
  defaultBox,
  onClose,
}: {
  open: boolean;
  id: string;
  defaultBox: PanelBox;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const retryCatalog = useRetryCatalog();
  const { panel, focusPanel } = usePanelFocus();
  return (
    <BoardPanel
      open={open}
      id={id}
      label={t("cardSearch.filter")}
      defaultBox={defaultBox}
      panel={panel}
      closeLabel={t("cardSearch.closeFilter")}
      onClose={onClose}
    >
      <ScrollArea className="min-h-0 flex-1 *:data-[slot=scroll-area-viewport]:mask-y-from-[calc(100%-0.75rem)]">
        <div className="p-3">
          <ErrorBoundary
            onReset={() => {
              retryCatalog();
              focusPanel();
            }}
            FallbackComponent={FilterOptionsError}
          >
            <Suspense fallback={<AddCardFilterFieldsSkeleton />}>
              <AddCardFilterFields />
            </Suspense>
          </ErrorBoundary>
        </div>
      </ScrollArea>
      <div className="flex shrink-0 justify-end px-3 py-2">
        <SearchFilterClear render={<Button variant="outline" size="sm" />} onClick={focusPanel}>
          {t("cardSearch.clearAll")}
        </SearchFilterClear>
      </div>
    </BoardPanel>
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
