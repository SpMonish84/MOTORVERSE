"use client";
import { VehiclePhoto } from "../showroom/VehiclePhoto";
import { ModelName } from "@/components/ModelName";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Search,
  LayoutGrid,
  List,
  SlidersHorizontal,
  X,
  ArrowDown,
  ArrowRight,
} from "lucide-react";
import { motion } from "motion/react";
import {
  type Kind,
  route,
  label,
  getFacets,
  listing,
  type Facets,
  href,
} from "@/services/discovery";
import { title } from "@/services/catalog";
import { Pending } from "@/components/Pending";
import { Card, Failure, Loading } from "./Shared";
import { usePrefs } from "@/stores/preferences";

type Change = (updates: Record<string, string>, scroll?: boolean) => void;
const sorts: Record<string, string> = {
  recommended: "Recommended",
  price: "Price · low first",
  "-price": "Price · high first",
  power: "Power · low first",
  "-power": "Power · high first",
  year: "Oldest year",
  "-year": "Newest year",
  brand: "Manufacturer A–Z",
  name: "Model A–Z",
  acceleration: "Quickest 0–100",
};
const fields: Record<string, string> = {
  brand: "Manufacturer",
  category: "Category",
  model: "Model",
  year: "Model year",
  fuel: "Fuel",
  transmission: "Transmission",
  sourced: "Specification evidence",
  q: "Search",
  use: "Classification",
};
const units: Record<string, string> = {
  power: "Power (kW)",
  cc: "Displacement (cc)",
  cents: "Demo price (USD)",
  acceleration: "0–100 km/h (s)",
};
const sizes = ["12", "24", "48"];
function Drawer({
  meta,
  p,
  apply,
  reset,
}: {
  meta: Facets;
  p: URLSearchParams;
  apply: Change;
  reset: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, set] = useState("");
  const options = {
    ...meta.choices,
    sourced: ["true", "false"],
    use: ["road", "track"],
  };
  return (
    <>
      <button
        className="filterOpen"
        onClick={(event) => {
          // WebKit may leave pointer-activated buttons unfocused.
          event.currentTarget.focus({ preventScroll: true });
          set("");
          dialog.current?.showModal();
        }}
      >
        <SlidersHorizontal size={18} /> Filters
      </button>
      <dialog ref={dialog} aria-label="Vehicle filters">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const updates: Record<string, string> = {};
            for (const [k, v] of form.entries()) updates[k] = String(v);
            for (const metric of Object.keys(meta.ranges)) {
              const lo = "min_" + metric,
                hi = "max_" + metric;
              if (
                updates[lo] &&
                updates[hi] &&
                Number(updates[lo]) > Number(updates[hi])
              ) {
                set("Minimum cannot exceed maximum.");
                return;
              }
              if (metric === "cents")
                for (const k of [lo, hi])
                  if (updates[k])
                    updates[k] = String(Math.round(Number(updates[k]) * 100));
            }
            const use = updates.use;
            delete updates.use;
            updates.road_legal = use === "road" ? "true" : "";
            updates.track = use === "track" ? "true" : "";
            dialog.current?.close();
            apply(updates);
          }}
        >
          <div className="between">
            <h2>Filters</h2>
            <button
              type="button"
              aria-label="Close filters"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          {Object.entries(options).map(
            ([key, values]) =>
              values.length > 0 && (
                <label key={key}>
                  {fields[key]}
                  <select
                    aria-label={fields[key]}
                    name={key}
                    defaultValue={
                      key === "use"
                        ? p.has("track")
                          ? "track"
                          : p.has("road_legal")
                            ? "road"
                            : ""
                        : p.get(key) || ""
                    }
                  >
                    <option value="">Any</option>
                    {values.map((x) => (
                      <option key={x} value={x}>
                        {key === "sourced"
                          ? x === "true"
                            ? "Has sourced fields"
                            : "Awaiting evidence"
                          : x === "track"
                            ? "Track only"
                            : x === "road"
                              ? "Confirmed road"
                              : label(x)}
                      </option>
                    ))}
                  </select>
                </label>
              ),
          )}
          {Object.entries(meta.ranges).map(([key, range]) => {
            const scale = key === "cents" ? 100 : 1;
            return (
              <fieldset key={key}>
                <legend>
                  {units[key]} · {range[0] / scale}–{range[1] / scale}
                </legend>
                <div className="between">
                  {["min", "max"].map((bound) => {
                    const k = bound + "_" + key;
                    return (
                      <input
                        key={k}
                        name={k}
                        type="number"
                        min="0"
                        step={key === "cents" ? "0.01" : "any"}
                        aria-label={bound + " " + units[key]}
                        placeholder={label(bound)}
                        defaultValue={p.has(k) ? Number(p.get(k)) / scale : ""}
                      />
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
          <div className="drawerActions">
            {error && <p role="alert">{error}</p>}
            <button
              type="button"
              onClick={() => {
                dialog.current?.close();
                reset();
              }}
            >
              Reset all
            </button>
            <button className="cta">Apply filters</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
function SearchBox({
  kind,
  value,
  change,
}: {
  kind: Kind;
  value: string;
  change: Change;
}) {
  const router = useRouter();
  const { searches, update } = usePrefs();
  const [raw, set] = useState(value),
    [term, setTerm] = useState(value),
    [active, focus] = useState(false),
    [index, highlight] = useState(-1);
  const clean = raw.trim().replace(/\s+/g, " ");
  useEffect(() => {
    const id = setTimeout(() => setTerm(clean), 300);
    return () => clearTimeout(id);
  }, [clean]);
  const suggestions = useQuery({
    queryKey: ["suggest", kind, term],
    enabled: active && !!term && term === clean,
    queryFn: ({ signal }) =>
      listing(kind, "size=5&q=" + encodeURIComponent(term), signal),
  });
  const items = clean
    ? term === clean
      ? (suggestions.data?.items.map(title) ?? [])
      : []
    : searches;
  function selectResult(i: number) {
    const vehicle =
      clean && term === clean ? suggestions.data?.items[i] : undefined;
    if (vehicle) {
      focus(false);
      router.push(href(vehicle));
      return;
    }
    find(items[i] || clean);
  }
  function find(s: string) {
    focus(false);
    set(s);
    if (s)
      update({ searches: [s, ...searches.filter((x) => x !== s)].slice(0, 5) });
    change({ q: s });
  }
  return (
    <form
      role="search"
      className="lookup"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) focus(false);
      }}
      onSubmit={(e) => {
        e.preventDefault();
        selectResult(index);
      }}
    >
      <button aria-label="Submit search">
        <Search size={19} />
      </button>
      <input
        type="search"
        aria-label="Search vehicles"
        role="combobox"
        aria-controls="suggestions"
        aria-autocomplete="list"
        aria-expanded={active && !!(clean || items.length)}
        aria-activedescendant={
          active && items[index] ? "option" + index : undefined
        }
        placeholder="Search machines"
        value={raw}
        maxLength={80}
        onFocus={() => focus(true)}
        onChange={(e) => {
          set(e.target.value);
          highlight(-1);
          focus(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            focus(false);
          }
          if (items.length && ["ArrowDown", "ArrowUp"].includes(e.key)) {
            e.preventDefault();
            focus(true);
            highlight(
              (index +
                (e.key === "ArrowDown" ? 1 : items.length - 1) +
                items.length) %
                items.length,
            );
          }
        }}
      />
      <div className="suggest" hidden={!active || (!clean && !items.length)}>
        <div role="listbox" id="suggestions" aria-label="Search suggestions">
          {items.map((x, i) => (
            <button
              type="button"
              key={x + i}
              role="option"
              id={"option" + i}
              aria-selected={index === i}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => selectResult(i)}
            >
              <span>
                {clean && (
                  <VehiclePhoto slug={suggestions.data?.items[i]?.slug} />
                )}
                <ModelName text={x} />
              </span>
            </button>
          ))}
        </div>
        {!clean && (
          <button type="button" onClick={() => update({ searches: [] })}>
            Clear recent searches
          </button>
        )}
        {clean &&
          !items.length &&
          (term !== clean || suggestions.isFetching ? (
            <Pending local label="Searching" />
          ) : (
            <p role="status">
              {suggestions.error
                ? "Search unavailable"
                : "No suggestions. Try a shorter name."}
            </p>
          ))}
      </div>
    </form>
  );
}
function chip(key: string, value: string) {
  if (key === "track") return "Track only";
  if (key === "road_legal") return "Road eligible";
  if (key === "sourced")
    return value === "true" ? "Has sources" : "Pending sources";
  const [bound, metric] = key.split("_");
  if (Object.hasOwn(units, metric))
    return (
      label(bound) +
      " " +
      units[metric] +
      " " +
      (metric === "cents" ? Number(value) / 100 : value)
    );
  return (Object.hasOwn(fields, key) ? fields[key] : key) + " · " + value;
}
export default function Catalogue({ kind }: { kind: Kind }) {
  const search = useSearchParams(),
    p = new URLSearchParams(search.toString());
  const { list, update, ready, low } = usePrefs();
  const meta = useQuery({
    queryKey: ["facets", kind],
    queryFn: ({ signal }) => getFacets(kind, signal),
  });
  const car = kind === "car",
    name = car ? "Cars" : "Motorcycles";
  const filters = Array.from(p.entries()).filter(
    ([k]) => !["page", "size", "sort"].includes(k),
  );
  const sort = p.get("sort") || "recommended",
    size = p.get("size") || "12",
    number = Number(p.get("page") || 1);
  const invalid =
    !sizes.includes(size) ||
    !Object.hasOwn(sorts, sort) ||
    !Number.isInteger(number) ||
    number < 1 ||
    number > 10000 ||
    new Set(p.keys()).size !== p.size ||
    p.has("kind") ||
    ["track", "road_legal"].some((k) => p.has(k) && p.get(k) !== "true") ||
    filters.some(
      ([k, x]) =>
        !x ||
        (meta.data &&
          Object.hasOwn(meta.data.choices, k) &&
          !meta.data.choices[k].includes(x)),
    );
  const query = new URLSearchParams(p);
  query.set("sort", sort);
  const results = useQuery({
    queryKey: ["inventory", kind, query.toString()],
    enabled: !invalid,
    queryFn: ({ signal }) => listing(kind, query.toString(), signal),
  });
  const root = route(kind);
  function navigate(next: URLSearchParams, scroll = true) {
    const url = root + (next.size ? "?" + next.toString() : "");
    if (url !== location.pathname + location.search)
      history.pushState(null, "", url);
    if (scroll)
      document
        .getElementById("results")
        ?.scrollIntoView({ behavior: "instant" });
  }
  function change(updates: Record<string, string>) {
    const next = new URLSearchParams(p);
    next.delete("page");
    for (const [key, val] of Object.entries(updates))
      if (val) next.set(key, val);
      else next.delete(key);
    navigate(next);
  }
  const reset = () => navigate(new URLSearchParams());
  const total = results.data?.total ?? 0,
    pages = Math.ceil(total / Number(size));
  const category = p.get("category") || "";
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name,
            url: root,
          }),
        }}
      />
      <section className={"showroom " + kind}>
        <span
          aria-hidden="true"
          suppressHydrationWarning
          className={ready && !low ? "poster visiblePoster" : "poster"}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `try {
        if (!navigator.connection?.saveData && localStorage.getItem("mv-low") !== "true")
          document.currentScript.previousElementSibling.classList.add("visiblePoster");
        } catch {}`,
          }}
        />
        {!low && ready && (
          <picture>
            <source
              media="(max-width: 650px)"
              srcSet="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs="
            />
            <Image
              src={car ? "/images/hero/tunnel.webp" : "/images/hero/rider.webp"}
              alt=""
              fill
              loading="eager"
              fetchPriority="high"
              sizes="100vw"
            />
          </picture>
        )}
        <div>
          <p className="eyebrow">
            {name} / {meta.data ? meta.data.total + " machines" : "Collection"}
          </p>
          <h1>
            {car ? (
              <>
                Four wheels.
                <br />
                No limits
              </>
            ) : (
              <>
                Two wheels.
                <br />
                Pure instinct
              </>
            )}
            <em>.</em>
          </h1>
          <div className="catalogueActions">
            {!car && (
              <Link className="cta" href="/brands/yamaha">
                Explore Yamaha R-Series <ArrowDown size={18} />
              </Link>
            )}
            <a href="#results" className="cta">
              Explore {name.toLowerCase()} <ArrowDown size={18} />
            </a>
          </div>
        </div>
      </section>
      <section id="results" className="inventory" aria-label="Inventory">
        <div className="categories">
          {["", ...(meta.data?.choices.category ?? [])].map((k) => (
            <button
              aria-pressed={category === k}
              key={k}
              onClick={() => change({ category: k })}
            >
              {k ? label(k) : "All " + name}
              {category === k && <motion.i layoutId="underline" />}
            </button>
          ))}
        </div>
        {meta.isError && (
          <Failure retry={meta.refetch} message="Filters unavailable" />
        )}
        <div className="toolbar">
          <SearchBox
            key={p.toString()}
            kind={kind}
            value={p.get("q") || ""}
            change={change}
          />
          {meta.data && (
            <Drawer
              key={"drawer" + p.toString()}
              meta={meta.data}
              p={p}
              apply={change}
              reset={reset}
            />
          )}
          <select
            aria-label="Sort machines"
            value={sort}
            onChange={(e) => change({ sort: e.target.value })}
          >
            {Object.entries(sorts)
              .filter(
                ([k]) =>
                  !meta.data ||
                  (!(k.includes("year") && !meta.data.choices.year.length) &&
                    !(k === "acceleration" && !meta.data.ranges.acceleration)),
              )
              .map(([k, x]) => (
                <option value={k} key={k}>
                  {x}
                </option>
              ))}
          </select>
          <div className="switcher">
            <button
              aria-label="Grid view"
              aria-pressed={!list}
              onClick={() => update({ list: false })}
            >
              <LayoutGrid size={18} />
            </button>
            <button
              aria-label="List view"
              aria-pressed={list}
              onClick={() => update({ list: true })}
            >
              <List size={20} />
            </button>
          </div>
        </div>
        <div className="chips">
          {filters.map(([k, x], i) => (
            <button key={i} onClick={() => change({ [k]: "" })}>
              {chip(k, x)}
              <X size={15} />
            </button>
          ))}
          {p.size > 0 && <button onClick={reset}>Clear all</button>}
        </div>
        {invalid ? (
          <div role="alert">
            Invalid catalogue link.{" "}
            <button onClick={reset}>Reset filters</button>
          </div>
        ) : results.error ? (
          <Failure retry={results.refetch} message={results.error.message} />
        ) : !results.data ? (
          <Loading />
        ) : (
          <>
            <div className="between countLine">
              <h2 aria-live="polite">
                {total} {total === 1 ? "machine" : "machines"}
              </h2>
              <Link href="/discover">
                Find my machine <ArrowRight size={17} />
              </Link>
            </div>
            {!results.data.items.length ? (
              <div className="notice">
                <h3>No machines here</h3>
                <p>
                  Try another category or remove a filter. Unknown values are
                  excluded from ranges.
                </p>
                <button onClick={reset}>Reset filters</button>
              </div>
            ) : (
              <div
                className={"machines" + (list ? " rows" : "")}
                key={query.toString() + list}
              >
                {results.data.items.map((v) => (
                  <Card key={href(v)} v={v} />
                ))}
              </div>
            )}
            <nav aria-label="Pagination" className="pages">
              <select
                aria-label="Results per page"
                value={size}
                onChange={(e) => change({ size: e.target.value })}
              >
                {sizes.map((n) => (
                  <option key={n} value={n}>
                    {n} per page
                  </option>
                ))}
              </select>
              {pages > 1 && (
                <>
                  <button
                    disabled={number <= 1}
                    onClick={() => change({ page: String(number - 1) })}
                  >
                    Previous
                  </button>
                  <span>
                    {number} / {pages}
                  </span>
                  <button
                    disabled={number >= pages}
                    onClick={() => change({ page: String(number + 1) })}
                  >
                    Next
                  </button>
                </>
              )}
            </nav>
          </>
        )}
      </section>
    </>
  );
}
