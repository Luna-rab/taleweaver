/** カードの面。片面のカードは表（front）だけを持つ。 */
export const CARD_SIDES = ["front", "back"] as const;
export type CardSide = (typeof CARD_SIDES)[number];

/** 裏返した面。 */
export const otherSide = (side: CardSide): CardSide => (side === "front" ? "back" : "front");
