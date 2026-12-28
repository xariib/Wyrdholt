import assert from "node:assert/strict";

// Assume the required copies and Gold. Every ingredient is an ordinary
// Legendary roll checked in the baseline tests. No forced Forge outcome.
export function promotions(core, catalog) {
  const forgeConfig = catalog.snapshot.forgeConfig;
  const recipe = forgeConfig.recipes.legendary;
  assert.equal(recipe.count, 4);
  assert.equal(recipe.gold, 50000);
  function full(profile, piece) {
    const instanceIds = Array.from({ length: recipe.count }, () => core.createInstance(profile, piece.id, { isNew: false }).id);
    profile.gold += recipe.gold;
    const result = core.applyCommand(profile, catalog, { type: "forge", input: {
      instanceIds, configVersion: forgeConfig.version, rarity: piece.rarity, slot: piece.slot,
      transactionId: profile.forge?.nextTransactionId ?? 1,
    } }, { forgeConfig, contentTimeMs: profile.createdAtWallMs });
    assert(result.ok, result.error);
    assert.equal(result.forge.outputBaseId, piece.id + "_mythic");
    return core.findInstance(profile, result.forge.outputInstanceId);
  }
  function weapon(profile, piece) {
    return piece.slot === "weapon" ? full(profile, piece) : core.createInstance(profile, piece.id, { isNew: false });
  }
  return { weapon, full };
}
