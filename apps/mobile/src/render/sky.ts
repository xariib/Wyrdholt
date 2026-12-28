/** Presentation only. Local time never enters the event queue or alters drops. */
export function lightAndWeather(zone: string, local: Date) {
  const hour = local.getHours(), month = local.getMonth();
  const slot = Math.floor(local.getTime() / 900000);
  const wintry = month < 2 || month === 11;
  const night = hour < 6 || hour >= 19;
  const dusk = hour === 6 || hour === 18;
  const cover = zone === "wisp_fen" ? "fog"
    : zone === "darkwood" ? (slot % 3 === 0 ? "fog" : "rain")
    : zone === "greenfields" && slot % 3 === 1 ? (wintry ? "snow" : "rain")
    : zone === "frostveil_peaks" ? "snow" : "clear";
  return { hour, slot, night, dusk, cover } as const;
}
