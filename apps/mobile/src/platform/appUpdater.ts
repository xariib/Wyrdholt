import { Capacitor, registerPlugin } from "@capacitor/core";

export interface UpdateState {
  currentVersion: string;
  supported: boolean;
  published: boolean;
  available: boolean;
  version?: string;
  bytes?: number;
}

export const AppUpdater = registerPlugin<{
  getState(): Promise<UpdateState>;
  check(): Promise<UpdateState>;
  openDownload(): Promise<void>;
}>("AppUpdater");

export function hasAppUpdater(): boolean {
  return Capacitor.getPlatform() === "android" && Capacitor.isPluginAvailable("AppUpdater");
}
