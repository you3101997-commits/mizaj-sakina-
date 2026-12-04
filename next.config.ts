import type { NextConfig } from "next";

/**
 * Normal build  -> Next.js server (web/PWA preview).
 * CAP_BUILD=1   -> static export in ./out, consumed by the Capacitor Android project
 *                  (see scripts/build-android.sh).
 */
const isCapacitorBuild = process.env.CAP_BUILD === "1";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: { unoptimized: true },
  ...(isCapacitorBuild ? { output: "export" as const } : {}),
};

export default nextConfig;
