/* Made By Aditya Singh */
package in.edu.sit.intelligence;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

/**
 * Builds the notification channels and posts the class reminders and in-app
 * alerts. Kept free of Capacitor, so it works even when the web page has no
 * Capacitor bridge (for example while an old service worker is being removed).
 */
final class AlertNotifier {
    static final String CHANNEL_CLASS = "sit_class_reminders";
    static final String CHANNEL_ALERTS = "sit_alerts";

    private AlertNotifier() {}

    static void ensureChannels(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        NotificationChannel classes = new NotificationChannel(
            CHANNEL_CLASS,
            "Class reminders",
            NotificationManager.IMPORTANCE_HIGH
        );
        classes.setDescription("15 minutes before each class in your batch");
        manager.createNotificationChannel(classes);
        NotificationChannel alerts = new NotificationChannel(
            CHANNEL_ALERTS,
            "Moodle alerts",
            NotificationManager.IMPORTANCE_HIGH
        );
        alerts.setDescription("Notices, new files, deadlines and attendance marks");
        manager.createNotificationChannel(alerts);
    }

    static void notifyNow(Context context, int id, String title, String body, String channel) {
        ensureChannels(context);
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        if (
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            return;
        }
        Intent open = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (open == null) open = new Intent(context, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent content = PendingIntent.getActivity(context, id, open, flags);
        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, channel)
            .setSmallIcon(R.drawable.ic_stat_sit)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setColor(0xFFE03131)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setAutoCancel(true)
            .setContentIntent(content);
        try {
            manager.notify(id, builder.build());
        } catch (SecurityException ignored) {
            // The student turned notifications off between the check and the post.
        }
    }
}
