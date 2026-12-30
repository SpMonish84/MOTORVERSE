import { photos, publicPhotos } from "../showroom/media";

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
