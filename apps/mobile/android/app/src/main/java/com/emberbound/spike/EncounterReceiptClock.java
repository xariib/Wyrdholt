package com.emberbound.spike;

import android.app.NotificationManager;
import android.service.notification.StatusBarNotification;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Android can defer an alarm in Doze. Return the actual system post time. */
@CapacitorPlugin(name = "EncounterReceiptClock")
public class EncounterReceiptClock extends Plugin {
    @PluginMethod
    public void postedAt(PluginCall call) {
        Integer id = call.getInt("id");
        JSObject result = new JSObject();
        NotificationManager manager = getContext().getSystemService(NotificationManager.class);
        if (id != null && manager != null) {
            for (StatusBarNotification notification : manager.getActiveNotifications()) {
                if (notification.getId() == id) {
                    result.put("atWallMs", notification.getPostTime());
                    break;
                }
            }
        }
        call.resolve(result);
    }
}
