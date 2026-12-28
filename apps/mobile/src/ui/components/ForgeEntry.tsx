import { useEffect, useState, type ComponentProps } from "react";
import { Sheet } from "./Common";

type ForgeModule = typeof import("../screens/Forge");
let loaded: ForgeModule | undefined;

/** The APK bundles this module locally. A disconnected web preview can still close the sheet. */
export function ForgeSheet(props: ComponentProps<ForgeModule["ForgeSheet"]>) {
  const [module, setModule] = useState(loaded);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (module) return;
    let active = true;
    void import("../screens/Forge").then(result => {
      loaded = result;
      if (active) setModule(result);
    }, () => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [module]);
  if (module) return <module.ForgeSheet {...props} />;
  return <Sheet label="Loading Forge" onClose={props.onClose}>
    <p role="status">{failed ? "Forge could not load. Reopen the game when connected." : "Opening Forge…"}</p>
    <button className="btn" onClick={props.onClose}>Close</button>
  </Sheet>;
}
