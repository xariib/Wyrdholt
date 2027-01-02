import { actorPack as originalActors } from "./darkwood";
import { refinedEnemyActors } from "./refinedEnemies";
import { buriedActors } from "./buriedForge";
import type { ArtId } from "./types";

/** Animation timing is presentation only; the prepared log still owns combat. */
export const actorPack = { ...originalActors, ...refinedEnemyActors, ...buriedActors };
export const productionActorId = (name: string): ArtId => `${refinedEnemyActors[name] || buriedActors[name] ? "enemies" : "characters"}/${name}`;
