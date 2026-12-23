import type { Metadata } from "next";
export function metadataFor(
  path: string,
  title: string,
  description: string,
  filtered = false,
): Metadata {
  const site = process.env.MOTORVERSE_SITE_ORIGIN;
  const url = site ? new URL(path, site).href : path;
  return {
    title: title + " | MOTORVERSE",
    description,
    alternates: { canonical: url },
    robots: filtered ? { index: false, follow: true } : undefined,
    openGraph: {
      type: "website",
      title,
      description,
      url,
      ...(site
        ? {
            images: [
              new URL("/images/backgrounds/opengraph-image.jpg", site).href,
            ],
          }
        : {}),
    },
  };
}
