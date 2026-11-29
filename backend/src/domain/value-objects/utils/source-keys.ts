import { ensure } from "./rule-violation.js";

// 取得元の id と slug の規則。カードの面・エディションの面・セットで値の種類は違うが、規則は同じ。

/** 大文字小文字を区別する。小文字にそろえない。 */
export function ensureSourceId(v: string): void {
  ensure(v.length > 0 && v.trim() === v, `取得元の id が空か、前後に空白がある: "${v}"`);
}

export function ensureSlug(v: string): void {
  ensure(/^\S+$/.test(v), `slug が空か、空白を含む: "${v}"`);
}
