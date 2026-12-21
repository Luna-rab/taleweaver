import { cn } from "cn";
import { Suspense } from "react";
import { useTranslation } from "react-i18next";

import { Skeleton } from "@/components/ui/skeleton";
import type { CardId } from "@/domain/value-objects/card-id";
import { useCard } from "@/features/catalog/use-card";

type Props = { cardId: CardId; className?: string };

/** カードの既定のエディションの表の画像。読み込み中は Skeleton を、画像をまだ取得していなければ名前を出す。 */
export function CardImage({ cardId, className }: Props) {
  return (
    <Suspense fallback={<Skeleton className={className} />}>
      <LoadedCardImage cardId={cardId} className={className} />
    </Suspense>
  );
}

function LoadedCardImage({ cardId, className }: Props) {
  const { t } = useTranslation();
  const card = useCard(cardId);

  const box = cn("flex items-center justify-center p-2 text-center text-sm", className);
  if (card === null) return <div className={box}>{t("cardSearch.missingCard")}</div>;

  const name = card.front.characteristics.name;
  const image = card.defaultEdition.front.image;

  return image === null ? (
    <div className={box}>{name}</div>
  ) : (
    <img src={image.path} alt={name} draggable={false} className={cn("object-cover", className)} />
  );
}
