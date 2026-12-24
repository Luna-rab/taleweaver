import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { LanguageMenu } from "@/components/language-menu";

export function Header() {
  const { t } = useTranslation();
  return (
    <header className="flex h-(--header-height) shrink-0 items-center gap-6 border-b border-foreground/6 px-6">
      <Link to="/" className="text-[15px] font-semibold tracking-tight">
        Taleweaver
      </Link>
      <Link
        to="/boards"
        className="text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        {t("nav.boards")}
      </Link>
      <div className="ml-auto">
        <LanguageMenu />
      </div>
    </header>
  );
}
