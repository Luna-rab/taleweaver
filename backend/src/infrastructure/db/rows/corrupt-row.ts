import type { z } from "zod";

/**
 * DB から読んだ行が、書いたはずの形や業務の規則に合わない。DB は TypeScript の外にあり、手で書き換えたり
 * 移行で壊れたりしうるので、読むたびに確かめる。
 * RuleViolation のままにしないのは、集約が RuleViolation を「取得元のデータが規則に合わない」拒否に変えるため。
 */
export class CorruptRowError extends Error {
  override name = "CorruptRowError";
}

/**
 * 行を schema で確かめて value object にする。schema の transform が value object のコンストラクタを呼ぶので、
 * zod の失敗も value object の RuleViolation も CorruptRowError に変え、元の例外を cause に残す。
 */
export function parseRow<S extends z.ZodType>(table: string, schema: S, row: unknown): z.output<S> {
  try {
    return schema.parse(row);
  } catch (error) {
    throw new CorruptRowError(`${table} の行が想定と合わない`, { cause: error });
  }
}

export function parseRows<S extends z.ZodType>(
  table: string,
  schema: S,
  rows: readonly unknown[],
): z.output<S>[] {
  return rows.map((row) => parseRow(table, schema, row));
}

/** 組み立てに要る行が無い（表の面のないカードなど）。行どうしの食い違いも壊れた行として扱う。 */
export function required<T>(value: T | undefined, table: string, what: string): T {
  if (value === undefined) throw new CorruptRowError(`${table} に${what}の行が無い`);
  return value;
}
