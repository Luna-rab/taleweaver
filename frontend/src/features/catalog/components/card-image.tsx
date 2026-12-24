import { cn } from "cn";
import { Suspense } from "react";
import { useTranslation } from "react-i18next";

import { Skeleton } from "@/components/ui/skeleton";
import type { CardPrint } from "@/domain/value-objects/card-print";
import type { CardSide } from "@/domain/value-objects/card-side";
import { faceOf } from "@/features/catalog/appearance/card-face";
import { useCard } from "@/features/catalog/use-card";

type Props = CardPrint & { side?: CardSide; className?: string };

/**
 * カードの、editionId のエディションの画像。読み込み中は Skeleton を、出せる画像がなければ名前を出す。
 * side が back でも、片面のカードは表を出す。
 */
export function CardImage(props: Props) {
  return (
    <Suspense fallback={<Skeleton className={props.className} />}>
      <LoadedCardImage {...props} />
    </Suspense>
  );
}

function LoadedCardImage({ cardId, editionId, side = "front", className }: Props) {
  const { t } = useTranslation();
  const card = useCard(cardId);

  const box = cn("flex items-center justify-center p-2 text-center text-sm", className);
  if (card === null) return <div className={box}>{t("cardSearch.missingCard")}</div>;

  const name = faceOf(card, side).characteristics.name;
  // カードを読んだ後の同期で増えたエディションを、ほかの人が置くと、読んである editions には見つからない
  const edition = card.editions.find((e) => e.id === editionId);
  const image = (edition?.[side] ?? edition?.front)?.image;

  return image ? (
    <img src={image.path} alt={name} draggable={false} className={cn("object-cover", className)} />
  ) : (
    <div className={box}>{name}</div>
  );
}
