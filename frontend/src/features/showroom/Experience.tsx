"use client";
import { ModelName } from "@/components/ModelName";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { remember, usePrefs } from "@/stores/preferences";
import { request, title } from "@/services/catalog";
import { route, label, price, matches } from "@/services/discovery";
import { Card, Controls, Failure, Loading } from "../discovery/Shared";
import type { Data } from "./server";
import Ownership from "./Ownership";
import { Lab, Specs, display, field, citation } from "./Specifications";
import Practical from "./Practical";
import Engineering from "./Engineering";
import { photos } from "./media";
import { Gallery } from "./InteractiveMedia";
export default function Experience({ data }: { data: Data }) {
  const { vehicle: v, sheets } = data,
    bike = v.kind === "bike",
    name = title(v),
    group = bike ? "Motorcycles" : "Cars";
  const [message, set] = useState(""),
    [imperial, change] = useState(false);
  const low = usePrefs((s) => s.low);
  useEffect(() => remember(v.id), [v.id]);
  useEffect(() => {
    if (!location.hash) {
      window.scrollTo({ top: 0, behavior: "instant" });
      const topFrame = requestAnimationFrame(() => {
        if (!location.hash) window.scrollTo({ top: 0, behavior: "instant" });
      });
      return () => cancelAnimationFrame(topFrame);
    }
    if (location.hash !== "#specifications") return;
    const frame = requestAnimationFrame(() => {
      if (location.hash === "#specifications")
        document
          .getElementById("specifications")
          ?.scrollIntoView({ block: "start", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [v.id]);
  const other = useQuery({
    queryKey: ["similar", v.slug],
    queryFn: ({ signal }) =>
      request("vehicles/" + v.slug + "/similar", matches, undefined, signal),
  });
  async function share() {
    const url = location.origin + location.pathname;
    try {
      if (navigator.share) {
        await navigator.share({ title: name, url });
        return;
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(url);
      set("Link copied");
    } catch {
      set(url);
    }
  }
  const units = { bike, sheets, imperial, toggle: () => change(!imperial) };
  const keys = [
    "power_kw",
    "limited_kmh",
    "output_claim",
    "team",
    "electronics",
    "availability",
    "aerodynamics",
    "front_suspension",
    "vva",
    "fuel_delivery",
    "instrumentation",
    "traction_control",
    "torque_nm",
    "zero_100_s",
    "top_kmh",
    "displacement_cc",
    "engine_configuration",
    "kerb_kg",
    "seat_height_mm",
    "battery_kwh",
    "range_km",
    "charge_min",
    "din_kg",
    "dry_kg",
    "wet_no_fuel_kg",
    "gears",
  ];
  return (
    <article className="vehicle">
      <div className="detailHead">
        <div className="heroGrid">
          <div className="headline">
            <nav aria-label="Breadcrumb">
              <Link href="/">Home</Link> /{" "}
              <Link href={route(v.kind)}>{group}</Link> / {label(v.brand)}
            </nav>
            <small>
              {label(v.brand)} · {label(v.category)}{" "}
              {v.model_year
                ? (data.archive ? " · Reference " : " · MY ") + v.model_year
                : ""}
            </small>
            <h1>
              <ModelName text={v.name} />
            </h1>
            {v.brand === "yamaha" && (
              <Link
                href={
                  "/brands/yamaha/" + (data.archive?.family.toLowerCase() ?? "")
                }
              >
                Explore Yamaha heritage →
              </Link>
            )}
            {data.archive && (
              <>
                <p>{data.archive.story}</p>
                <a href={data.archive.source}>Release evidence</a> ·{" "}
                <a href="/images/heritage/CREDITS.md">
                  Photo credits and licences
                </a>
                {data.archive.editions.map((e) => (
                  <p key={e.id}>
                    <Link
                      href={"/brands/yamaha/special-editions?edition=" + e.id}
                    >
                      {e.year} · {e.name}
                    </Link>
                  </p>
                ))}
              </>
            )}
            {v.variant && v.variant !== v.name && <p>{v.variant}</p>}
            {v.slug.startsWith("demo-") && (
              <p>Generic demo vehicle. Class rules only.</p>
            )}
            {data.archive?.colours?.length ? (
              <p>Colours / {data.archive.colours.join(", ")}</p>
            ) : null}
            {data.archive?.launch && <p>At launch / {data.archive.launch}</p>}
            <p>
              {v.competition_only
                ? "Competition only"
                : v.road_legal
                  ? "Road eligible · demonstration"
                  : "Road classification unconfirmed"}
            </p>
            <p>{price(v) || "Market price unavailable"}</p>
            <a href="#performance">Explore specifications ↓</a>
          </div>
          <Gallery key={v.slug} items={photos[v.slug] || []} low={low} />
        </div>
        <div className="actions">
          <Controls v={v} />
          {(v.test_drive || v.test_ride) && (
            <Link href={"/book/" + v.slug}>
              Book Test {bike ? "Ride" : "Drive"}
            </Link>
          )}
          <Link href={"/configurator/" + (bike ? "r-sport" : "gt")}>
            Build a {bike ? "R-Sport" : "GT"} concept
          </Link>
          <button onClick={share}>Share</button>
          <a href="#similar">Similar ↓</a>
          {!v.competition_only && <a href="#ownership">Costs</a>}
          <a href="#specifications">Specs</a>
          {message && (
            <output>
              {message}{" "}
              <button
                aria-label="Dismiss share message"
                onClick={() => set("")}
              >
                ×
              </button>
            </output>
          )}
        </div>
        <div className="overview" id="performance">
          <small>
            01 / Performance ·{" "}
            {sheets.some((s) => s.status === "partial")
              ? "Partial evidence"
              : "Research pending"}
          </small>
          {sheets.some((s) => s.status === "partial") ? (
            sheets.map((s) => (
              <div key={s.source}>
                <p>
                  {citation(s)}
                  {s.title.includes("296 GTB")
                    ? " · Qualify mode system power"
                    : ""}
                </p>
                <dl>
                  {keys
                    .filter((k) => s.fields[k] != null)
                    .map((k) => (
                      <div key={k}>
                        <dt>{field(k)}</dt>
                        <dd>{display(k, s.fields[k])}</dd>
                      </div>
                    ))}
                </dl>
              </div>
            ))
          ) : (
            <p>
              Verified performance figures are unavailable for this variant.
            </p>
          )}
        </div>
      </div>
      <Engineering sheets={sheets} />
      <Lab {...units} />
      <Practical bike={bike} sheets={sheets} />
      {!v.competition_only && <Ownership />}
      <Specs {...units} competition={v.competition_only} />
      <section id="similar">
        <small>07 / Explore</small>
        <h2>Similar machines</h2>
        {other.error ? (
          <Failure retry={other.refetch} />
        ) : !other.data ? (
          <Loading />
        ) : other.data.length ? (
          <div className="machines">
            {other.data.map((r) => (
              <Card key={r.vehicle.id} v={r.vehicle} reasons={r.reasons} />
            ))}
          </div>
        ) : (
          <p>No matching alternatives with compatible eligibility.</p>
        )}
      </section>
    </article>
  );
}
