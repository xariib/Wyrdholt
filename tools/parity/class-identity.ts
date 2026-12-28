import {
  CLASS_IDENTITY_RULES_VERSION, applyCommand, canonicalJson, createProfile, createInstance,
  executeRecord, fightHash, prepareSparringFight, replayFight, sha256Hex, type ContentIndex,
} from "@emberbound/game-core";

/** Live and silent outcomes on each path, including the revised Hunt skills. */
export function classIdentityDigest(content: ContentIndex): string {
  const cases: string[] = [];
  const releases = new Set<string>();
  const phases = new Set<string>();
  for (const [cls,tree] of content.talentTrees) for (const path of tree.branches) {
    const p = createProfile(content,{name:"Parity",activeClassId:cls, alternateClassId:cls === "mage" ? "monk" : "mage",
      masterSeed:4001,nowWallMs:0});
    for (const id of ["greenfields","darkwood","ashen_mountains","wisp_fen","cinder_spire"]) {
      Object.assign(p.adventure.zones[id]!, {unlocked:true,cleared:true,completions:1,bestStage:20,milestone:15});
    }
    p.character.level = 40;
    p.character.xp = content.levelTotals[39]!;
    p.character.masteryXp[cls] = content.masteryTotals(content.classDef(cls).masteryTrackId)[19]!;
    p.character.huntTalentClasses = [cls];
    const hunt = path.hunt![["Mirrorcraft","Forked Bow"].includes(path.name) ? 1 : 0]!;
    const talentIds = [...path.nodes,hunt].map(n => n.id);
    const trained = applyCommand(p,content,{type:"setTalents", classId:cls, talentIds}, {contentTimeMs:0});
    if (!trained.ok) throw Error(trained.error);
    for (const slot of ["weapon","head","chest","gloves","boots","ring"]) {
      const item = content.snapshot.items.find(i => i.slot === slot && i.classId === cls && i.rarity === "legendary" &&
        !i.huntId && !i.signature && !i.dungeonId && !i.promotionBase && !i.gearSetId && !i.uniqueEncounterId)!;
      p.equipment[item.slot] = createInstance(p,item.id,{isNew:false}).id;
    }
    for (const target of [{zoneId:"darkwood",stageIndex:19},{zoneId:"ashen_mountains",stageIndex:19},
      {zoneId:"cinder_spire",stageIndex:19},{bossId:"ashen_king",tier:1}]) {
      const {record,events,summary} = prepareSparringFight(p,content,target);
      const replay = replayFight(content,record);
      const silent = executeRecord(content,record,{recordEvents:false});
      if (record.rulesVersion !== CLASS_IDENTITY_RULES_VERSION ||
        replay.hash !== fightHash(record,events!,summary) ||
        canonicalJson(silent.summary) !== canonicalJson({...summary,eventCount:0})) throw Error("Identity replay " + path.name);
      for (const event of events!) {
        if (event.type === "status_end" && event.reason === "release") releases.add(String(event.status));
        if (event.type === "status") phases.add(String(event.status));
      }
      cases.push(replay.hash);
    }
  }
  if (releases.size !== 16 || !["matron_hatch","matron_weave","drake_eruption","king_haste","king_exposed"]
    .every(id => phases.has(id))) throw Error("Incomplete combat coverage " + releases.size + " / " + [...phases].join(","));
  return sha256Hex(canonicalJson(cases));
}
