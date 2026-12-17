/* Made By Aditya Singh */
package in.edu.sit.intelligence;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.webkit.JavascriptInterface;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.HashSet;
import java.util.Set;

/**
 * The alert bridge the web page calls as window.AndroidAlerts.
 *
 * It is added directly to the WebView with addJavascriptInterface, so it is
 * present even when the Capacitor bridge is missing (an old service worker
 * serving the page). That makes the permission dialog, the notification
 * settings page, exact alarm access and the weekly class reminders work on a
 * real phone without depending on Capacitor plugin injection.
 */
public class AndroidAlertsBridge {
    static final String PREFS = "sit_alerts";
    static final String KEY_ASKED = "asked";
    static final String KEY_CLASS_IDS = "class_reminder_ids";
    static final String KEY_CLASS_PAYLOAD = "class_reminder_payload";
    static final int REQ_NOTIFICATIONS = 7301;

    private static volatile boolean requestPending = false;
    private final MainActivity activity;

    AndroidAlertsBridge(MainActivity activity) {
        this.activity = activity;
    }

    @JavascriptInterface
    public boolean isAvailable() {
        return true;
    }

    @JavascriptInterface
    public boolean isRequestPending() {
        return requestPending;
    }

    /** "granted", "prompt" (can still ask) or "denied" (must use settings). */
    @JavascriptInterface
    public String getPermission() {
        return permissionState(activity);
    }

    static String permissionState(Context context) {
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        boolean enabled = manager != null && manager.areNotificationsEnabled();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            boolean granted = ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) ==
                PackageManager.PERMISSION_GRANTED;
            if (granted) return enabled ? "granted" : "denied";
            if (context instanceof Activity) {
                boolean asked = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_ASKED, false);
                if (!asked || ActivityCompat.shouldShowRequestPermissionRationale((Activity) context, Manifest.permission.POST_NOTIFICATIONS)) {
                    return "prompt";
                }
            }
            return "denied";
        }
        return enabled ? "granted" : "denied";
    }

    @JavascriptInterface
    public String requestPermission() {
        String state = permissionState(activity);
        if (!"prompt".equals(state) || Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return state;
        activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean(KEY_ASKED, true).apply();
        requestPending = true;
        activity.runOnUiThread(() -> {
            try {
                ActivityCompat.requestPermissions(
                    activity,
                    new String[] { Manifest.permission.POST_NOTIFICATIONS },
                    REQ_NOTIFICATIONS
                );
            } catch (Exception error) {
                requestPending = false;
            }
        });
        return "requested";
    }

    static void onPermissionResult() {
        requestPending = false;
    }

    @JavascriptInterface
    public String getExactAlarm() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            AlarmManager manager = (AlarmManager) activity.getSystemService(Context.ALARM_SERVICE);
            return manager != null && manager.canScheduleExactAlarms() ? "granted" : "denied";
        }
        return "granted";
    }

    @JavascriptInterface
    public void openSettings() {
        openNotificationSettings(activity);
    }

    static void openNotificationSettings(Context context) {
        if (!(context instanceof Activity)) return;
        Activity activity = (Activity) context;
        activity.runOnUiThread(() -> {
            try {
                Intent intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                intent.putExtra(Settings.EXTRA_APP_PACKAGE, activity.getPackageName());
                activity.startActivity(intent);
            } catch (Exception first) {
                try {
                    Intent fallback = new Intent(
                        Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.parse("package:" + activity.getPackageName())
                    );
                    activity.startActivity(fallback);
                } catch (Exception ignored) {
                    // Nothing else to try.
                }
            }
        });
    }

    @JavascriptInterface
    public void openExactAlarmSettings() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return;
        activity.runOnUiThread(() -> {
            try {
                Intent intent = new Intent(
                    Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                    Uri.parse("package:" + activity.getPackageName())
                );
                activity.startActivity(intent);
            } catch (Exception error) {
                openNotificationSettings(activity);
            }
        });
    }

    /**
     * Replace all weekly class reminders with the JSON list:
     * [{id,title,body,weekday,hour,minute}]. Returns how many are booked.
     */
    @JavascriptInterface
    public int scheduleClassReminders(String json) {
        try {
            AlertNotifier.ensureChannels(activity);
            String payload = json == null || json.isEmpty() ? "[]" : json;
            JSONArray items = new JSONArray(payload);
            Set<String> previous = activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .getStringSet(KEY_CLASS_IDS, new HashSet<>());
            if (previous != null) {
                for (String value : new HashSet<>(previous)) {
                    try {
                        AlertScheduler.cancel(activity, Integer.parseInt(value));
                    } catch (NumberFormatException ignored) {
                        // Skip a damaged id.
                    }
                }
            }
            Set<String> nextIds = new HashSet<>();
            int scheduled = 0;
            for (int i = 0; i < items.length(); i++) {
                JSONObject item = items.getJSONObject(i);
                int id = item.optInt("id");
                if (id == 0) continue;
                AlertScheduler.schedule(
                    activity,
                    id,
                    item.optString("title", "Class reminder"),
                    item.optString("body", ""),
                    item.optInt("weekday"),
                    item.optInt("hour"),
                    item.optInt("minute")
                );
                nextIds.add(String.valueOf(id));
                scheduled++;
            }
            activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .edit()
                .putStringSet(KEY_CLASS_IDS, nextIds)
                .putString(KEY_CLASS_PAYLOAD, payload)
                .apply();
            return scheduled;
        } catch (Exception error) {
            return 0;
        }
    }

    /** Post one alert now. JSON: {id,title,body}. */
    @JavascriptInterface
    public boolean showAlert(String json) {
        try {
            AlertNotifier.ensureChannels(activity);
            JSONObject item = new JSONObject(json);
            int id = item.optInt("id", (int) (System.currentTimeMillis() % 2_000_000_000L));
            AlertNotifier.notifyNow(
                activity,
                id,
                item.optString("title", "SIT Zine"),
                item.optString("body", ""),
                AlertNotifier.CHANNEL_ALERTS
            );
            return true;
        } catch (Exception error) {
            return false;
        }
    }
}
