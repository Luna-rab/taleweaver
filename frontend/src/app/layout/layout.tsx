import { useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { ErrorBoundary, type FallbackProps } from "react-error-boundary";
import { useTranslation } from "react-i18next";
import { Outlet, useLocation } from "react-router";

import { LoadError } from "@/components/status-message";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";

import { Header } from "./header";

export function Layout() {
  return (
    // ヘッダーの高さ。画面に固定で置くもの（ボードのサイドバー）が、ヘッダーの下に置くために読む
    <div className="flex h-svh flex-col [--header-height:--spacing(12)]">
      <Header />
      {/* min-h-0 がないと、中身が長いときに ScrollArea が縮まず、ページ全体が伸びてブラウザのスクロールバーが出る */}
      <ScrollArea className="min-h-0 flex-1">
        {/* 中身が短いルートでも flex-1 で残りの高さを埋められるように、表示領域と同じ高さを最低限確保する */}
        <main className="flex min-h-full flex-col">
          <PageErrorBoundary>
            <Outlet />
          </PageErrorBoundary>
        </main>
        {/* ScrollArea が自分で出すのは縦のスクロールバーだけ */}
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  );
}

/**
 * 画面の一部で受けなかった読み込みの失敗を、ヘッダーを残して受ける。ほかのページへ移ったら試し直す。
 * 試し直す前に失敗を忘れさせる。覚えたままだと、TanStack Query は読み直さずに同じ失敗を投げる。
 * URL を読むのはここだけにし、移るたびにレイアウト全体を描き直さないようにする。
 */
function PageErrorBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const client = useQueryClient();
  return (
    <ErrorBoundary
      resetKeys={[pathname]}
      onReset={() => client.removeQueries({ predicate: (query) => query.state.status === "error" })}
      FallbackComponent={PageLoadError}
    >
      {children}
    </ErrorBoundary>
  );
}

function PageLoadError({ resetErrorBoundary }: FallbackProps) {
  const { t } = useTranslation();
  return (
    <LoadError
      title={t("page.loadError.title")}
      description={t("page.loadError.description")}
      onRetry={resetErrorBoundary}
    />
  );
}
