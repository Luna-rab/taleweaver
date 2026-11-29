import { RuleViolation } from "../value-objects/utils/rule-violation.js";

type Accepted<E> = { readonly kind: "accepted"; readonly events: readonly E[] };

type Rejected = { readonly kind: "rejected"; readonly reason: string };

/**
 * 集約のインスタンスの execute がコマンドを処理した結果。
 *
 * - accepted: コマンドを受け付けた。events は状態を変えたイベントだけで、空なら状態は変わっていない。
 *   application は events が空でなければ集約の state を repository.save に渡す。
 * - rejected: 業務の規則に合わないので断った。状態は前のまま。reason は破った規則を表す。
 */
export type Decision<E> = Accepted<E> | Rejected;

/**
 * 集約の static な execute の結果。accepted は、照合で見つけたか新しく作ったエンティティに
 * 結び付いた集約を持つ。変更なし（events が空）でも持つ。rejected はどのエンティティにも結び付けない。
 */
export type BoundDecision<A, E> = (Accepted<E> & { readonly aggregate: A }) | Rejected;

export function accepted<E>(events: readonly E[]): Decision<E> {
  return { kind: "accepted", events };
}

/**
 * run の結果に kind: "accepted" を付けて返し、RuleViolation を投げたら rejected に変える。
 * それ以外の例外は業務の結果ではないので、そのまま投げる。
 */
export async function decide<T extends { readonly events: readonly unknown[] }>(
  run: () => T | Promise<T>,
): Promise<({ readonly kind: "accepted" } & T) | Rejected> {
  try {
    return { kind: "accepted", ...(await run()) };
  } catch (error) {
    if (!(error instanceof RuleViolation)) throw error;
    return { kind: "rejected", reason: error.message };
  }
}
