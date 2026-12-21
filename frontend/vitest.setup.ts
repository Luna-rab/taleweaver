import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { afterEach } from "vitest";

import en from "./public/locales/en/translation.json";
import ja from "./public/locales/ja/translation.json";

// src/app/i18n.ts は翻訳のファイルを HTTP で読むので、テストでは同じファイルを直に渡す
await i18n.use(initReactI18next).init({
  lng: "ja",
  resources: { ja: { translation: ja }, en: { translation: en } },
  interpolation: { escapeValue: false },
});

// Vitest の globals を有効にしていないので、Testing Library は描画した DOM を自動では片付けない
afterEach(() => {
  cleanup();
});
