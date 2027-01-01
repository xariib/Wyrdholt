// A device preference. The combat log and cloud profile never contain rendering options.
const storageKey = "ember.reduce-combat-motion";
let reduced = false;
try { reduced = localStorage.getItem(storageKey) === "1"; } catch { /* session only */ }
const system = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : undefined;
const listeners = new Set<() => void>();
export function quietCombat() { return reduced || !!system?.matches; }
export function systemReducesMotion() { return !!system?.matches; }
export function watchMotion(listener: () => void) {
  listeners.add(listener);
  system?.addEventListener("change", listener);
  return () => {
    listeners.delete(listener);
    system?.removeEventListener("change", listener);
  };
}
export function setQuietCombat(value: boolean) {
  reduced = value;
  try { localStorage.setItem(storageKey, value ? "1" : "0"); } catch { /* session only */ }
  for (const listener of listeners) listener();
}
