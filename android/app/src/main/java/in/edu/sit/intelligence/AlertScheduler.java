/* Made By Aditya Singh */
package in.edu.sit.intelligence;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import java.util.Calendar;

/**
 * Weekly exact alarms for the class reminders. Each reminder repeats every
 * week at (weekday, hour, minute); the receiver reschedules it after firing.
 * Exact alarms are used when Android allows them, with an inexact fallback.
 */
final class AlertScheduler {
    static final String ACTION_CLASS = "in.edu.sit.intelligence.CLASS_REMINDER";
    static final String EXTRA_ID = "id";
    static final String EXTRA_TITLE = "title";
    static final String EXTRA_BODY = "body";
    static final String EXTRA_WEEKDAY = "weekday";
    static final String EXTRA_HOUR = "hour";
    static final String EXTRA_MINUTE = "minute";

    private AlertScheduler() {}

    private static int immutableFlag() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0;
    }

    /** Next local time that matches the weekly slot (1 = Sunday … 7 = Saturday). */
    static long nextWeeklyTrigger(int weekday, int hour, int minute) {
        Calendar now = Calendar.getInstance();
        Calendar next = (Calendar) now.clone();
        next.set(Calendar.DAY_OF_WEEK, weekday);
        next.set(Calendar.HOUR_OF_DAY, hour);
        next.set(Calendar.MINUTE, minute);
        next.set(Calendar.SECOND, 0);
        next.set(Calendar.MILLISECOND, 0);
        if (!next.after(now)) next.add(Calendar.DAY_OF_YEAR, 7);
        return next.getTimeInMillis();
    }

    static void schedule(Context context, int id, String title, String body, int weekday, int hour, int minute) {
        Intent intent = new Intent(context, ClassReminderReceiver.class);
        intent.setAction(ACTION_CLASS);
        intent.putExtra(EXTRA_ID, id);
        intent.putExtra(EXTRA_TITLE, title);
        intent.putExtra(EXTRA_BODY, body);
        intent.putExtra(EXTRA_WEEKDAY, weekday);
        intent.putExtra(EXTRA_HOUR, hour);
        intent.putExtra(EXTRA_MINUTE, minute);
        PendingIntent pending = PendingIntent.getBroadcast(
            context,
            id,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | immutableFlag()
        );
        setAlarm(context, nextWeeklyTrigger(weekday, hour, minute), pending);
    }

    static void setAlarm(Context context, long trigger, PendingIntent pending) {
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (manager == null) return;
        boolean exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || manager.canScheduleExactAlarms();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            if (exact) manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, trigger, pending);
            else manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, trigger, pending);
        } else if (exact) {
            manager.setExact(AlarmManager.RTC_WAKEUP, trigger, pending);
        } else {
            manager.set(AlarmManager.RTC_WAKEUP, trigger, pending);
        }
    }

    static void cancel(Context context, int id) {
        Intent intent = new Intent(context, ClassReminderReceiver.class);
        intent.setAction(ACTION_CLASS);
        PendingIntent pending = PendingIntent.getBroadcast(
            context,
            id,
            intent,
            PendingIntent.FLAG_NO_CREATE | immutableFlag()
        );
        if (pending == null) return;
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (manager != null) manager.cancel(pending);
        pending.cancel();
    }
}
