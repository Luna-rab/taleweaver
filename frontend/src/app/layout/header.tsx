import { useTranslation } from "react-i18next";
import { Link, NavLink } from "react-router";

import { BrandMark } from "@/components/brand-mark";
import { LanguageMenu } from "@/components/language-menu";

export function Header() {
  const { t } = useTranslation();
  return (
    <header className="flex h-(--header-height) shrink-0 items-center gap-5 px-4">
      <Link
        to="/boards"
        className="flex items-center gap-2 rounded-md text-[15px] font-semibold tracking-[-0.02em] outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <BrandMark className="size-6" />
        Taleweaver
      </Link>
      <div aria-hidden className="h-4 w-px bg-border" />
      <NavLink
        to="/boards"
        className="-ml-2 rounded-md px-2 py-1 text-[13px] font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:text-foreground"
      >
        {t("nav.boards")}
      </NavLink>
      <div className="ml-auto">
        <LanguageMenu />
      </div>
    </header>
  );
}
