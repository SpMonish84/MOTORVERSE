import { photos, publicPhotos } from "../showroom/media";

type Asset =
  | { status: "missing" }
  | {
      status: "approved";
      src: `/models/${string}.glb`;
      credit: string;
      licence: string;
    };
export const models: Record<string, Asset> = {
  "porsche-911-gt3-rs": { status: "missing" },
  "ferrari-296-gtb": { status: "missing" },
  "lamborghini-revuelto": { status: "missing" },
  "yamaha-r1m-2015": { status: "missing" },
  "yamaha-r1m-2020": { status: "missing" },
  "yamaha-r1m-2025": { status: "missing" },
  "kawasaki-ninja-h2r": { status: "missing" },
  "bmw-s-1000-rr": { status: "missing" },
};

// Observed photo views, never a paint catalogue or generated recolour.
const captions: Record<string, string[]> = {
  "yamaha-r15-v2": ["Grey / front quarter", "Red / profile", "Blue / front"],
  "ferrari-296-gtb": ["Red / profile", "Yellow / rear detail"],
  "bmw-s-1000-rr": ["Track / front quarter", "Blue / fairing detail"],
};
export function gallery(slug: string) {
  const local = (photos[slug] ?? []).filter((p) => p.preview);
  const archive = (publicPhotos[slug] ?? []).filter(
    (p) => !p.alt.includes("artist render"),
  );
  return [...local, ...archive].map((p, i) => ({
    ...p,
    label:
      captions[slug]?.[i + (local.length ? 0 : 1)] ??
      (p.preview ? "Catalogue view" : p.alt),
  }));
}
