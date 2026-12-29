const local: Record<string, string> = JSON.parse(
  process.env.NEXT_PUBLIC_HOME_MEDIA || "{}",
);
export const media = (stem: string, fallback = "") => local[stem] || fallback;
export const discovery = [
  media(
    "dodge-charger",
    media("dodge-challenger", "/images/engineering/hellcat.webp"),
  ),
  media("rossi-yamaha-r1", "/images/heritage/vr46.webp"),
];
