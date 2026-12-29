import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import sharp from "sharp";

const root = fileURLToPath(new URL("../../", import.meta.url));
const raw = path.join(root, "vehicle-images"),
  review = path.join(root, ".cache/review/phase-11c"),
  out = path.join(root, "frontend/public/vehicle-preview");
async function read(file, def) {
  try {
    return JSON.parse((await fs.readFile(file, "utf8")).replace(/^\uFEFF/, ""));
  } catch (e) {
    if (e.code === "ENOENT" && def !== undefined) return def;
    throw e;
  }
}
async function inventory() {
  const vehicles = [];
  for (let page = 1; page <= 10; page++) {
    const response = await fetch(
      "http://127.0.0.1:8000/api/v1/vehicles?size=48&page=" + page,
      { redirect: "error" },
    );
    if (!response.ok) throw Error("Start the local catalogue API first");
    const { items, total } = await response.json();
    vehicles.push(...items);
    if (vehicles.length >= total) break;
  }
  const yamaha = new Set(
    (await read(path.join(root, "backend/app/heritage.json"))).map(
      (v) => v.slug,
    ),
  );
  const entries = new Map();
  for (const v of vehicles) {
    if (!/^[a-z0-9-]+$/.test(v.slug)) throw Error("Invalid slug");
    const category = yamaha.has(v.slug)
      ? "Yamaha"
      : v.kind === "car"
        ? "Cars"
        : "Motorcycles";
    entries.set(v.slug, {
      slug: v.slug,
      name: v.brand.toUpperCase() + " " + v.name,
      category,
      files: [],
    });
  }
  if (entries.size !== 105 || vehicles.length !== 105 || yamaha.size !== 65)
    throw Error("Expected the complete published catalogue and Yamaha archive");
  return entries;
}
const vehicles = await inventory();
const notes = await read(path.join(raw, "car-photos.json"), {});
const holds = await read(new URL("./review-holds.json", import.meta.url));
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
await fs.mkdir(review, { recursive: true });
await fs.mkdir(out, { recursive: true });
const all = [],
  unmatched = [];
