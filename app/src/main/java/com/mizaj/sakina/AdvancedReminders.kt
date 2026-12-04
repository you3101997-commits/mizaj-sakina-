package com.mizaj.sakina

import android.Manifest
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.SystemClock
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.ZonedDateTime

private const val CHANNEL = "mizaj_reminders"
private const val ACTION_REMINDER = "com.mizaj.sakina.ADVANCED_REMINDER"
private const val ACTION_TEST = "com.mizaj.sakina.ADVANCED_REMINDER_TEST"
private const val REQUEST = 116
private const val TEST_REQUEST = 117
private const val EXTRA_TIME = "scheduled_time"
internal val reminderExamples = listOf("طمني عنك.", "ماذا يشعر قلبك؟", "كيف حالك الآن؟", "أخبارك يا غالي؟", "خذ لحظة لنفسك.", "لا تنسَ ذكر الله")

private fun reminderPrefs(context: Context) = context.getSharedPreferences("advanced_reminder", Context.MODE_PRIVATE)

internal data class ReminderConfig(
    val enabled: Boolean = false,
    val slots: List<Int> = listOf(9 * 60, 17 * 60),
    val days: Set<Int> = (1..7).toSet(),
    val quietStart: Int = 22 * 60,
    val quietEnd: Int = 7 * 60,
    val limit: Int = 2,
    val messages: List<String> = reminderExamples
) {
    fun isQuiet(minute: Int): Boolean = when {
        quietStart == quietEnd -> false
        quietStart < quietEnd -> minute >= quietStart && minute < quietEnd
        else -> minute >= quietStart || minute < quietEnd
    }
    fun slotsFor(date: LocalDate): List<Int> {
        if (date.dayOfWeek.value !in days) return emptyList()
        return slots.filter { it in 0..1439 && !isQuiet(it) }.distinct().sorted().take(limit.coerceIn(1, 8))
    }
    fun next(now: ZonedDateTime): ZonedDateTime? {
        if (!enabled) return null
        for (offset in 0L..8L) {
            val date = now.toLocalDate().plusDays(offset)
            for (minute in slotsFor(date)) {
                val time = LocalTime.of(minute / 60, minute % 60)
                val candidate = ZonedDateTime.of(date, time, now.zone)
                if (candidate.toLocalTime() == time && candidate.toInstant().isAfter(now.toInstant())) return candidate
            }
        }
        return null
    }
    fun eligible(scheduled:ZonedDateTime, now:ZonedDateTime, previousCount:Int):Boolean {
        val delay=now.toInstant().toEpochMilli()-scheduled.toInstant().toEpochMilli()
        return enabled && delay in 0L..3600000L && scheduled.toLocalDate()==now.toLocalDate() &&
            !isQuiet(now.hour*60+now.minute) && scheduled.hour*60+scheduled.minute in slotsFor(scheduled.toLocalDate()) && previousCount<limit.coerceIn(1,8)
    }
}

