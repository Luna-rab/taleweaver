import type { CardPrint } from "@/domain/value-objects/card-print";
import type { CardSide } from "@/domain/value-objects/card-side";

/** 詳細を見るカードと、見せている面。 */
export type ViewedCard = CardPrint & { readonly side: CardSide };
