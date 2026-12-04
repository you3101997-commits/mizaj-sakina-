import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.smarttasbeeh.app",
  appName: "المسبحة الذكية",
  webDir: "out",
  backgroundColor: "#1a0a3f",
  android: {
    allowMixedContent: false,
    adjustMarginsForEdgeToEdge: "force",
  },
  plugins: {
    LocalNotifications: {
      smallIcon: "ic_stat_tasbeeh",
      iconColor: "#7B1FA2",
      sound: "tasbeeh_chime.wav",
    },
  },
};

export default config;
