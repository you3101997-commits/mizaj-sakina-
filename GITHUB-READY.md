# جاهزية GitHub — مِزاج وسكينة 1.2.1

## المستودع المقصود

`https://github.com/you3101997-commits/mizaj-sakina-`

## ما يجب أن يظهر في جذر المستودع بعد الرفع

- `.github/workflows/build-apk.yml`
- `app/`
- `content/`
- `covers/`
- `build.gradle`
- `settings.gradle`
- `gradle.properties`
- `index.html`
- `manifest.webmanifest`
- `README.md`

لا تضع المشروع داخل مجلد فرعي إضافي؛ يجب أن يكون `settings.gradle` و`app/` و`.github/` مباشرة في جذر المستودع.

## خطوات الرفع

1. نزّل ZIP وفك ضغطه على الهاتف.
2. افتح المستودع في GitHub وسجّل الدخول.
3. اختر `Add file` ثم `Upload files`.
4. ارفع محتويات المجلد المستخرج إلى جذر المستودع، وضمّن `.github/workflows/build-apk.yml`. لا ترفع ملف ZIP وحده.
5. اكتب رسالة Commit مثل `Release Mizaj Sakina 1.2.1` ثم نفّذ الحفظ.
6. افتح `Actions` وتأكد من ظهور `Build Mizaj Sakina Android APK`.
7. بعد نجاح التشغيل، نزّل Artifact `Mizaj-Sakina-Android-APK` واستخرج منه `app-debug.apk`.

إذا كانت واجهة الهاتف لا تسمح برفع المجلدات المتداخلة أو المجلد المخفي `.github`، فلن يبدأ GitHub Actions حتى تُرفع هذه المسارات كاملة. لا تحذف مجلد `.github` ولا تضعه داخل `app/`.

## إعداد البناء

سير العمل مثبت على Java 17 وGradle 8.9 وAndroid Gradle Plugin 8.7.3. ينتج APK تجريبيًا عبر `assembleDebug`، ولا ينشئ AAB.

## حالة النشر

هذه الحزمة مرتبة لتكون جاهزة للرفع إلى المستودع المذكور، لكن لم يُرسل Commit إلى GitHub من هذه الجلسة؛ لا يوجد اتصال GitHub بصلاحية كتابة متاح هنا. يحتاج النشر إلى تسجيل الدخول ورفع المحتويات من حساب مالك المستودع.
