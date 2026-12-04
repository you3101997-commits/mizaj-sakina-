// Idempotent Android settings applied right before the Gradle build (used by CI, safe to run locally).
//   node scripts/apply-android-config.mjs
// - makes sure the permissions the app needs are in AndroidManifest.xml
// - gives Gradle enough memory for a CI runner
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const manifestPath = "android/app/src/main/AndroidManifest.xml";
const gradlePropsPath = "android/gradle.properties";

if (!existsSync(manifestPath)) {
  console.error(`::error::${manifestPath} not found — the android/ folder must be part of the source.`);
  process.exit(1);
}

/* ---- permissions ---- */
const wanted = [
  "android.permission.POST_NOTIFICATIONS", // reminders (Android 13+ runtime permission)
  "android.permission.VIBRATE", // haptic feedback
  "android.permission.SCHEDULE_EXACT_ALARM", // reminders on time while idle
];
if (process.env.ADD_INTERNET_PERMISSION === "true") wanted.push("android.permission.INTERNET");

let xml = readFileSync(manifestPath, "utf8");
const added = [];
for (const p of wanted) {
  if (!xml.includes(`"${p}"`)) {
    xml = xml.replace("</manifest>", `    <uses-permission android:name="${p}" />\n</manifest>`);
    added.push(p);
  }
}
if (added.length) writeFileSync(manifestPath, xml);
console.log(added.length ? `manifest: added ${added.join(", ")}` : "manifest: permissions already present");

/* ---- gradle.properties ---- */
let props = existsSync(gradlePropsPath) ? readFileSync(gradlePropsPath, "utf8") : "";
const set = (key, value) => {
  const re = new RegExp(`^${key.replace(/\./g, "\\.")}=.*$`, "m");
  props = re.test(props) ? props.replace(re, `${key}=${value}`) : `${props.trimEnd()}\n${key}=${value}\n`;
};
set("org.gradle.jvmargs", "-Xmx3g -Dfile.encoding=UTF-8");
set("org.gradle.parallel", "true");
set("android.useAndroidX", "true");
writeFileSync(gradlePropsPath, props.replace(/^\n+/, ""));
console.log("gradle.properties: updated");
