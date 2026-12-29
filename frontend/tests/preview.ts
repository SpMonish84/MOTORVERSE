import { existsSync, readFileSync } from "node:fs";
const homeFile = "public/vehicle-preview/home.json";
export const homePreview: Record<string, string> =
  process.env.MOTORVERSE_PUBLIC_BUILD !== "1" && existsSync(homeFile)
    ? JSON.parse(readFileSync(homeFile, "utf8"))
    : {};
const file = "public/vehicle-preview/manifest.json";
export const preview: Record<string, { alt: string; src: string }[]> =
  process.env.MOTORVERSE_PUBLIC_BUILD !== "1" && existsSync(file)
    ? JSON.parse(readFileSync(file, "utf8"))
    : {};