internal object Reminders {
    const val OPEN_CHECKIN = "com.mizaj.sakina.OPEN_CHECKIN"
    internal fun from(context: Context): ReminderConfig {
        val s = reminderPrefs(context)
        fun parse(key: String, fallback: String) = s.getString(key, fallback).orEmpty().split(',').mapNotNull(String::toIntOrNull)
        return ReminderConfig(
            s.getBoolean("remindEnabled", false), parse("remindSlots", "540,1020"), parse("remindDays", "1,2,3,4,5,6,7").toSet(),
            s.getInt("quietStart", 1320), s.getInt("quietEnd", 420), s.getInt("remindLimit", 2),
            s.getString("remindMessages", "").orEmpty().lines().map(String::trim).filter(String::isNotBlank).take(20).ifEmpty { reminderExamples }
        )
    }
    fun permitted(context: Context): Boolean {
        val permissionGranted = Build.VERSION.SDK_INT < 33 || context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
        val channelEnabled = Build.VERSION.SDK_INT < Build.VERSION_CODES.O ||
            context.getSystemService(NotificationManager::class.java).getNotificationChannel(CHANNEL)?.importance != NotificationManager.IMPORTANCE_NONE
        return permissionGranted && NotificationManagerCompat.from(context).areNotificationsEnabled() && channelEnabled
    }
    private fun pending(context: Context, time: Long, flags: Int, test:Boolean=false): PendingIntent? {
        val intent = Intent(context, AdvancedReminderAlarm::class.java).setAction(if(test)ACTION_TEST else ACTION_REMINDER).putExtra(EXTRA_TIME, time)
        return PendingIntent.getBroadcast(context, if(test)TEST_REQUEST else REQUEST, intent, flags or PendingIntent.FLAG_IMMUTABLE)
    }
    fun channel(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(NotificationManager::class.java)
        if (manager.getNotificationChannel(CHANNEL) != null) return
        val channel = NotificationChannel(CHANNEL, "تذكيرات سكينة", NotificationManager.IMPORTANCE_DEFAULT)
        channel.description = "رسائل عامة لطيفة، دون نصوص خاصة من التطبيق"
        channel.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        manager.createNotificationChannel(channel)
    }
    private fun clear(context:Context,test:Boolean=false) {
        val manager = context.getSystemService(AlarmManager::class.java)
        pending(context, 0, PendingIntent.FLAG_NO_CREATE,test)?.let { manager.cancel(it); it.cancel() }
        reminderPrefs(context).edit().remove(if(test)"testRemindAt" else "scheduledRemindAt").apply()
    }
    fun cancel(context: Context) {
        clear(context);cancelTest(context)
        context.getSystemService(NotificationManager::class.java).cancel(REQUEST)
    }
    fun cancelTest(context:Context) {
        clear(context,true);context.getSystemService(NotificationManager::class.java).cancel(TEST_REQUEST)
    }
    fun armTest(context:Context):Boolean {
        if(!permitted(context))return false
        cancelTest(context);channel(context)
        val time=SystemClock.elapsedRealtime()+35_000L
        val operation=pending(context,time,PendingIntent.FLAG_UPDATE_CURRENT,true) ?: return false
        val alarms=context.getSystemService(AlarmManager::class.java)
        reminderPrefs(context).edit().putLong("testRemindAt",time).apply()
        if(Build.VERSION.SDK_INT<31)alarms.setExactAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP,time,operation)
        else alarms.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP,time,operation)
        return true
    }
    fun schedule(context: Context, now: ZonedDateTime = ZonedDateTime.now(), force:Boolean=false) {
        val cfg = from(context)
        val next = cfg.next(now)
        val storage=reminderPrefs(context)
        val time=next?.toInstant()?.toEpochMilli()
        val prior=storage.getLong("scheduledRemindAt",0)
        if(!cfg.enabled||!permitted(context)){clear(context);return}
        val pendingPrior=pending(context,0,PendingIntent.FLAG_NO_CREATE)
        if(!force && prior>0 && pendingPrior!=null){
            val scheduled=java.time.Instant.ofEpochMilli(prior).atZone(now.zone)
            val dayCount=if(storage.getString("lastReminderDay", "")==now.toLocalDate().toString())storage.getInt("remindSent",0) else 0
            // Keep a valid delayed alarm instead of discarding it when the app opens.
            if(prior==time || cfg.eligible(scheduled,now,dayCount))return
        }
        clear(context)
        if(time==null)return
        val alarms = context.getSystemService(AlarmManager::class.java)
        channel(context)
        val operation = pending(context, time, PendingIntent.FLAG_UPDATE_CURRENT) ?: return
        storage.edit().putLong("scheduledRemindAt",time).apply()
        if(Build.VERSION.SDK_INT<31)alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,time,operation)
        else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,time,operation)
    }
    private fun show(context:Context,body:String,test:Boolean=false,custom:Boolean=false):Boolean {
        if(!permitted(context))return false
        channel(context)
        val launch=Intent(context,MainActivity::class.java).setAction(OPEN_CHECKIN).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        val open=PendingIntent.getActivity(context,REQUEST,launch,PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        val notification=NotificationCompat.Builder(context,CHANNEL).setSmallIcon(R.drawable.ic_notification)
            .setContentTitle(if(test)"تذكير سكينة · اختبار" else "مِزاج وسكينة").setContentText(body).setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setCategory(NotificationCompat.CATEGORY_REMINDER).setContentIntent(open).setAutoCancel(true)
            .setVisibility(if(custom)NotificationCompat.VISIBILITY_PRIVATE else NotificationCompat.VISIBILITY_PUBLIC)
            .setPublicVersion(NotificationCompat.Builder(context,CHANNEL).setSmallIcon(R.drawable.ic_notification).setContentTitle("مِزاج وسكينة").setContentText("خذ لحظة لنفسك.").build())
            .build()
        return try{context.getSystemService(NotificationManager::class.java).notify(if(test)TEST_REQUEST else REQUEST,notification);true}catch(_:SecurityException){false}
    }
    fun handle(context: Context, intent: Intent) {
        val storage=reminderPrefs(context)
        val timestamp=intent.getLongExtra(EXTRA_TIME,0)
        if(intent.action==ACTION_TEST){
            if(timestamp<=0||timestamp!=storage.getLong("testRemindAt",0))return
            clear(context,true)
            if(SystemClock.elapsedRealtime()-timestamp in 0L..3600000L && show(context,"طمني عنك.",test=true))storage.edit().putLong("testDelivered",System.currentTimeMillis()).apply()
            return
        }
        if (intent.action != ACTION_REMINDER || timestamp<=0 || timestamp!=storage.getLong("scheduledRemindAt",0)) return
        clear(context)
        val cfg = from(context)
        if (!cfg.enabled || !permitted(context)) { schedule(context); return }
        val now = ZonedDateTime.now()
        val tz = ZoneId.systemDefault()
        val scheduled = ZonedDateTime.ofInstant(java.time.Instant.ofEpochMilli(timestamp), tz)
        val dayKey = now.toLocalDate().toString()
        val count = if (storage.getString("lastReminderDay", "") == dayKey) storage.getInt("remindSent", 0) else 0
        val lastSent = storage.getLong("lastReminder", 0)
        if (timestamp != lastSent && cfg.eligible(scheduled,now,count)) {
            val cursor=Math.floorMod(storage.getInt("remindCursor",0),cfg.messages.size)
            if(show(context,cfg.messages[cursor],custom=cfg.messages!=reminderExamples))
                storage.edit().putLong("lastReminder",timestamp).putLong("remindDelivered",System.currentTimeMillis()).putString("lastReminderDay",dayKey).putInt("remindSent",count+1).putInt("remindCursor",cursor+1).apply()
        }
        schedule(context, now)
    }
}

class AdvancedReminderAlarm : BroadcastReceiver() { override fun onReceive(context: Context, intent: Intent) = Reminders.handle(context, intent) }
class AdvancedScheduleRefresh : BroadcastReceiver() { override fun onReceive(context: Context, intent: Intent) { if(intent.action==Intent.ACTION_BOOT_COMPLETED)Reminders.cancelTest(context);Reminders.schedule(context,force=true) } }
