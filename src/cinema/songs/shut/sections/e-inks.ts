import { SD } from '../palette.ts';
import { INK, INK_HEX } from '../../../heroes/sd-cards.ts';

/**
 * E's card colours (builder E): the stunt's ink set by name, for the cards in the seats (B's INK indices) and the
 * cards the marchers hold on the field (D's SdCrowd takes colours). Meanings: palette.ts (red = stop and the chant,
 * chip = AI chips only, gold/green/orange/violet/white = the nations, black = DIES, sea/land = the world).
 */
export type CardKey = keyof typeof INK;

/** sRGB hex for a key (B's INK_HEX, so a marcher's card and a seat's card are the same stock) */
export const CARD_HEX: Record<CardKey, string> = Object.fromEntries(
  (Object.keys(INK) as CardKey[]).map((k) => [k, INK_HEX[INK[k]]]),
) as Record<CardKey, string>;

/** SD colour names (A's seals name their colours this way) → ink */
export const SD_INK: Partial<Record<keyof typeof SD, number>> = {
  cardGold: INK.gold,
  cardGreen: INK.green,
  cardOrange: INK.orange,
  cardViolet: INK.violet,
  cardWhite: INK.white,
  cardRed: INK.red,
  cardBlack: INK.black,
  cardChip: INK.chip,
  cardSea: INK.sea,
  cardLand: INK.land,
};
