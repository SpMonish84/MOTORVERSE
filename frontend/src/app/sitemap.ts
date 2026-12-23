import type { MetadataRoute } from "next";
import { page } from "@/services/catalog";
import { href } from "@/services/discovery";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = process.env.MOTORVERSE_SITE_ORIGIN || "http://localhost:3000";
  const paths = new Set(["/", "/cars", "/motorcycles", "/discover"]);
  for (let i = 1; i <= 10000; i++) {
    const res = await fetch(
      (process.env.MOTORVERSE_API_ORIGIN || "http://127.0.0.1:8000") +
        "/api/v1/vehicles?size=48&page=" +
        i,
      { cache: "no-store", signal: AbortSignal.timeout(6000) },
    );
    if (!res.ok) throw Error("Catalogue unavailable");
    const list = page.parse(await res.json());
    list.items.forEach((v) => paths.add(href(v)));
    if (!list.items.length || i * 48 >= list.total) break;
  }
  return Array.from(paths, (path) => ({ url: new URL(path, site).href }));
}