async function walk(dir) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(file);
    if (!entry.isFile() || !/\.(avif|jpe?g|png|webp)$/i.test(entry.name))
      continue;
    const { name, ext } = path.parse(file);
    const stem = name
      .trim()
      .toLowerCase()
      .replace(/[\s_-]+/g, "-");
    const slug = vehicles.has(stem)
      ? stem
      : stem.replace(/-(?:0[2-9]|[1-9]\d)$/, "");
    const v = vehicles.get(slug);
    const data = await fs.readFile(file),
      digest = hash(data);
    const info = {
      file: entry.name,
      slug,
      primary: stem === slug,
      digest,
      bytes: data.length,
      rights: "pending",
      flags: [],
    };
    all.push(info);
    if (v) v.files.push(info);
    else unmatched.push(info);
    const note =
      notes[slug]?.file === path.relative(raw, file).split(path.sep).join("/")
        ? notes[slug]
        : null;
    info.reason =
      holds[digest] ||
      (note?.digest === digest && note.review) ||
      (!v ? "Unmatched filename" : "");
    try {
      const image = sharp(data, {
        failOn: "warning",
        limitInputPixels: 60000000,
      });
      const m = await image.metadata();
      const format =
        m.format === "heif" && m.compression === "av1" ? "avif" : m.format;
      if (!["jpeg", "png", "webp", "avif"].includes(format) || m.pages > 1)
        throw Error("Unsupported");
      info.format = format;
      if (ext.slice(1).toLowerCase().replace(/^jpg$/, "jpeg") !== format)
        info.flags.push("Extension mismatch");
      const { width: w, height: h } = m.autoOrient || m;
      info.width = w;
      info.height = h;
      if (w < 550 || h < 340) info.flags.push("Small source");
      if (w / h < 0.48 || w / h > 2.45) {
        info.flags.push("Extreme ratio");
        info.reason ||= "Check framing";
      }
      const max = 1600;
      const thumb = digest.slice(0, 24) + ".webp";
      const preview = await image
        .clone()
        .rotate()
        .resize({
          width: 480,
          height: 360,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 81 })
        .toBuffer();
      await fs.writeFile(path.join(review, thumb), preview);
      info.thumb = thumb;
      info.visual = hash(preview);
      const reuse =
        format === "webp" &&
        !m.exif &&
        !m.xmp &&
        !m.iptc &&
        !m.icc &&
        !m.comments?.length &&
        !m.orientation &&
        Math.max(w, h) <= max;
      const bytes = reuse
        ? data
        : await image
            .rotate()
            .resize({
              width: max,
              height: max,
              fit: "inside",
              withoutEnlargement: true,
            })
            .webp({ quality: 84, effort: 4 })
            .toBuffer();
      const metadata = await sharp(bytes).metadata();
      if (
        metadata.width > w ||
        metadata.height > h ||
        metadata.exif ||
        metadata.xmp
      )
        throw Error("Unsafe derivative");
      info.optimised = bytes.length;
      info.output = hash(bytes).slice(0, 24) + ".webp";
      info.image = {
        src: "/vehicle-preview/" + info.output,
        width: metadata.width,
        height: metadata.height,
        ratio: metadata.width / metadata.height,
        position: /^\d{1,3}% \d{1,3}%$/.test(note?.objectPosition)
          ? note.objectPosition
          : "50% 50%",
        fit: "contain",
        alt:
          (v?.name || slug) +
          " · supplied reference, exact trim and year unverified",
        source: "local",
        permission: "pending",
      };
      if (!info.reason) info.bytesOut = bytes;
    } catch {
      info.invalid = true;
      info.reason = data
        .subarray(0, 100)
        .toString()
        .toLowerCase()
        .includes("<!doctype html")
        ? "HTML page, not a photograph"
        : "Invalid or unsupported image";
    }
  }
}
for (const dir of ["cars", "motorcycles", "yamaha"])
  await walk(path.join(raw, dir));
const seen = new Map();
for (const f of all.filter((f) => f.visual)) {
  const prior = seen.get(f.visual);
  if (prior) {
    f.duplicate = true;
    f.reason = "Duplicate content";
    if (prior.slug !== f.slug) prior.reason = "Duplicate across vehicles";
  } else seen.set(f.visual, f);
}
const manifest = {},
  groups = {};
let used = 0,
  size = 0,
  source = 0;
