import { notFound } from "next/navigation";
import { api } from "./server";
import Heritage from "./Heritage";
import { z } from "zod";
import { archive } from "./archive";
import { machine } from "@/services/catalog";
export const card = z.object({
  archive,
  vehicle: machine,
  power: z.number().nullable(),
});
export type Card = z.infer<typeof card>;
export type Filters = Promise<Record<string, string | string[] | undefined>>;
export async function collection(
  code: string,
  searchParams: Filters,
  dynamic = false,
) {
  if (
    dynamic &&
    ![
      "r-series",
      "r15",
      "r1",
      "r3",
      "r25",
      "r6",
      "r7",
      "r9",
      "r125",
      "m1",
      "special-editions",
      "racing",
    ].includes(code)
  )
    notFound();
  const family = ["rossi", "motogp"].includes(code)
    ? "m1"
    : /^[rm]\d+$/.test(code)
      ? code
      : "";
  // Resolve request filters first so a build without the API cannot
  // prerender and cache an outage as the public collection.
  const filters = await searchParams;
  const res = await fetch(
    api + "/api/v1/heritage/yamaha" + (family ? "?family=" + family : ""),
    {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(6500),
    },
  ).catch(() => null);
  if (!res?.ok)
    return <p role="alert">Archive unavailable. Reload to retry.</p>;
  const data = card
    .array()
    .parse(await res.json())
    .filter(
      ({ archive: a }) =>
        a &&
        (code !== "special-editions" || a.editions.length) &&
        (code !== "racing" || a.classification !== "Production"),
    );

  const special = code === "special-editions",
    params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters))
    if (typeof value === "string") params.set(key, value);
  const list = data
    .filter(
      ({ archive: a }) =>
        a &&
        (code === "yamaha" ||
          (code === "r-series" && a.family !== "M1") ||
          (special && a.editions.length) ||
          (code === "racing" && a.classification !== "Production") ||
          a.family ===
            (["rossi", "motogp"].includes(code) ? "M1" : code.toUpperCase())),
    )
    .sort((x, y) => x.archive!.year - y.archive!.year);
  const facets = [
    "family",
    "market",
    "generation",
    "year",
    "classification",
    "status",
  ] as const;
  const results = list.filter(
    ({ archive: a }) =>
      a &&
      facets.every((k) => !params.get(k) || String(a[k]) === params.get(k)) &&
      (!params.get("edition") ||
        a.editions.some((e) => e.id === params.get("edition"))) &&
      (!params.get("colour") ||
        [...(a.colours || []), ...a.editions.map((e) => e.colour)].includes(
          params.get("colour")!,
        )),
  );

  const choices: Record<string, string[]> = {};
  for (const k of [...facets, "colour" as const, "edition" as const]) {
    choices[k] = [
      ...new Set(
        list
          .filter(
            ({ archive: a }) =>
              k === "family" ||
              !params.get("family") ||
              params.get("family") === a?.family,
          )
          .flatMap(({ archive: a }) =>
            k === "colour"
              ? [...(a!.colours || []), ...a!.editions.map((e) => e.colour)]
              : k === "edition"
                ? a!.editions.map((e) => e.id)
                : [String(a![k])],
          ),
      ),
    ].sort();
  }
  const limit = Math.min(100, Math.max(12, Number(params.get("limit")) || 12));
  return (
    <Heritage
      code={code}
      choices={choices}
      results={results.slice(0, limit)}
      total={results.length}
    />
  );
}
