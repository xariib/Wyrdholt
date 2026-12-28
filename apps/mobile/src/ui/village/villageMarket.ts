import {
  clanStock, eventStock, FIELD_PRICES, fieldMissionBoard, FIRST_FIELD_EVENT, huntResetAt, huntWeekAt,
  wardrobe, type FieldCommand, type Profile,
} from "@emberbound/game-core";

export function market(profile: Profile, atMs: number) {
  const now = Math.max(profile.clock.lastSettledWallMs, atMs);
  const board = fieldMissionBoard(profile, Math.max(now, FIRST_FIELD_EVENT));
  const week = huntWeekAt(now);
  const tonic = clanStock(week).find(o => o.id === "tonic")!;
  const open = now >= FIRST_FIELD_EVENT;
  const price = FIELD_PRICES.booster;
  const purchase: FieldCommand | undefined = open && board.state.seals >= price ? {
    type: "buyFieldOffer", offer: "booster", price, event: board.event, purchases: board.state.purchases,
  } : undefined;
  return { board, week, tonic, purchase, open };
}

export const spiritOffers = wardrobe.filter(o => o.style === "familiar");

// The clan shop has four eight-week collections. Use the same date and
// price functions as the shops rather than inferring prices from the theme.
export function spiritSource({ board, week, open }: ReturnType<typeof market>, id: string) {
  const season = board.eventEnd - board.eventStart;
  for (let i = 0; i < 3; i++) {
    const offer = eventStock(board.event + i).find(o => o.id === id);
    if (offer) {
      const current = i === 0 && open;
      const change = current ? board.eventEnd : board.eventStart + i * season;
      return { clan: false, current, change, price: offer.costs[0]! };
    }
  }
  for (let i = 0; i < 4; i++) {
    const start = week - week % 8 + i * 8;
    const offer = clanStock(start).find(o => o.id === id);
    if (offer) {
      const current = i === 0;
      const change = huntResetAt(current ? start + 7 : start - 1);
      return { clan: true, current, change, price: offer.costs[0]! };
    }
  }
  throw new Error("Unlisted lantern spirit " + id);
}
