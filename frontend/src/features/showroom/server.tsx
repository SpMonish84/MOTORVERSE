import { cache } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { machine, title } from "@/services/catalog";
import { route, type Kind } from "@/services/discovery";
import { metadataFor } from "../discovery/meta";
import Experience from "./Experience";
import { publicPhotos } from "./media";
import "./showroom.css";
export type Props = { params: Promise<{ slug: string }> };
import { archive } from "./archive";
const schema = z.object({
  archive: archive.nullable(),
  vehicle: machine.extend({ test_drive: z.boolean(), test_ride: z.boolean() }),
  sheets: z.array(
    z.object({
      market: z.string(),
      references: z
        .record(
          z.string(),
          z.object({
            source: z.url({ protocol: /^https$/ }),
            title: z.string(),
            checked: z.iso.date(),
          }),
        )
        .default({}),
      variant: z.string().nullable(),
      published: z.string().nullable(),
      conflict: z.string().nullable(),
      status: z.enum(["partial", "context"]),
      title: z.string(),
      source: z.url({ protocol: /^https$/ }),
      checked: z.iso.date(),
      year: z.number().nullable(),
      fields: z.record(z.string(), z.union([z.number(), z.string()])),
    }),
  ),
});
export type Data = z.infer<typeof schema>;
export type Sheet = Data["sheets"][number];
export const api = process.env.MOTORVERSE_API_ORIGIN || "http://127.0.0.1:8000";
const load = cache(async (kind: Kind, slug: string) => {
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) notFound();
  const res = await fetch(api + "/api/v1/showrooms/" + kind + "/" + slug, {
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
  }).catch(() => null);
  if (res?.status === 404) notFound();
  if (!res?.ok) return null;
  const result = schema.safeParse(await res.json().catch(() => null));
  if (!result.success) return null;
  if (result.data.vehicle.kind !== kind || result.data.vehicle.slug !== slug)
    notFound();
  return result.data;
});
export async function vehicleMetadata(kind: Kind, slug: string) {
  const data = await load(kind, slug);
  if (!data) return { title: "Showroom unavailable", robots: { index: false } };
  const name = title(data.vehicle),
    photo = publicPhotos[slug]?.[0];
  const meta = metadataFor(
    route(kind) + "/" + slug,
    name,
    "Explore " +
      name +
      " specifications, engineering references, ownership estimates and related " +
      (kind === "car" ? "cars" : "motorcycles") +
      ".",
  );
  if (photo && meta.openGraph && process.env.MOTORVERSE_SITE_ORIGIN)
    meta.openGraph.images = [
      new URL(photo.src, process.env.MOTORVERSE_SITE_ORIGIN).href,
    ];
  return meta;
}
export async function renderVehicle(kind: Kind, slug: string) {
  const data = await load(kind, slug);
  if (!data)
    return (
      <section className="notice">
        <h1>Showroom unavailable</h1>
        <p role="alert">
          We couldn’t retrieve this vehicle. Check your connection and try
          again.
        </p>
        <a href={route(kind) + "/" + slug}>Try again</a> ·{" "}
        <Link href={route(kind)}>Catalogue</Link>
      </section>
    );
  const info = {
    "@context": "https://schema.org",
    "@type": kind === "car" ? "Car" : "Motorcycle",
    name: title(data.vehicle),
    brand: data.vehicle.brand,
    url: route(kind) + "/" + slug,
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(info).replaceAll("<", "\\u003c"),
        }}
      />
      <Experience key={slug} data={data} />
    </>
  );
}
