import type { NextConfig } from "next";
const api =
  process.env.MOTORVERSE_API_ORIGIN ||
  (process.env.NODE_ENV === "development" ? "http://127.0.0.1:8000" : "");
const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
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
