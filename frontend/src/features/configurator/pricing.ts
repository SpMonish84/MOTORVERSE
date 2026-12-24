import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { request } from "@/services/catalog";
import { type Model, type Build, encode } from "./manifest";
const option = z.object({
  id: z.uuid(),
  group_key: z.string(),
  code: z.string(),
  delta_cents: z.number().int().nonnegative(),
});
const price = z.object({
  base_cents: z.number().int(),
  demo_price: z.literal(true),
  currency: z.literal("USD"),
  rules: z.array(z.string()),
});
const catalog = price.extend({
  id: z.uuid(),
  revision: z.literal(1),
  options: option.array(),
});
const result = price.extend({
  total_cents: z.number().int(),
  lines: option.array(),
});
export const money = (n?: number) =>
  n === undefined
    ? "Unavailable"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
      }).format(n / 100);
export function useQuote(m: Model, b: Build) {
  const options = useQuery({
    queryKey: ["concepts", m.slug],
    queryFn: ({ signal }) =>
      request(m.priceEndpoint, catalog, undefined, signal),
  });
  const spec = options.data;
  const quote = useQuery({
    queryKey: ["price", m.slug, encode(m, b)],
    enabled: !!spec,
    queryFn: ({ signal }) => {
      const ids = spec!.options
        .filter((o) => b[o.group_key] === o.code)
        .map((o) => o.id);
      if (ids.length !== Object.keys(m.groups).length)
        throw Error("Revision mismatch");
      return request(
        "configurations/preview",
        result,
        { vehicle_id: spec!.id, revision: spec!.revision, option_ids: ids },
        signal,
      );
    },
  });
  return { options, quote };
}
