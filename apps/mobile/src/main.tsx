import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { AppUpdateGate } from "./ui/screens/AppUpdates";
import { session } from "./game/session";
import { prewarmOfflineWorker } from "./game/offlineRunner";
import { DEV_TOOLS } from "./platform/device";
import { dispatchBack, watchNativeBack } from "./platform/backNavigation";
import { watchLifecycle } from "./platform/lifecycle";
import { authorityRequest, type OnlineAccount } from "./platform/onlineAccount";
import { localAndroid } from "./platform/onlineMode";
import { clearRetiredEncounterAlerts } from "./platform/retiredEncounterAlerts";
import { perfMonitor } from "./platform/perfMonitor";
import "./styles/app.css";
import "./styles/wyrdholt-tokens.css";
import "./styles/immersive.css";
import "./styles/field-guide.css";
import "./styles/return.css";
import "./styles/beacons.css";
import "./styles/pixel-finish.css";
import "./styles/slate-panels.css";

// P2 investigation: all static imports are loaded, parsed and evaluated at this point.
perfMonitor.mark("js");

// Enforce the game viewport even when a host page supplies its own <head> (private preview host).
const VIEWPORT = "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover";
let viewportMeta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
if (!viewportMeta) {
  viewportMeta = document.createElement("meta");
  viewportMeta.name = "viewport";
  document.head.appendChild(viewportMeta);
}
viewportMeta.content = VIEWPORT;

// iOS only applies :active styles when a touch listener exists.
document.addEventListener("touchstart", () => undefined, { passive: true });
// Block pinch-zoom gestures that ignore the viewport meta tag (iOS Safari).
document.addEventListener("gesturestart", (e) => e.preventDefault());

perfMonitor.start();
prewarmOfflineWorker();

watchNativeBack();
// Keep presence independent of cloud replay, party eligibility and raid readiness.
let foreground = !document.hidden;
let reporting: OnlineAccount | undefined;
let pulseTimer: number | undefined;
function pulse() {
  if (reporting && foreground && !document.hidden && navigator.onLine) {
    void authorityRequest(reporting, "presence", {}).catch(() => undefined);
  }
}
function updatePresence() {
  if (localAndroid) return;
  const { linked, account } = session.cloud.snapshot();
  const next = foreground && linked ? account : undefined;
  if (next === reporting) return;
  reporting = next;
  window.clearInterval(pulseTimer);
  if (next) {
    pulse();
    pulseTimer = window.setInterval(pulse, 40_000);
  }
}
if (!localAndroid) session.cloud.subscribe(updatePresence);
watchLifecycle({
  onBackground: () => { foreground = false; updatePresence(); session.handleBackground(); },
  onForeground: () => { foreground = true; updatePresence(); void session.handleForeground(); },
});
if (!localAndroid) window.addEventListener("online", () => {
  pulse();
  if (session.cloud.snapshot().linked) void session.cloud.sync().catch(() => undefined);
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppUpdateGate startGame={() => void session.init()}>
      <App />
    </AppUpdateGate>
  </StrictMode>,
);

void clearRetiredEncounterAlerts();

if (DEV_TOOLS) {
  // Test hook for automated smoke tests (spike builds only).
  (window as unknown as { __ember: unknown }).__ember = {
    exportSave: () => session.exportSave(),
    simulatedMs: () => session.profile?.clock.simulatedMs ?? 0,
    perf: () => perfMonitor.snapshot(),
    back: dispatchBack,
  };
}
