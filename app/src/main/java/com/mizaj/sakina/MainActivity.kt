package com.mizaj.sakina
import org.json.JSONObject
import org.json.JSONArray
import java.io.ByteArrayOutputStream
import android.view.WindowManager
import android.util.Base64
import android.net.Uri
import android.graphics.BitmapFactory
import android.graphics.Bitmap
import android.content.Intent

import android.Manifest
import android.app.Activity
import android.app.AlertDialog
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.TimePickerDialog
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.os.Vibrator
import android.os.VibrationEffect
import android.os.VibratorManager
import android.view.View
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.CheckBox
import android.widget.LinearLayout
import android.widget.Spinner
import android.widget.ScrollView
import android.widget.EditText
import android.widget.TextView
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat

class MainActivity : Activity() {
    private lateinit var webView: WebView
    private val requestCodeNotifications = 501
    private val requestCodeTestNotification = 502
    private val requestCodeCoverImage = 503
    private val journalVault by lazy { JournalVault(getSharedPreferences("mizaj_secure_journal", Context.MODE_PRIVATE)) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        createNotificationChannel()
        if (Reminders.from(this).enabled) {
            ReminderScheduler.cancelAll(this)
            Reminders.schedule(this, force = true)
        }
        webView = WebView(this)
        webView.settings.javaScriptEnabled = true
        webView.settings.databaseEnabled = true
        webView.settings.loadsImagesAutomatically = true
        webView.settings.cacheMode = android.webkit.WebSettings.LOAD_DEFAULT
        webView.settings.javaScriptCanOpenWindowsAutomatically = false
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null)
        webView.isVerticalScrollBarEnabled = false
        webView.overScrollMode = View.OVER_SCROLL_NEVER
        webView.settings.domStorageEnabled = true
        webView.settings.allowFileAccess = true
        webView.settings.allowContentAccess = false
        webView.webViewClient = WebViewClient()
        webView.webChromeClient = WebChromeClient()
        webView.addJavascriptInterface(AndroidBridge(), "AndroidBridge")
        setContentView(webView)
        webView.loadUrl("file:///android_asset/index.html")
    }

    override fun onResume() {
        super.onResume()
        if (Reminders.from(this).enabled) Reminders.schedule(this)
    }

    override fun onBackPressed() {
        if (!::webView.isInitialized) { super.onBackPressed(); return }
        // First let the single-page app restore its previous screen and scroll position.
        webView.evaluateJavascript("window.__msBack ? window.__msBack() : false") { result ->
            if (result != "true") {
                if (webView.canGoBack()) webView.goBack() else super.onBackPressed()
            }
        }
    }

    private fun chooseCoverImage() {
        val intent = Intent(Intent.ACTION_GET_CONTENT).apply {
            type = "image/*"
            addCategory(Intent.CATEGORY_OPENABLE)
        }
        startActivityForResult(Intent.createChooser(intent, "اختر صورة للخلفية"), requestCodeCoverImage)
    }

    private fun encodeCoverImage(uri: Uri): String? {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) }
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null
        var sample = 1
        while (bounds.outWidth / sample > 1600 || bounds.outHeight / sample > 1600) sample *= 2
        val options = BitmapFactory.Options().apply { inSampleSize = sample; inPreferredConfig = Bitmap.Config.RGB_565 }
        val decoded = contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, options) } ?: return null
        val longest = maxOf(decoded.width, decoded.height)
        val outputBitmap = if (longest > 1280) {
            val scale = 1280f / longest.toFloat()
            Bitmap.createScaledBitmap(decoded, (decoded.width * scale).toInt().coerceAtLeast(1), (decoded.height * scale).toInt().coerceAtLeast(1), true)
        } else decoded
        val output = ByteArrayOutputStream()
        outputBitmap.compress(Bitmap.CompressFormat.JPEG, 78, output)
        if (outputBitmap !== decoded) outputBitmap.recycle()
        decoded.recycle()
        return Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP)
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode == requestCodeCoverImage) {
            if (resultCode == Activity.RESULT_OK) {
                val uri = data?.data
                val encoded = uri?.let { runCatching { encodeCoverImage(it) }.getOrNull() }
                if (!encoded.isNullOrBlank()) {
                    val payload = JSONObject.quote("data:image/jpeg;base64,$encoded")
                    webView.post { webView.evaluateJavascript("window.onNativeCoverSelected && window.onNativeCoverSelected($payload)", null) }
                } else {
                    sendStatus("تعذر قراءة الصورة المختارة. جرّب صورة أخرى.")
                }
            }
            return
        }
        super.onActivityResult(requestCode, resultCode, data)
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                "mizaj_reminders",
                "إشعارات مزاج وسكينة",
                NotificationManager.IMPORTANCE_DEFAULT
            )
            channel.description = "رسائل صباحية ومسائية وتذكيرات دورية"
            getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        }
    }

    private fun openReminderSettings() {
        val prefs = getSharedPreferences("reminder", Context.MODE_PRIVATE)
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(42, 12, 42, 8)
        }

        fun addSpace() { box.addView(TextView(this).apply { text = " " }) }
        fun timeLabel(hour: Int, minute: Int) = String.format("%02d:%02d", hour, minute)

        val notificationsEnabled = CheckBox(this).apply {
            text = "تشغيل جميع الإشعارات"
            isChecked = prefs.getBoolean("notifications_enabled", true)
        }

        val morning = CheckBox(this).apply {
            text = "تذكير صباحي"
            isChecked = prefs.getBoolean("morning_enabled", true)
        }
        var morningHour = prefs.getInt("morning_hour", 8)
        var morningMinute = prefs.getInt("morning_minute", 0)
        val morningTime = Button(this).apply { text = "وقت الصباح: ${timeLabel(morningHour, morningMinute)}" }
        morningTime.setOnClickListener {
            TimePickerDialog(this, { _, h, m ->
                morningHour = h; morningMinute = m
                morningTime.text = "وقت الصباح: ${timeLabel(h, m)}"
            }, morningHour, morningMinute, true).show()
        }

        val evening = CheckBox(this).apply {
            text = "تذكير مسائي"
            isChecked = prefs.getBoolean("evening_enabled", true)
        }
        var eveningHour = prefs.getInt("evening_hour", 20)
        var eveningMinute = prefs.getInt("evening_minute", 30)
        val eveningTime = Button(this).apply { text = "وقت المساء: ${timeLabel(eveningHour, eveningMinute)}" }
        eveningTime.setOnClickListener {
            TimePickerDialog(this, { _, h, m ->
                eveningHour = h; eveningMinute = m
                eveningTime.text = "وقت المساء: ${timeLabel(h, m)}"
            }, eveningHour, eveningMinute, true).show()
        }

        val periodic = CheckBox(this).apply {
            text = "تذكيرات دورية"
            isChecked = prefs.getBoolean("periodic_enabled", false)
        }
        val interval = Spinner(this)
        val intervalOptions = listOf("كل ساعة", "كل ساعتين", "كل 3 ساعات", "كل 4 ساعات", "كل 6 ساعات", "كل 8 ساعات", "كل 12 ساعة")
        interval.adapter = ArrayAdapter(this, android.R.layout.simple_spinner_dropdown_item, intervalOptions)
        val storedHours = prefs.getInt("periodic_hours", 2)
        val selected = listOf(1, 2, 3, 4, 6, 8, 12).indexOf(storedHours).coerceAtLeast(0)
        interval.setSelection(selected)

        val testButton = Button(this).apply {
            text = "إرسال إشعار تجريبي الآن"
            setOnClickListener { sendTestNotification() }
        }

        box.addView(TextView(this).apply {
            text = "هذه إشعارات أندرويد الأصلية، وتصل خارج التطبيق. اختر الأوقات التي تناسبك."
            textSize = 14f
        })
        addSpace()
        box.addView(notificationsEnabled)
        addSpace()
        box.addView(morning); box.addView(morningTime)
        addSpace()
        box.addView(evening); box.addView(eveningTime)
        addSpace()
        box.addView(periodic); box.addView(interval)
        addSpace()
        box.addView(testButton)

        AlertDialog.Builder(this)
            .setTitle("🔔 إشعارات الهاتف")
            .setView(box)
            .setNegativeButton("إغلاق", null)
            .setNeutralButton("خيارات متقدمة") { _, _ -> openAdvancedReminderSettings() }
            .setPositiveButton("حفظ الإعدادات") { _, _ ->
                prefs.edit()
                    .putBoolean("notifications_enabled", notificationsEnabled.isChecked)
                    .putBoolean("morning_enabled", morning.isChecked)
                    .putInt("morning_hour", morningHour)
                    .putInt("morning_minute", morningMinute)
                    .putBoolean("evening_enabled", evening.isChecked)
                    .putInt("evening_hour", eveningHour)
                    .putInt("evening_minute", eveningMinute)
                    .putBoolean("periodic_enabled", periodic.isChecked)
                    .putInt("periodic_hours", listOf(1, 2, 3, 4, 6, 8, 12)[interval.selectedItemPosition.coerceIn(0, 6)])
                    .apply()

                if (Build.VERSION.SDK_INT >= 33 &&
                    ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    ActivityCompat.requestPermissions(this, arrayOf(Manifest.permission.POST_NOTIFICATIONS), requestCodeNotifications)
                } else if (Reminders.from(this).enabled) {
                    ReminderScheduler.cancelAll(this)
                    Reminders.schedule(this, force = true)
                    sendStatus("تم حفظ مواعيد الإشعارات المتقدمة.")
                } else {
                    ReminderScheduler.applySettings(this)
                    sendStatus("تم حفظ مواعيد الإشعارات. ستظهر كإشعارات نظام خارج التطبيق.")
                }
            }
            .show()
    }


    private fun openAdvancedReminderSettings() {
        val prefs = getSharedPreferences("advanced_reminder", Context.MODE_PRIVATE)
        val scroll = ScrollView(this)
        val box = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(42, 12, 42, 12)
        }
        scroll.addView(box)
        fun label(value: String, bold: Boolean = false) {
            box.addView(TextView(this).apply {
                text = value
                textSize = 14f
                if (bold) setTypeface(typeface, android.graphics.Typeface.BOLD)
                setPadding(0, 12, 0, 6)
            })
        }
        fun buttonLine(value: String, action: () -> Unit) {
            box.addView(Button(this).apply { text = value; setOnClickListener { action() } })
        }
        fun hhmm(value: Int) = String.format(java.util.Locale.ROOT, "%02d:%02d", value / 60, value % 60)
        fun timePicker(value: Int, action: (Int) -> Unit) {
            TimePickerDialog(this, { _, h, m -> action(h * 60 + m) }, value / 60, value % 60, true).show()
        }

        val enabled = CheckBox(this).apply {
            text = "تشغيل المواعيد المتقدمة"
            isChecked = prefs.getBoolean("remindEnabled", false)
        }
        box.addView(enabled)

        val slots = prefs.getString("remindSlots", "540,1020").orEmpty().split(',')
            .mapNotNull(String::toIntOrNull).filter { it in 0..1439 }.distinct().sorted().toMutableList()
        val slotsLabel = TextView(this).apply { textSize = 14f }
        fun renderSlots() {
            slotsLabel.text = if (slots.isEmpty()) "لا توجد مواعيد محددة" else "المواعيد: ${slots.joinToString("، ", transform = ::hhmm)}"
        }
        label("أوقات الإشعار", true)
        box.addView(slotsLabel)
        renderSlots()
        buttonLine("إضافة موعد") {
            if (slots.size >= 8) {
                sendStatus("الحد الأقصى ثمانية مواعيد في اليوم.")
            } else {
                timePicker(12 * 60) { chosen -> slots.add(chosen); val sorted = slots.distinct().sorted(); slots.clear(); slots.addAll(sorted); renderSlots() }
            }
        }
        buttonLine("تعديل أو حذف موعد") {
            if (slots.isEmpty()) return@buttonLine
            AlertDialog.Builder(this).setTitle("اختر موعدًا")
                .setItems(slots.map(::hhmm).toTypedArray()) { _, index ->
                    val old = slots[index]
                    AlertDialog.Builder(this).setTitle(hhmm(old)).setItems(arrayOf("تغيير الوقت", "حذف الموعد")) { _, action ->
                        if (action == 0) timePicker(old) { chosen -> slots[index] = chosen; val sorted = slots.distinct().sorted(); slots.clear(); slots.addAll(sorted); renderSlots() }
                        else { slots.removeAt(index); renderSlots() }
                    }.setNegativeButton("إلغاء", null).show()
                }.setNegativeButton("إغلاق", null).show()
        }

        val dayNames = arrayOf("الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت", "الأحد")
        val days = prefs.getString("remindDays", "1,2,3,4,5,6,7").orEmpty().split(',').mapNotNull(String::toIntOrNull).toMutableSet()
        label("أيام الأسبوع", true)
        val daysLabel = TextView(this).apply { textSize = 14f }
        fun renderDays() { daysLabel.text = "الأيام: " + if (days.isEmpty()) "لم يتم اختيار أيام" else dayNames.filterIndexed { i, _ -> i + 1 in days }.joinToString("، ") }
        box.addView(daysLabel)
        renderDays()
        buttonLine("اختيار الأيام") {
            val chosenDays = days.toMutableSet()
            val selected = BooleanArray(7) { it + 1 in chosenDays }
            AlertDialog.Builder(this).setTitle("أيام إرسال الإشعارات")
                .setMultiChoiceItems(dayNames, selected) { _, which, checked -> if (checked) chosenDays.add(which + 1) else chosenDays.remove(which + 1) }
                .setPositiveButton("تم") { _, _ -> days.clear(); days.addAll(chosenDays); renderDays() }
                .setNegativeButton("إلغاء", null).show()
        }

        var quietStart = prefs.getInt("quietStart", 1320).coerceIn(0, 1439)
        var quietEnd = prefs.getInt("quietEnd", 420).coerceIn(0, 1439)
        label("أوقات الهدوء", true)
        val quietLabel = TextView(this).apply { textSize = 14f }
        fun renderQuiet() { quietLabel.text = if (quietStart == quietEnd) "أوقات الهدوء متوقفة" else "من ${hhmm(quietStart)} إلى ${hhmm(quietEnd)}" }
        box.addView(quietLabel)
        renderQuiet()
        buttonLine("بداية الهدوء: ${hhmm(quietStart)}") {
            timePicker(quietStart) { quietStart = it; renderQuiet() }
        }
        buttonLine("نهاية الهدوء: ${hhmm(quietEnd)}") {
            timePicker(quietEnd) { quietEnd = it; renderQuiet() }
        }
        buttonLine("إيقاف أوقات الهدوء") { quietStart = 0; quietEnd = 0; renderQuiet() }

        label("الحد الأقصى للإشعارات يوميًا", true)
        val limitSpinner = Spinner(this)
        val limits = (1..8).map { "${it} إشعار" }
        limitSpinner.adapter = ArrayAdapter(this, android.R.layout.simple_spinner_dropdown_item, limits)
        limitSpinner.setSelection((prefs.getInt("remindLimit", 2).coerceIn(1, 8)) - 1)
        box.addView(limitSpinner)

        label("رسائل الإشعار", true)
        label("اكتب رسالة عامة في كل سطر. لا تضع معلومات شخصية.")
        val defaultMessages = listOf("طمني عنك.", "ماذا يشعر قلبك؟", "كيف حالك الآن؟", "أخبارك يا غالي؟", "خذ لحظة لنفسك.", "لا تنسَ ذكر الله")
        val storedMessages = prefs.getString("remindMessages", "").orEmpty()
        val messages = EditText(this).apply {
            setText(storedMessages.ifBlank { defaultMessages.joinToString("\n") })
            minLines = 4
            maxLines = 8
            gravity = android.view.Gravity.TOP
            inputType = android.text.InputType.TYPE_CLASS_TEXT or android.text.InputType.TYPE_TEXT_FLAG_MULTI_LINE or android.text.InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
        }
        box.addView(messages)
        buttonLine("إعادة الرسائل الافتراضية") { messages.setText(defaultMessages.joinToString("\n")) }

        buttonLine("إرسال إشعار تجريبي بعد 35 ثانية") {
            if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(this, arrayOf(Manifest.permission.POST_NOTIFICATIONS), requestCodeNotifications)
                sendStatus("اسمح بإظهار الإشعارات ثم أعد تجربة الاختبار.")
            } else if (Reminders.armTest(this)) sendStatus("جُدول إشعار الاختبار؛ ارجع إلى الشاشة الرئيسية للهاتف.")
            else sendStatus("تعذر جدولة الاختبار. تحقق من إذن الإشعارات.")
        }

        AlertDialog.Builder(this)
            .setTitle("إعدادات الإشعارات المتقدمة")
            .setView(scroll)
            .setNegativeButton("إلغاء", null)
            .setPositiveButton("حفظ الإعدادات") { _, _ ->
                val lines = messages.text.toString().lines().map(String::trim).filter(String::isNotBlank).distinct()
                if (days.isEmpty()) {
                    sendStatus("اختر يومًا واحدًا على الأقل قبل الحفظ.")
                    return@setPositiveButton
                }
                if (slots.isEmpty()) {
                    sendStatus("أضف موعدًا واحدًا على الأقل قبل الحفظ.")
                    return@setPositiveButton
                }
                if (lines.isEmpty() || lines.size > 20 || lines.any { it.length > 115 }) {
                    sendStatus("اكتب من رسالة واحدة إلى 20 رسالة، بحد أقصى 115 حرفًا لكل رسالة.")
                    return@setPositiveButton
                }
                prefs.edit()
                    .putBoolean("remindEnabled", enabled.isChecked)
                    .putString("remindSlots", slots.distinct().sorted().joinToString(","))
                    .putString("remindDays", days.sorted().joinToString(","))
                    .putInt("quietStart", quietStart)
                    .putInt("quietEnd", quietEnd)
                    .putInt("remindLimit", limitSpinner.selectedItemPosition + 1)
                    .putString("remindMessages", lines.joinToString("\n"))
                    .apply()
                if (enabled.isChecked && Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    ActivityCompat.requestPermissions(this, arrayOf(Manifest.permission.POST_NOTIFICATIONS), requestCodeNotifications)
                } else if (enabled.isChecked) {
                    ReminderScheduler.cancelAll(this)
                    Reminders.schedule(this, force = true)
                    sendStatus("تم حفظ المواعيد المتقدمة، مع احترام الأيام وأوقات الهدوء والحد اليومي.")
                } else {
                    Reminders.cancel(this)
                    ReminderScheduler.applySettings(this)
                    sendStatus("تم إيقاف المواعيد المتقدمة والعودة إلى إعدادات الصباح والمساء الأصلية.")
                }
            }.show()
    }

    override fun onRequestPermissionsResult(
        requestCode: Int, permissions: Array<out String>, grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == requestCodeNotifications || requestCode == requestCodeTestNotification) {
            if (grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                if (requestCode == requestCodeNotifications) {
                    if (Reminders.from(this).enabled) {
                        ReminderScheduler.cancelAll(this)
                        Reminders.schedule(this, force = true)
                    } else {
                        ReminderScheduler.applySettings(this)
                    }
                    sendStatus("تم منح الإذن وتفعيل مواعيد الإشعارات.")
                } else {
                    NotificationHelper.show(this, "طمني عنك 🤍", "كيف حالك الآن؟ خذ لحظة لنفسك، ولا تنسَ ذكر الله.")
                    sendStatus("تم إرسال إشعار تجريبي إلى إشعارات الهاتف.")
                }
            } else {
                sendStatus("لم يُمنح إذن الإشعارات. فعّله من إعدادات التطبيق في الهاتف.")
            }
        }
    }

    private fun sendTestNotification() {
        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(this, arrayOf(Manifest.permission.POST_NOTIFICATIONS), requestCodeTestNotification)
            sendStatus("اسمح بإظهار الإشعارات، ثم سيصلك الإشعار التجريبي.")
            return
        }
        NotificationHelper.show(this, "طمني عنك 🤍", "كيف حالك الآن؟ خذ لحظة لنفسك، ولا تنسَ ذكر الله.")
        sendStatus("تم إرسال إشعار تجريبي إلى إشعارات الهاتف.")
    }

    private fun sendStatus(message: String) {
        if (::webView.isInitialized) {
            webView.post {
                webView.evaluateJavascript(
                    "try{localStorage.setItem('ms-notification-status', ${org.json.JSONObject.quote(message)})}catch(e){}",
                    null
                )
            }
        }
    }

    inner class AndroidBridge {
        @JavascriptInterface fun openReminderSettings() {
            runOnUiThread { this@MainActivity.openReminderSettings() }
        }
        @JavascriptInterface fun showTestNotification() {
            runOnUiThread { sendTestNotification() }
        }
        @JavascriptInterface fun showAchievement(message: String) {
            runOnUiThread { NotificationHelper.show(this@MainActivity, "أحسنت! 🌸", message) }
        }
        @Suppress("DEPRECATION")
        @JavascriptInterface fun vibrateShort() {
            try {
                val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    getSystemService(VibratorManager::class.java).defaultVibrator
                } else {
                    (getSystemService(Context.VIBRATOR_SERVICE) as Vibrator)
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    vibrator.vibrate(VibrationEffect.createOneShot(28L, VibrationEffect.DEFAULT_AMPLITUDE))
                } else {
                    vibrator.vibrate(28L)
                }
            } catch (_: Exception) {
                // Haptic feedback is optional; counting must continue if the device has no vibrator.
            }
        }
        @JavascriptInterface fun readEncryptedJournal(): String {
            return try {
                val saved = journalVault.read()
                JSONObject().put("ok", true)
                    .put("entries", saved.optJSONArray("entries") ?: JSONArray())
                    .put("draft", saved.optString("draft", ""))
                    .put("draftTitle", saved.optString("draftTitle", "")).toString()
            } catch (_: Exception) {
                JSONObject().put("ok", false).put("message", "تعذر فتح الدفتر المشفر").toString()
            }
        }
        @JavascriptInterface fun saveEncryptedJournal(payload: String): Boolean {
            return try { journalVault.write(JSONObject(payload)); true } catch (_: Exception) { false }
        }
        @JavascriptInterface fun setJournalSecure(enabled: Boolean) {
            runOnUiThread {
                if (enabled) window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
                else window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
            }
        }
        @JavascriptInterface fun chooseCoverImage() {
            runOnUiThread { this@MainActivity.chooseCoverImage() }
        }
    }
}
