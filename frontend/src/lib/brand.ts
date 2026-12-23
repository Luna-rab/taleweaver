import type { Brand } from "@taleweaver/backend/api";

/**
 * Branded Type。backend の Brand をそのまま使う。frontend で別に宣言すると、同じ名前の value object でも
 * API の応答に入っているもの（例: ボードの id）と別の型になり、応答の値をそのまま渡せなくなる。
 */
export type { Brand };

/** Branded Type からベース型を取り出す。 */
type BaseOf<B> = B extends Brand<infer Base, string> ? Base : never;

/**
 * ブランドを外した型を返す。オブジェクトの項目と配列の要素のブランドも、入れ子の奥まで外す。
 * API の応答のように JSON で表せる値に使う。関数や Date を渡すと、メソッドが型から崩れる。
 */
export type Unbranded<T> =
  T extends Brand<infer Base, string>
    ? Unbranded<Base>
    : T extends object
      ? { [K in keyof T]: Unbranded<T[K]> }
      : T;

/**
 * Branded Type のファクトリ関数を作る。backend の createBrand と同じ使い方をする。
 *
 * @param validate - 値を確かめる関数。不正な値なら例外を投げること
 */
export function createBrand<B extends Brand<unknown, string>>(
  validate?: (value: BaseOf<B>) => void,
): (value: BaseOf<B>) => B {
  return (value: BaseOf<B>): B => {
    validate?.(value);
    return value as B;
  };
}
