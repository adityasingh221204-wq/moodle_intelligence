/* Made By Aditya Singh */
package in.edu.sit.intelligence;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import org.json.JSONArray;
import org.json.JSONObject;

/** Re-books the saved weekly class reminders after a restart or an app update. */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null) return;
        String payload = context.getSharedPreferences(AndroidAlertsBridge.PREFS, Context.MODE_PRIVATE)
            .getString(AndroidAlertsBridge.KEY_CLASS_PAYLOAD, "[]");
        try {
            JSONArray items = new JSONArray(payload == null || payload.isEmpty() ? "[]" : payload);
            for (int i = 0; i < items.length(); i++) {
                JSONObject item = items.getJSONObject(i);
                int id = item.optInt("id");
                if (id == 0) continue;
                AlertScheduler.schedule(
                    context,
                    id,
                    item.optString("title", "Class reminder"),
                    item.optString("body", ""),
                    item.optInt("weekday"),
                    item.optInt("hour"),
                    item.optInt("minute")
                );
            }
        } catch (Exception ignored) {
            // A damaged payload must never crash the phone at boot.
        }
    }
}
