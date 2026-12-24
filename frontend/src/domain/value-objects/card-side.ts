/** カードの面。片面のカードは表（front）だけを持つ。 */
export const CARD_SIDES = ["front", "back"] as const;
export type CardSide = (typeof CARD_SIDES)[number];
