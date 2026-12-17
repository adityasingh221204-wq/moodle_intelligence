/* Made By Aditya Singh */
package in.edu.sit.intelligence;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import java.util.Calendar;

/** Fires one weekly class reminder, then books the next week. */
public class ClassReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        int id = intent.getIntExtra(AlertScheduler.EXTRA_ID, 0);
        String title = intent.getStringExtra(AlertScheduler.EXTRA_TITLE);
        String body = intent.getStringExtra(AlertScheduler.EXTRA_BODY);
        int weekday = intent.getIntExtra(AlertScheduler.EXTRA_WEEKDAY, Calendar.MONDAY);
        int hour = intent.getIntExtra(AlertScheduler.EXTRA_HOUR, 8);
        int minute = intent.getIntExtra(AlertScheduler.EXTRA_MINUTE, 45);
        if (id == 0 || title == null) return;
        AlertNotifier.notifyNow(context, id, title, body == null ? "" : body, AlertNotifier.CHANNEL_CLASS);
        AlertScheduler.schedule(context, id, title, body == null ? "" : body, weekday, hour, minute);
    }
}
