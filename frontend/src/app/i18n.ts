import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import Backend from "i18next-http-backend";
import { initReactI18next } from "react-i18next";

import { LANGUAGES } from "@/lib/languages";

// 読み上げの発音やブラウザの翻訳が、表示している言語に合うようにする
i18n.on("languageChanged", (language) => {
  document.documentElement.lang = language;
});

// oxlint-disable-next-line import/no-named-as-default-member
void i18n
  // 翻訳のファイルは public/locales/<言語>/translation.json
  .use(Backend)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    supportedLngs: LANGUAGES,
    fallbackLng: "en",
    // ブラウザの言語が ja-JP や en-US でも、ja と en のファイルだけを読む
    load: "languageOnly",
    // 前に選んだ言語、ブラウザの設定の順に見る。既定の順は index.html の lang も見るので、
    // どちらにも合わない人が fallbackLng ではなく lang の言語になる
    detection: { order: ["localStorage", "navigator"] },
    interpolation: {
      // React が描くときにエスケープするので、重ねると名前の & が &amp; と出る
      escapeValue: false,
    },
  });

export default i18n;
