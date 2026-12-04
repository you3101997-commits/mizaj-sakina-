package com.mizaj.sakina

import android.content.Context
import androidx.work.Worker
import androidx.work.WorkerParameters

class DailyReminderWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
    override fun doWork(): Result {
        val prefs = applicationContext.getSharedPreferences("reminder", Context.MODE_PRIVATE)
        val kind = inputData.getString("kind") ?: "morning"
        if (!prefs.getBoolean("notifications_enabled", true)) return Result.success()

        val enabled = when (kind) {
            "morning" -> prefs.getBoolean("morning_enabled", true)
            "evening" -> prefs.getBoolean("evening_enabled", true)
            else -> prefs.getBoolean("periodic_enabled", false)
        }
        if (!enabled) return Result.success()

        val messages = when (kind) {
            "morning" -> listOf(
                "صباحك سكينة وراحة 🤍",
                "كيف حالك اليوم؟ خذ يومك برفق.",
                "ابدأ يومك بذكر الله وخطوة هادئة."
            )
            "evening" -> listOf(
                "طمني عنك 🤍",
                "ماذا يشعر قلبك؟ خذ لحظة لنفسك.",
                "كيف حالك الآن؟ أسأل الله أن يشرح صدرك.",
                "أخبارك يا غالي؟ لا تنسَ ذكر الله."
            )
            else -> listOf(
                "طمني عنك 🤍",
                "ماذا يشعر قلبك؟",
                "كيف حالك الآن؟",
                "أخبارك يا غالي؟",
                "خذ لحظة لنفسك.",
                "لا تنسَ ذكر الله."
            )
        }
        val index = (System.currentTimeMillis() / 60_000L % messages.size).toInt()
        val title = if (kind == "morning") "صباح الخير من مزاج وسكينة 🌸"
                    else if (kind == "evening") "مساء السكينة 🤍"
                    else "مزاج وسكينة يطمئن عليك 🤍"
        NotificationHelper.show(applicationContext, title, messages[index])

        if (kind == "morning" || kind == "evening") {
            ReminderScheduler.scheduleNextDaily(applicationContext, kind)
        }
        return Result.success()
    }
}
