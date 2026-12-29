import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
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
const media = {};
const out = "public/vehicle-preview";
await fs.mkdir(out, { recursive: true });
for (const [folder, names] of Object.entries(directories)) {
  const dir = "../vehicle-images/homepage/" + folder;
  await fs.mkdir(dir, { recursive: true });
  const files = await fs.readdir(dir, { recursive: true });
  for (const stem of names) {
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
          : await sharp(source)
              .rotate()
              .resize({
                width: 1920,
                height: 1600,
                fit: "inside",
                withoutEnlargement: true,
              })
              .webp({ quality: 85 })
              .toBuffer();
        if (
          video &&
          bytes.toString("ascii", 4, 8) !== "ftyp" &&
          bytes.toString("hex", 0, 4) !== "1a45dfa3"
        )
          throw Error();
        const target =
          createHash("sha256").update(bytes).digest("hex").slice(0, 24) +
          (video ? ext.toLowerCase() : ".webp");
        await fs.writeFile(path.join(out, target), bytes);
        media[stem] = "/vehicle-preview/" + target;
        break;
      } catch {
        console.warn("Cannot prepare", stem);
      }
    }
    if (!media[stem]) console.log("Using fallback for", stem);
  }
}
await fs.writeFile(path.join(out, "home.json"), JSON.stringify(media));
