import { LanguagesIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { type Language, LANGUAGE_NAMES, LANGUAGES } from "@/lib/languages";

/** 画面の言語を選ぶメニュー。 */
export function LanguageMenu() {
  const { t, i18n } = useTranslation();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground hover:text-foreground"
            aria-label={t("language")}
          />
        }
      >
        <LanguagesIcon />
        {/* ブラウザの設定から決めたときの language は ja-JP などなので、読んだ翻訳のファイルの言語を使う */}
        {LANGUAGE_NAMES[i18n.resolvedLanguage as Language]}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto">
        <DropdownMenuRadioGroup
          value={i18n.resolvedLanguage}
          onValueChange={(language: Language) => void i18n.changeLanguage(language)}
        >
          {LANGUAGES.map((language) => (
            <DropdownMenuRadioItem key={language} value={language} lang={language} closeOnClick>
              {LANGUAGE_NAMES[language]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