for (const v of vehicles.values()) {
  const candidates = v.files.filter((f) => !f.reason);
  if (candidates.filter((f) => f.primary).length > 1)
    for (const f of candidates) f.reason = "Multiple primary candidates";
  const accepted = candidates
    .filter((f) => !f.reason)
    .sort(
      (a, b) =>
        Number(b.primary) - Number(a.primary) || a.file.localeCompare(b.file),
    );
  for (const f of accepted) {
    const destination = path.join(out, f.output);
    await fs.writeFile(destination, f.bytesOut);
    if (hash(await fs.readFile(destination)) !== hash(f.bytesOut))
      throw Error("Broken output");
    used++;
    size += f.optimised;
    source += f.bytes;
  }
  if (accepted.length) manifest[v.slug] = accepted.map((f) => f.image);
  v.status = accepted.length
    ? "Matched"
    : v.files.some((f) => !f.invalid)
      ? "Requires review"
      : "Missing";
  const counts = (groups[v.category] ??= { total: 0, matched: 0 });
  counts.total++;
  if (accepted.length) counts.matched++;
}
for (const f of all) delete f.bytesOut;
const rows = [
  ...vehicles.values(),
  ...unmatched.map((f) => ({
    category: "Unmatched",
    name: f.file,
    slug: f.slug,
    files: [f],
    status: "Requires review",
  })),
];
const references = new Set();
for (const { slug, status, files } of vehicles.values()) {
  const images = manifest[slug] ?? [];
  if ((status === "Matched") !== Boolean(images.length))
    throw Error("Invalid resolution for " + slug);
  for (const image of images) {
    if (references.has(image.src)) throw Error("Duplicate mapping for " + slug);
    references.add(image.src);
    const file = files.find((f) => !f.reason && f.image === image);
    if (
      !file ||
      image.src !== "/vehicle-preview/" + file.output ||
      !(image.width > 0 && image.height > 0)
    )
      throw Error("Broken reference for " + slug);
  }
}
if (references.size !== used) throw Error("Incomplete manifest");
const summary = {
  validated: vehicles.size,
  brokenReferences: 0,
  duplicateMappings: 0,
  groups,
  discovered: all.length,
  used,
  original: all.reduce((n, f) => n + f.bytes, 0),
  source,
  size,
  invalid: all.filter((f) => f.invalid).length,
  duplicates: all.filter((f) => f.duplicate).length,
  wrongExtensions: all.filter((f) => f.flags.includes("Extension mismatch"))
    .length,
  unmatched: unmatched.length,
  multiple: rows.filter((v) => v.files.length > 1).length,
  missing: rows.filter((v) => !v.files.length).length,
  review: rows.filter((v) => v.status === "Requires review").length,
};
const safe = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const cards = rows
  .map(
    (v) =>
      `<article data-filter="${safe(v.category + "|" + v.status)}"><small>${v.category} · ${v.status}</small><h2>${safe(v.name)}</h2>${v.files.map((f) => `${f.thumb ? '<img loading="lazy" src="' + f.thumb + '" alt="' + safe(v.name) + '">' : ""}<p>${safe(f.file)} · ${f.width || 0} × ${f.height || 0} · ${f.format || "invalid"}</p><b>${safe(f.reason || "Local preview")}</b> ${safe(f.flags.join(" · "))}`).join("") || "No file"}</article>`,
  )
  .join("");
const html = `<!doctype html><html lang="en"><meta charset=utf-8><meta name="viewport" content="width=device-width,initial-scale=1"><title>MOTORVERSE · Image review</title><style>body{background:#0c0d10;color:#eee;margin:3%;font:15px system-ui}header{position:sticky;top:0;padding:12px;background:#0c0d10}input,select{padding:10px;max-width:95%;font:inherit}main{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(min(290px,100%),1fr))}article{background:#191b20;border-radius:12px;padding:16px;overflow-wrap:anywhere}img{width:100%;height:235px;object-fit:contain;background:#121317}h2{font-size:18px}small,b{color:#ff907b}</style><h1>MOTORVERSE / Local review</h1><p>Rights pending for all supplied images. Matches indicate filename alignment, not verified trim or year.</p><header><input type=search aria-label="Search vehicles" placeholder="Vehicle or filename"><select aria-label="Filter"><option>All</option><option>Cars</option><option>Motorcycles</option><option>Yamaha</option><option>Matched</option><option>Missing</option><option>Requires review</option></select> <output></output></header><main>${cards}</main><script>function filter(){let n=0;for(let a of document.querySelectorAll("article")){let f=document.querySelector("select").value;a.hidden=!(f==="All"||a.dataset.filter.split("|").includes(f))||!a.textContent.toLowerCase().includes(document.querySelector("input").value.toLowerCase());if(!a.hidden)n++}document.querySelector("output").textContent=n+(n===1?" record":" records")}document.oninput=filter;document.onchange=filter;filter()</script></html>`;
await fs.writeFile(path.join(review, "index.html"), html);
await fs.writeFile(
  path.join(review, "inventory.json"),
  JSON.stringify({ summary, rows }, null, 2),
);
await fs.writeFile(path.join(out, "manifest.json"), JSON.stringify(manifest));
console.log(summary);
