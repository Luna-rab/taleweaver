import { guestSchema } from "@/features/canvas/adapters/presence";
import { type Guest, PRESENCE_COLORS } from "@/features/canvas/domain/presence";
import { parseJson } from "@/lib/parse-json";

const KEY = "taleweaver.guest";

/**
 * このブラウザの名前と色。初めて開いたときに振って localStorage に覚え、次からも同じものを使う。
 * 覚えている値が壊れていたら（手で書き換えられたなど）、振り直す。認証が入ったら、その人の名前に差し替える。
 * nameOf は、振った番号から名前を作る。振ったときの画面の言語で付け、言語を替えても変えない。
 */
export function loadGuest(nameOf: (number: number) => string): Guest {
  const saved = guestSchema.safeParse(parseJson(localStorage.getItem(KEY) ?? ""));
  if (saved.success) return saved.data;
  const guest: Guest = {
    name: nameOf(Math.floor(1000 + Math.random() * 9000)),
    color: PRESENCE_COLORS[Math.floor(Math.random() * PRESENCE_COLORS.length)],
  };
  localStorage.setItem(KEY, JSON.stringify(guest));
  return guest;
}
