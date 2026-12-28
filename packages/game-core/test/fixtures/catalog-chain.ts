import type { ContentIndex } from "@emberbound/game-core";

/** Use the same catalog chain as the shipped client and live authority. */
export function catalogChain(content: ContentIndex) {
  const elder = content.forFightVersion("emberbound-content/0.27.0-elder-root");
  const prior = elder.forFightVersion("emberbound-content/0.26.0-specializations");
  const next = content.forFightVersion("emberbound-content/0.28.0-class-identity");
  return { prior, elder, next };
}
