import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

import { chromium } from "@playwright/test";
import { createHash } from "node:crypto";
const directories = {
  videos: ["porsche-911", "rossi-yamaha-victory"],
  discovery: ["dodge-charger", "dodge-challenger", "rossi-yamaha-r1"],
  engineering: [
    "engine",
    "aerodynamics",
    "braking",
    "suspension",
    "lightweight-materials",
    "electronics",
  ],
};
const out = "public/vehicle-preview";
const align = process.argv.includes("--align");
const media = align
  ? JSON.parse(await fs.readFile(path.join(out, "home.json"), "utf8"))
  : {};

async function save(bytes, ext = ".webp") {
  const name =
    createHash("sha256").update(bytes).digest("hex").slice(0, 24) + ext;
  await fs.writeFile(path.join(out, name), bytes);
  return "/vehicle-preview/" + name;
}

async function photo(source, stem) {
  const image = sharp(source).rotate();
  if (stem === "rossi-yamaha-r1" && media["dodge-charger"]) {
    const car = await sharp("public" + media["dodge-charger"]).metadata();
    const bike = await image.metadata();
    const extra =
      Math.round((bike.height * car.width) / car.height) - bike.width;
    // Extend only the track background. Keep the entire original frame.
    if (extra > 0)
      image.extend({
        left: Math.floor(extra / 2),
        right: Math.ceil(extra / 2),
        extendWith: "copy",
      });
  }
  return image
    .resize({
      width: 1920,
      height: 1600,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 90 })
    .toBuffer();
}

await fs.mkdir(out, { recursive: true });
for (const [folder, names] of Object.entries(directories)) {
  const dir = "../vehicle-images/homepage/" + folder;
  await fs.mkdir(dir, { recursive: true });
  const files = await fs.readdir(dir, { recursive: true });
  for (const stem of names) {
    if (align && stem !== "rossi-yamaha-r1") continue;
    const video = folder === "videos";
    for (const file of files.sort()) {
      const { name, ext } = path.parse(file);
      if (
        name.toLowerCase() !== stem ||
        !(video ? /^\.(mp4|webm)$/i : /^\.(webp|jpe?g|png|avif)$/i).test(ext)
      )
        continue;
      const source = path.join(dir, file);
      if (!(await fs.lstat(source)).isFile()) continue;
      try {
        const bytes = video
          ? await fs.readFile(source)
          : await photo(source, stem);
        if (
          video &&
          bytes.toString("ascii", 4, 8) !== "ftyp" &&
          bytes.toString("hex", 0, 4) !== "1a45dfa3"
        )
          throw Error();
        media[stem] = await save(bytes, video ? ext.toLowerCase() : ".webp");
        break;
      } catch {
        console.warn("Cannot prepare", stem);
      }
    }
    if (!media[stem]) console.log("Using fallback for", stem);
  }
}
if (directories.videos.some((id) => media[id])) {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage();
    for (const id of directories.videos) {
      if (!media[id]) continue;
      const bytes = await fs.readFile("public" + media[id]);
      const type = path.extname(media[id]).slice(1);
      await page.setContent(
        '<video muted preload="auto" src="data:video/' +
          type +
          ";base64," +
          bytes.toString("base64") +
          '"></video>',
      );
      await page.waitForFunction(
        () => document.querySelector("video")?.readyState >= 2,
      );
      const data = await page.evaluate(() => {
        const video = document.querySelector("video");
        video.pause();
        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext("2d").drawImage(video, 0, 0);
        return canvas.toDataURL("image/webp", 0.92);
      });
      media[id + "-poster"] = await save(
        Buffer.from(data.split(",")[1], "base64"),
      );
    }
  } finally {
    await browser.close();
  }
}
await fs.writeFile(path.join(out, "home.json"), JSON.stringify(media));
