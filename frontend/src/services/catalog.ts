import { z } from "zod";
const machine = z.object({
  id: z.uuid(),
  name: z.string(),
  brand: z.string(),
  slug: z.string(),
  kind: z.enum(["car", "bike"]),
  category: z.string(),
  model_year: z.number().nullable(),
  competition_only: z.boolean(),
  verification: z.string(),
  source_url: z.url().nullable(),
});
export type Machine = z.infer<typeof machine>;
export const title = (v: Machine) =>
  `${({ bmw: "BMW", ktm: "KTM", "mercedes-amg": "Mercedes-AMG" } as Record<string, string>)[v.brand] || v.brand[0].toUpperCase() + v.brand.slice(1).replaceAll("-", " ")} ${v.name}`;
const page = z.object({ items: z.array(machine), total: z.number() });
const comparison = z.object({
  vehicles: z.array(machine),
  rows: z.array(
    z.object({
      key: z.string(),
      values: z.array(z.union([z.number(), z.string(), z.null()])),
      unit: z.string().nullable(),
      comparable: z.boolean(),
    }),
  ),
});
export type Comparison = z.infer<typeof comparison>;
async function request<T>(
  path: string,
  schema: z.ZodType<T>,
  body?: unknown,
): Promise<T> {
  const res = await fetch("/api/v1/" + path, {
    signal: AbortSignal.timeout(6500),
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  if (!res.ok) throw new Error("Catalogue request failed");
  return schema.parse(await res.json());
}
export async function catalogue() {
  const [list, featured] = await Promise.all([
    request("vehicles?size=48", page),
    request("vehicles/featured", page),
  ]);
  const items = [...list.items];
  for (let i = 2; items.length < list.total; i++) {
    const next = await request("vehicles?size=48&page=" + i, page);
    if (!next.items.length) break;
    items.push(...next.items);
  }
  return { items, featured: featured.items };
}
export const compare = (ids: string[]) =>
  request("compare", comparison, { ids });
export const specifications = (slug: string) =>
  request(
    "vehicles/" + encodeURIComponent(slug) + "/specifications",
    z.object({
      power_kw: z.number().nullable(),
      top_kmh: z.number().nullable(),
      zero_100_s: z.number().nullable(),
      displacement_cc: z.number().nullable(),
    }),
  );
