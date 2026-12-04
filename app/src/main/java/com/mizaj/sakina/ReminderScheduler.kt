package com.mizaj.sakina

import android.content.Context
import androidx.work.Data
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import java.util.Calendar
import java.util.concurrent.TimeUnit

object ReminderScheduler {
    private fun dailyName(kind: String) = "mizaj-daily-$kind"
    private const val PERIODIC = "mizaj-periodic-reminder"

    fun applySettings(context: Context) {
        val prefs = context.getSharedPreferences("reminder", Context.MODE_PRIVATE)
        if (!prefs.getBoolean("notifications_enabled", true)) {
            cancelAll(context)
            return
        }

        if (prefs.getBoolean("morning_enabled", true)) {
            scheduleDaily(
                context, "morning",
                prefs.getInt("morning_hour", 8),
                prefs.getInt("morning_minute", 0)
            )
        } else {
            WorkManager.getInstance(context).cancelUniqueWork(dailyName("morning"))
        }

        if (prefs.getBoolean("evening_enabled", true)) {
            scheduleDaily(
                context, "evening",
                prefs.getInt("evening_hour", 20),
                prefs.getInt("evening_minute", 30)
            )
        } else {
            WorkManager.getInstance(context).cancelUniqueWork(dailyName("evening"))
        }

        val workManager = WorkManager.getInstance(context)
        if (prefs.getBoolean("periodic_enabled", false)) {
            val hours = prefs.getInt("periodic_hours", 2).coerceIn(1, 12)
            val request = PeriodicWorkRequestBuilder<DailyReminderWorker>(hours.toLong(), TimeUnit.HOURS)
                .setInputData(Data.Builder().putString("kind", "periodic").build())
                .build()
            workManager.enqueueUniquePeriodicWork(PERIODIC, ExistingPeriodicWorkPolicy.REPLACE, request)
        } else {
            workManager.cancelUniquePeriodicWork(PERIODIC)
        }
    }

    fun scheduleDaily(context: Context, kind: String, hour: Int, minute: Int) {
        val now = Calendar.getInstance()
        val next = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, hour.coerceIn(0, 23))
            set(Calendar.MINUTE, minute.coerceIn(0, 59))
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
            if (!after(now)) add(Calendar.DAY_OF_YEAR, 1)
        }
        val delay = (next.timeInMillis - now.timeInMillis).coerceAtLeast(1_000L)
        val request = OneTimeWorkRequestBuilder<DailyReminderWorker>()
            .setInitialDelay(delay, TimeUnit.MILLISECONDS)
            .setInputData(
                Data.Builder()
                    .putString("kind", kind)
                    .putInt("hour", hour)
                    .putInt("minute", minute)
                    .build()
            )
            .build()
        WorkManager.getInstance(context).enqueueUniqueWork(
            dailyName(kind), ExistingWorkPolicy.REPLACE, request
        )
    }

    fun scheduleNextDaily(context: Context, kind: String) {
        val prefs = context.getSharedPreferences("reminder", Context.MODE_PRIVATE)
        val enabledKey = if (kind == "morning") "morning_enabled" else "evening_enabled"
        if (!prefs.getBoolean(enabledKey, false)) return
        val hourKey = if (kind == "morning") "morning_hour" else "evening_hour"
        val minuteKey = if (kind == "morning") "morning_minute" else "evening_minute"
        val hour = prefs.getInt(hourKey, if (kind == "morning") 8 else 20)
        val minute = prefs.getInt(minuteKey, if (kind == "morning") 0 else 30)

        val now = Calendar.getInstance()
        val next = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, hour)
            set(Calendar.MINUTE, minute)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
            if (!after(now)) add(Calendar.DAY_OF_YEAR, 1)
        }
        val request = OneTimeWorkRequestBuilder<DailyReminderWorker>()
            .setInitialDelay((next.timeInMillis - now.timeInMillis).coerceAtLeast(1_000L), TimeUnit.MILLISECONDS)
            .setInputData(
                Data.Builder().putString("kind", kind).putInt("hour", hour).putInt("minute", minute).build()
            )
            .build()
        // Append the next occurrence after the currently running worker completes.
        WorkManager.getInstance(context).enqueueUniqueWork(
            dailyName(kind), ExistingWorkPolicy.APPEND_OR_REPLACE, request
        )
    }

    fun cancelAll(context: Context) {
        val wm = WorkManager.getInstance(context)
        wm.cancelUniqueWork(dailyName("morning"))
        wm.cancelUniqueWork(dailyName("evening"))
        wm.cancelUniquePeriodicWork(PERIODIC)
    }
}
