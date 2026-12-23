import { z } from "zod";
import { machine, request, page, type Machine } from "./catalog";
export type Kind = "car" | "bike";
export const route = (kind: Kind) =>
  kind === "car" ? "/cars" : "/motorcycles";
export const href = (v: Machine) => route(v.kind) + "/" + v.slug;
export const label = (s: string) =>
  (
    ({
      motogp: "MotoGP",
      worldsbk: "WorldSBK",
      bmw: "BMW",
      ktm: "KTM",
      "mercedes-amg": "Mercedes-AMG",
    }) as Record<string, string>
  )[s] || s.replaceAll("-", " ").replace(/\b\w/g, (c) => c.toUpperCase());
export const facets = z.object({
  total: z.number(),
  choices: z.record(z.string(), z.array(z.string())),
  ranges: z.record(z.string(), z.tuple([z.number(), z.number()])),
});
export type Facets = z.infer<typeof facets>;
export const matches = z.array(
  z.object({ vehicle: machine, reasons: z.array(z.string()) }),
);
export const listing = (kind: Kind, query: string, signal: AbortSignal) =>
  request("vehicles?kind=" + kind + "&" + query, page, undefined, signal);
export const getFacets = (kind: Kind, signal: AbortSignal) =>
  request("discovery/facets?kind=" + kind, facets, undefined, signal);
export const selection = (ids: string[], signal: AbortSignal) =>
  request("discovery/selection", machine.array(), { ids }, signal);
export const price = (v: Machine) =>
  v.base_cents !== null && v.currency === "USD"
    ? new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
      }).format(v.base_cents / 100) + (v.demo_price ? " · Demo USD" : " USD")
    : null;
