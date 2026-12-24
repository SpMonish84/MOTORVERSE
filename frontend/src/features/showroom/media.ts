import { credits, photoIds, photoSrc } from "./archive";
export type Preview = {
  src: string;
  alt: string;
  width: number;
  height: number;
  ratio: number;
  position: string;
  fit: "contain";
  source: "local";
  permission: "pending";
};
export type Photo = {
  src: string;
  credit: string;
  alt: string;
  group: string;
  preview?: Preview;
  fallback?: Photo;
};
const photo = (id: string, credit: string, alt: string, group: string) => ({
  src: "/images/catalogue/" + id + ".webp",
  credit,
  alt,
  group,
});
export const publicPhotos: Record<string, Photo[]> = {
  ...Object.fromEntries(
    Object.entries(photoIds).map(([slug, ids]) => [
      slug,
      ids.map((id) => ({
        src: photoSrc(id),
        alt: credits[id][0],
        credit: credits[id][1],
        group: "Archive",
      })),
    ]),
  ),
  "porsche-911-gt3-rs": [
    photo(
      "eUDs6kqCxig",
      "Cash Macanaya",
      "White Porsche 911 GT3 RS · artist render",
      "Exterior",
    ),
  ],
  "bmw-s-1000-rr": [
    photo(
      "QrAHF1MMsW0",
      "Cameron Cho",
      "Blue BMW S 1000 RR front fairing · year unconfirmed",
      "Details",
    ),
  ],
  "ferrari-296-gtb": [
    photo(
      "HLWuzJQES8A",
      "Mathew Antony",
      "Ferrari 296 GTB rear · year unconfirmed",
      "Exterior",
    ),
  ],
};

const supplied: Record<string, Preview[]> = JSON.parse(
  process.env.NEXT_PUBLIC_VEHICLE_PREVIEW || "{}",
);
export const photos: Record<string, Photo[]> = { ...publicPhotos };
for (const [slug, items] of Object.entries(supplied)) {
  if (items.length)
    photos[slug] = items.map((preview, i) => ({
      src: preview.src,
      alt: preview.alt,
      group: "Local reference",
      credit: "Rights pending",
      preview,
      fallback: publicPhotos[slug]?.[i] ?? publicPhotos[slug]?.[0],
    }));
}
