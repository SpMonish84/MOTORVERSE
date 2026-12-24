import { z } from "zod";
export const paints: Record<string, string> = {
  "Racing Red": "#ed2533",
  "Racing Blue": "#164fe5",
  "Midnight Black": "#171a22",
  "Pearl White": "#e3e6e9",
  "Graphite Silver": "#818895",
  "Heritage Yellow": "#ffba08",
};
export const environments = ["Midnight Studio", "Pure White", "Race Garage"];
export const levels = ["Auto", "High", "Medium", "Low", "Static"];
export const views = [
  "Front three-quarter",
  "Rear three-quarter",
  "Front",
  "Rear",
  "Left",
  "Right",
  "Top",
  "Wheel",
];
const common: Record<string, string[]> = {
  paint: [
    "Racing Red",
    "Racing Blue",
    "Midnight Black",
    "Pearl White",
    "Graphite Silver",
    "Heritage Yellow",
  ],
  finish: ["Gloss", "Matte", "Metallic", "Satin", "Carbon weave"],
  wheels: ["Five spoke", "Turbine"],
  rim: ["Titanium", "Bronze", "Black"],
  brakes: ["Red", "Yellow", "Silver"],
  glass: ["Smoke", "Clear"],
  seat: ["Charcoal", "Cognac"],
  mirrors: ["Body", "Black"],
  lights: ["On", "Off"],
};
const extras: Record<string, string[]>[] = [
  { exhaust: ["Brushed", "Short black"], guard: ["Body", "Black"] },
  { roof: ["Body", "Black"], wing: ["Clean", "Track"] },
];
export const slugs = ["r-sport", "gt"] as const;
export type Slug = (typeof slugs)[number];
export type Build = Record<string, string>;
export function manifest(slug: Slug) {
  const bike = slug === "r-sport";
  const groups = { ...common, ...extras[bike ? 0 : 1] };
  return {
    slug,
    bike,
    name: bike ? "R-Sport" : "GT",
    license: "MOTORVERSE original",
    source: "procedural-v1",
    modelUrl: null,
    mobileUrl: null,
    textureUrls: [],
    priceEndpoint: "configurations/concepts/" + slug,
    materials: Object.keys(groups).filter((k) => k !== "finish"),
    wheelSets: ["wheels", "turbine"],
    fallback: "illustration",
    scale: 1,
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    preview: "Inline side illustration",
    groups,
    views: [...views, ...(bike ? ["Engine", "Cockpit"] : [])],
    environments,
    accessory: bike ? "exhaust" : "wing",
    defaults: Object.fromEntries(
      Object.entries(groups).map(([k, a]) => [k, a[0]]),
    ) as Build,
  };
}
export type Model = ReturnType<typeof manifest>;
export function conflict(m: Model, b: Build) {
  return b.wheels !== "Turbine" && b[m.accessory] !== m.defaults[m.accessory]
    ? b[m.accessory] + " requires Turbine wheels."
    : "";
}
export function encode(m: Model, b: Build) {
  return (
    "1." +
    Object.entries(m.groups)
      .map(([k, opts]) => opts.indexOf(b[k]))
      .join("")
  );
}
export function decode(m: Model, value: string): Build | null {
  if (
    !/^1\.\d+$/.test(value) ||
    value.length !== Object.keys(m.groups).length + 2
  )
    return null;
  const b = Object.fromEntries(
    Object.entries(m.groups).map(([k, a], i) => [k, a[Number(value[i + 2])]]),
  );
  return Object.values(b).every(Boolean) && !conflict(m, b) ? b : null;
}
export const saved = z
  .array(
    z.object({
      name: z.string().trim().min(1).max(48),
      slug: z.enum(slugs),
      code: z.string().max(32),
    }),
  )
  .max(32);
export type Saves = z.infer<typeof saved>;
export function readGarage(raw: string | null): Saves {
  try {
    return saved
      .parse(JSON.parse(raw || "[]"))
      .filter((s) => decode(manifest(s.slug), s.code));
  } catch {
    return [];
  }
}
export const garageKey = "mv-builds-1";
export function validate(m: Model, nodes: Set<string>) {
  const expected = Object.keys(m.groups).map((k) =>
    k === "finish" ? "paint" : k,
  );
  return [
    ...new Set(expected.filter((k) => !nodes.has(k) || !m.groups[k]?.length)),
    ...m.wheelSets.filter((k) => !nodes.has(k)),
    ...(m.modelUrl || m.mobileUrl || m.textureUrls.length
      ? ["Untrusted asset reference"]
      : []),
    ...(conflict(m, m.defaults) ? ["Incompatible defaults"] : []),
  ];
}
export type Timeline = { past: Build[]; now: Build; future: Build[] };
export function move(s: Timeline, action: Build | "undo" | "redo"): Timeline {
  if (action === "undo")
    return s.past.length
      ? {
          past: s.past.slice(0, -1),
          now: s.past.at(-1)!,
          future: [s.now, ...s.future],
        }
      : s;
  if (action === "redo")
    return s.future.length
      ? {
          past: [...s.past, s.now],
          now: s.future[0],
          future: s.future.slice(1),
        }
      : s;
  return { past: [...s.past.slice(-39), s.now], now: action, future: [] };
}
