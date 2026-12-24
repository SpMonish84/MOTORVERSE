import { existsSync, readFileSync } from "node:fs";
const file = "public/vehicle-preview/manifest.json";
export const preview: Record<string, { alt: string; src: string }[]> =
  process.env.MOTORVERSE_PUBLIC_BUILD !== "1" && existsSync(file)
    ? JSON.parse(readFileSync(file, "utf8"))
    : {};
