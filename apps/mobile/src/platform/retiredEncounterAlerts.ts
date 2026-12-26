import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";

/** Clear encounter alerts left in the system queue by Android 0.14.0. */
export async function clearRetiredEncounterAlerts(): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      // The app only used this plugin for the retired encounter alerts.
      const { notifications } = await LocalNotifications.getPending();
      if (notifications.length) await LocalNotifications.cancel({ notifications });
      await LocalNotifications.removeAllDeliveredNotifications();
    } else if ("serviceWorker" in navigator) {
      const registration = await navigator.serviceWorker.getRegistration(document.baseURI);
      if (registration?.active?.scriptURL.endsWith("/encounter-notification-worker.js")) {
        for (const notification of await registration.getNotifications({ tag: "wyrdholt-unique" })) notification.close();
        await registration.unregister();
      }
    }
    localStorage.removeItem("wyrdholt.encounter-alert.v1");
  } catch {
    // Retry on a subsequent launch if the bridge or storage was unavailable.
  }
}
