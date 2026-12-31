import { existsSync, readFileSync } from "node:fs";
import type { NextConfig } from "next";
const api =
  process.env.MOTORVERSE_API_ORIGIN ||
  (process.env.NODE_ENV === "development" ? "http://127.0.0.1:8000" : "");
if (process.env.MOTORVERSE_PUBLIC_BUILD === "1") {
  if (existsSync("public/vehicle-preview"))
    throw new Error(
      "Public releases require a clean checkout without vehicle-preview.",
    );
  const site = new URL(process.env.MOTORVERSE_SITE_ORIGIN || "");
  if (
    site.protocol !== "https:" ||
    site.origin !== process.env.MOTORVERSE_SITE_ORIGIN ||
    !api
  )
    throw new Error(
      "Set an HTTPS site origin and internal API origin for public releases.",
    );
}
const preview = "public/vehicle-preview/manifest.json";
const config: NextConfig = {
  env: {
    NEXT_PUBLIC_HOME_MEDIA:
      process.env.MOTORVERSE_PUBLIC_BUILD !== "1" &&
      existsSync("public/vehicle-preview/home.json")
        ? readFileSync("public/vehicle-preview/home.json", "utf8")
        : "{}",
    NEXT_PUBLIC_VEHICLE_PREVIEW:
      process.env.MOTORVERSE_PUBLIC_BUILD !== "1" && existsSync(preview)
        ? readFileSync(preview, "utf8")
        : "{}",
  },
  devIndicators: false,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/vehicle-preview/:asset([a-f0-9]{24}).webp",
        headers: [
          {
            key: "Cache-Control",
            value: "private, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
  async rewrites() {
    return api
      ? [
          {
            source: "/api/v1/:path*",
            destination: new URL("/api/v1/:path*", api).href,
          },
        ]
      : [];
  },
};
export default config;
