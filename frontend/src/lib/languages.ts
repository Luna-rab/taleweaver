/** 画面の言語。翻訳のファイル（public/locales/<言語>/translation.json）を持つもの。 */
export const LANGUAGES = ["ja", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

/** 言語を選ぶメニューに出す名前。今の言語が読めない人も選べるよう、訳さずその言語で書く。 */
export const LANGUAGE_NAMES = { ja: "日本語", en: "English" } satisfies Record<Language, string>;
