import type { Brand } from "@taleweaver/backend/api";

/**
 * Branded Type。backend の Brand をそのまま使う。frontend で別に宣言すると、同じ名前の value object でも
 * API の応答に入っているもの（例: ボードの id）と別の型になり、応答の値をそのまま渡せなくなる。
 */
export type { Brand };

/** Branded Type からベース型を取り出す。 */
type BaseOf<B> = B extends Brand<infer Base, string> ? Base : never;

/** Branded Type ならベース型を、そうでなければその型を返す。 */
export type Unbranded<T> = T extends Brand<infer Base, string> ? Base : T;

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
