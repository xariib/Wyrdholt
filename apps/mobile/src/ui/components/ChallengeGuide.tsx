import { fieldMissionBoard, JOURNAL_GOLD, PATHS, temperedOffer, type PathId, type Profile } from "@emberbound/game-core";
import type { ChallengeSection } from "../screens/Challenges";
import { DetailPage, Sheet } from "./Common";
import { Treasure } from "./FieldMissionBoard";
import "../../styles/challenge-guide.css";

// Keep the goal visible even before the player meets the entry requirements.
const guide = {
  paths: ["Paths & rewards", "Choose a Path for its daily reward. Farm continues during the run. Retry for free and keep anything already earned.",
    "Daily rewards reset at 00:00 UTC. Your first clear at each difficulty pays 5 Waystones and opens the next difficulty if available. Full clears can still drop Wyrdsteel."],
  crucible: ["Weekly contest · Earn Elder Sparks", "Everyone starts with the same weekly gear, enemies and temporary Arms. Choose a class and pick an upgrade every three wins.",
    "Retry freely. Your best run counts. Waves 5, 10, 15, 20 and 25 pay up to 8 Elder Sparks in total each week. Reach wave 30 for a ranking pin."],
  boss: ["Climb tiers · Raise both classes’ Attack", "Defeat the Ashen King to unlock the next tier. Auto-push starts the next fight after a win while the game stays open.",
    "Tier 1 unlocks the Ashen Crown. Its milestones permanently raise Attack for both classes. Tap the Crown to see each bonus."],
  hunts: ["Daily gear · Unlock a class skill point", "Choose a regional boss to hunt for the gear shown. The first Hunt win for each class grants a utility skill point.",
    "Each boss pays once per UTC day. Win for gear, Gold, XP and Mastery. Switch classes before starting to change the gear reward."],
  rifts: ["Daily boss · Upgrade Rift Arts", "Beat the rotating boss once per UTC day for 3 Rift Shards, gear, XP and Mastery. The boss scales with your level.",
    "Both classes share Shards. Learn or upgrade a Rift Art here. Each class can use one Art at a time and switch learned Arts for free."],
  trials: ["Promote a class · Permanent Attack", "Meet the region, level and Mastery requirements. Switch to the class you want to promote before entering.",
    "Defeat its trial boss once for a permanent Attack bonus for that class. Your other class has its own trial."],
  seasons: ["Event missions · Earn Vigil Seals", "Complete mission tiers during the 14-day event. Earned Seals advance the reward trail even if you spend them in the Market.",
    "Unspent Seals carry over. The separate seasonal boss ladder awards permanent titles. Its relic boosts Attack only in that ladder."],
} satisfies Record<ChallengeSection, [string, string, string]>;

const tactics: Record<PathId, string> = {
  path: "Choose camps to heal or risk an elite to reveal a hidden ford. Defeat the guardian for 5–10 daily Waystones.",
  stand: "HP carries over. Reach wave 5 for daily Mastery. Retry from checkpoints to push for Thornbound gear at wave 50.",
  forge: "The Anvil gives weapons, the Furnace armor and the Foundry rings. All three share one daily gear reward and 1 Wyrdsteel.",
  vault: "Start at 5 daily Waystones. Each curse adds 1 up to 10 and raises the Wyrdsteel chance by one percentage point. Clear every chamber to collect.",
};

export function ChallengeGuide({section, path}: {section: ChallengeSection; path?: PathId | undefined}) {
  const [goal, play, reward] = guide[section];
  return <DetailPage className="btn challenge-help" title={path ? PATHS[path].name : "Challenge guide"}
    trigger={<><span aria-hidden="true">?</span>{path ? "Rules & rewards" : goal}</>}>
    <div className="challenge-notes">
      <strong>How to play</strong><p>{path ? tactics[path] : play}</p>
      <strong>Rewards</strong><p>{reward}</p>
      {section === "paths" && <>
        <strong>Journal & workshops</strong>
        <p>Claim {JOURNAL_GOLD} Gold per Journal goal. Spend Waystones at the Shrine for permanent bonuses or Wyrdsteel at the Ancient Forge for gear. Buy a Map to find runes on a Path.</p>
      </>}
    </div>
  </DetailPage>;
}

export function Wallet({profile, onClose}: {profile: Profile; onClose: () => void}) {
  const sparks = temperedOffer(profile).elderSparks ?? 0;
  const credit = sparks - (profile.elderSparks ?? 0);
  const untilSteel = 20 - (profile.paths?.misses ?? 0);
  const entries = [
    ["gold", "Gold", profile.gold, "Forge, research, shops & buildings", "Win Adventure stages, finish orders or salvage gear."],
    ["scrap", "Forge Scrap", profile.forgeScrap, "Craft gear in Forge → Recipes", "Salvage spare gear or open the Daily Chest."],
    ["rift", "Rift Shards", profile.rift?.shards, "Learn & upgrade Rift Arts", "Defeat the daily Rift boss for 3 Shards. Both classes share this balance."],
    ["seal", "Vigil Seals", fieldMissionBoard(profile, Date.now()).state.seals, "Shop in Seasons → Market", "Claim mission tiers in Seasons. Unspent Seals carry over. The reward trail tracks total earnings this event."],
    ["stones", "Waystones", profile.paths?.waystones, "Shrine, Library slots, maps & relics", "Clear the Wandering Path or Cursed Vault for 5–10 each per day. New difficulty clears also pay 5."],
    ["steel", "Wyrdsteel", profile.paths?.wyrdsteel, "Craft & awaken Ancient Forge gear", "Win the Forgotten Forge daily for 1. All full Path clears also roll for a drop. Guaranteed within " + untilSteel + (untilSteel === 1 ? " more clear." : " more clears.")],
    ["dust", "Aether Dust", profile.aetherDust, "Speed up active Library research", "Open the Daily Chest for a chance. With a Library slot, earn Dust from daily Paths, Hunts, Rifts, unique encounters and weekly chests."],
    ["sparks", "Elder Sparks", sparks, "Unlock, upgrade & ascend Elder Arms", "Reach event and weekly Crucible milestones or find 2 in a Daily Chest (10% chance). Day 7 of The First 14 Days awards 10 once." +
      (credit ? " Includes " + credit.toLocaleString("en-US") + " from the Elder Arms price adjustment." : "")],
  ] as const;
  return <Sheet label="Wallet" className="challenge-wallet" onClose={onClose}>
    <div className="row spread"><h2>Wallet</h2><button className="btn small" onClick={onClose}>Back</button></div>
    <p className="small">Tap a currency to see how to earn it.</p>
    <div className="currency-list">
      {entries.map(([key, name, amount, use, source]) => <details key={key} onToggle={event => {
        if (event.currentTarget.open) event.currentTarget.scrollIntoView({block:"nearest"});
      }}>
        <summary>
          {key === "rift" || key === "seal" ? <Treasure token={key} size={20}/> : <i data-currency={key} aria-hidden="true"/>}
          <strong>{name}</strong><b>{(amount ?? 0).toLocaleString("en-US")}</b>
          <small>{use}</small>
        </summary>
        <p>{source}</p>
      </details>)}
    </div>
  </Sheet>;
}
