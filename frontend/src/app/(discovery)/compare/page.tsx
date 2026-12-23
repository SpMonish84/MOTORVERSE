import { z } from "zod";
import { entry } from "@/features/showroom/entry";
import Studio from "@/features/showroom/Studio";
export const metadata = {
  title: "Compare vehicles | MOTORVERSE",
  description:
    "Review two to four vehicles side by side with dated specification sources, unit conversion and private ownership estimates.",
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string | string[] }>;
}) {
  const { ids } = await searchParams;
  if (typeof ids === "string" && ids.length <= 147) {
    const list = z
      .array(z.uuid())
      .min(2)
      .max(4)
      .refine((v) => new Set(v).size === v.length)
      .safeParse(ids.split(","));
    if (list.success) {
      const api = process.env.MOTORVERSE_API_ORIGIN || "http://127.0.0.1:8000";
      const res = await fetch(api + "/api/v1/compare/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: list.data }),
        cache: "no-store",
        signal: AbortSignal.timeout(6000),
      }).catch(() => null);
      if (res?.ok) {
        const parsed = entry
          .array()
          .safeParse(await res.json().catch(() => null));
        if (parsed.success) return <Studio initial={parsed.data} />;
      }
    }
  }
  return <Studio />;
}
