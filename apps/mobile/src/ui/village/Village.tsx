import { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { fieldMissionBoard, FIRST_FIELD_EVENT, villageLevel, type Profile } from "@emberbound/game-core";
import { VILLAGE_CHAPTERS } from "@emberbound/game-content";
import type { SlotId } from "@emberbound/shared-types";
import { session } from "../../game/session";
import { registerBackAction } from "../../platform/backNavigation";
import { FieldMissionBoard } from "../components/FieldMissionBoard";
import { SheetBack } from "../components/MenuArt";
import { BeaconDestination } from "../components/BeaconLink";
import { NavIcon } from "../components/icons";
import { ForgeSheet } from "../components/ForgeEntry";
import { useChallengeClock } from "../useChallengeClock";
import { VillageMap, type VillagePlace } from "./VillageMap";
import { VillageTavern } from "./VillageTavern";
import { VillageShops } from "./VillageShops";
import { TrophyHall } from "./TrophyHall";
import { Town, TownEntry } from "./Town";
import "../../styles/village.css";

interface Props {
  profile: Profile;
  active: boolean;
  onBack: () => void;
  onAdventure: () => void;
  onBook: () => void;
  onChallenge: (destination: "hunt" | "king") => void;
  onClan: () => void;
  onCompare: (slot: SlotId, baseId: string, instanceId: number) => void;
}

const destinations = {
  tavern: "Tavern", trophy: "Trophy Hall", guild: "Adventurer’s Guild",
  alchemy: "Alchemist", sanctuary: "Beast Sanctuary", market: "Vigil Market",
  town: "Town",
};
type Room = keyof typeof destinations;

export function Village({ profile, active, onBack, onAdventure, onBook, onClan, onCompare, onChallenge }: Props) {
  const onHunts = () => onChallenge("hunt");
  const beacons = useContext(BeaconDestination)!;
  const [rooms, setRooms] = useState<Room[]>([]);
  const [forge, showForge] = useState(false);
  const screen = useRef<HTMLElement>(null);
  const place = rooms.at(-1);
  const progress = villageLevel(profile);
  const clock = useChallengeClock(profile.clock.lastSettledWallMs, place === "guild" || place === "market");
  const back = () => place ? setRooms(previous => previous.slice(0, -1)) : onBack();
  useEffect(() => registerBackAction(() => {
    if (!active || !place || forge) return false;
    back();
    return true;
  }, 1));
  useLayoutEffect(() => { screen.current?.scrollTo(0, 0); }, [place]);

  function enter(destination: VillagePlace) {
    switch (destination) {
      case "beacons": beacons(); break;
      case "clan": onClan(); break;
      case "smith": showForge(true); break;
      default: setRooms([destination]);
    }
  }

  return <main className={"screen village-screen" + (place ? " village-room" : " village-outside")} ref={screen}>
    <header className="village-title">
      <SheetBack label={place === "market" ? rooms[0] === "alchemy" ? "Back to alchemist" : "Back to sanctuary"
        : place ? "Back to village" : "Back"} onBack={back} />
      <h2>{place ? destinations[place] : "Village"}</h2>
      {!place && <TownEntry profile={profile} onOpen={()=>setRooms(["town"])}/>}
      {!place && <div className="village-progress" role="img" aria-label={progress + " of " + VILLAGE_CHAPTERS.length + " chapters cleared"}>
        {VILLAGE_CHAPTERS.map((part, i) => <i key={part.zoneId} data-cleared={i < progress} />)}
      </div>}
    </header>
    {!place && <VillageMap profile={profile} level={progress} onOpen={enter} />}
    {place === "town" && <Town profile={profile} active={active}/>}
    {place === "tavern" && <VillageTavern profile={profile} onAdventure={onAdventure} onChallenge={onChallenge} />}
    {place === "trophy" && <TrophyHall profile={profile} onBook={onBook} onHunts={onHunts} />}
    {(place === "alchemy" || place === "sanctuary") && <VillageShops profile={profile} shop={place}
      onFieldShop={() => setRooms([place, "market"])} onClan={onClan} />}
    {place === "guild" && <button className="btn block village-hunt" onClick={onHunts}>
      <NavIcon name="challenges" /> Daily Hunts
    </button>}
    {(place === "guild" || place === "market") && (clock >= FIRST_FIELD_EVENT
      ? <FieldMissionBoard key={place} initialTab={place === "market" ? "Market" : "Missions"}
          board={fieldMissionBoard(profile, clock)} atMs={clock} gold={profile.gold}
          busy={!active} submit={command => session.fieldMission(command)} />
      : <p className="small">The Vigil opens {new Date(FIRST_FIELD_EVENT).toLocaleDateString()}.</p>)}
    {forge && <ForgeSheet profile={profile} onClose={() => showForge(false)} onCompare={onCompare} />}
  </main>;
}
