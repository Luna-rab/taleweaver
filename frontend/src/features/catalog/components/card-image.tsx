import { cn } from "cn";

import { useCard } from "@/features/catalog/use-card";

/**
 * カードの既定のエディションの表の画像。画像をまだ取得していなければ名前を出す。
 * 読み込み中は描画を止めるので、呼ぶ側が Suspense で囲む。
 */
export function CardImage({ cardId, className }: { cardId: string; className?: string }) {
  const card = useCard(cardId);

  const box = cn("flex items-center justify-center p-2 text-center text-sm", className);
  if (card === null) return <div className={box}>カードがない</div>;

  const name = card.front.characteristics.name;
  const image = card.defaultEdition.front.image;

  return image === null ? (
    <div className={box}>{name}</div>
  ) : (
    <img src={image.path} alt={name} draggable={false} className={cn("object-cover", className)} />
  );
}
