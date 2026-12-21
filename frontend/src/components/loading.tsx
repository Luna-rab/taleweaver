import { cn } from "cn";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

/** 「読み込み中」の後ろに 3 つの点を並べ、左から順に濃くして、待っていることを伝える。 */
export function Loading({ className }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <p role="status" className={cn("text-sm text-muted-foreground", className)}>
      {t("common.loading")}
      <span aria-hidden>
        {Array.from({ length: 3 }, (_, i) => (
          <span
            key={i}
            className="animate-loading-dot motion-reduce:animate-none"
            style={{ animationDelay: `${i * 0.2}s` }}
          >
            .
          </span>
        ))}
      </span>
    </p>
  );
}

/** スケルトンを包み、読み込み中であることを支援技術に伝える。スケルトンは形だけで、読み上げる中身がないため。 */
export function LoadingRegion({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div role="status" aria-label={t("common.loading")} className={className}>
      {children}
    </div>
  );
}
