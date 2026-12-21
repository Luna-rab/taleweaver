// oxlint-disable-next-line import/no-unassigned-import
import "i18next";
// oxlint-disable-next-line import/no-relative-parent-imports -- public/ は src の外にあり、@/ では指せない
import type translation from "../../public/locales/en/translation.json";

// t に渡すキーを、英語の翻訳のファイルから型で確かめる。ほかの言語とキーがそろっているかは locales.test.ts が確かめる
declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: { translation: typeof translation };
  }
}
