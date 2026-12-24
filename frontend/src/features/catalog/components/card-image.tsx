import { cn } from "cn";
import { Suspense } from "react";
import { useTranslation } from "react-i18next";

import { Skeleton } from "@/components/ui/skeleton";
import type { CardId } from "@/domain/value-objects/card-id";
import type { CardSide } from "@/domain/value-objects/card-side";
import { useCard } from "@/features/catalog/use-card";

type Props = { cardId: CardId; side?: CardSide; className?: string };

/**
 * カードの既定のエディションの画像。読み込み中は Skeleton を、画像をまだ取得していなければ名前を出す。
 * side が back でも、片面のカードは表を出す。
 */
export function CardImage(props: Props) {
  return (
    <Suspense fallback={<Skeleton className={props.className} />}>
      <LoadedCardImage {...props} />
    </Suspense>
  );
}

function LoadedCardImage({ cardId, side = "front", className }: Props) {
  const { t } = useTranslation();
  const card = useCard(cardId);

  const box = cn("flex items-center justify-center p-2 text-center text-sm", className);
  if (card === null) return <div className={box}>{t("cardSearch.missingCard")}</div>;

  const name = (card[side] ?? card.front).characteristics.name;
  const image = (card.defaultEdition[side] ?? card.defaultEdition.front).image;

  return image === null ? (
    <div className={box}>{name}</div>
  ) : (
    <img src={image.path} alt={name} draggable={false} className={cn("object-cover", className)} />
  );
}
