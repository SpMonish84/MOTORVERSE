"use client";
import { Pending } from "@/components/Pending";
import { ModelName } from "@/components/ModelName";
import { VehiclePhoto } from "./VehiclePhoto";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { page, request, title } from "@/services/catalog";
import { usePrefs } from "@/stores/preferences";
import { entry, type Entry } from "./entry";

import { display, field, groups as categories } from "./Specifications";
import { price, selection } from "@/services/discovery";
import Ownership from "./Ownership";
import "./studio.css";
export default function Studio({ initial }: { initial?: Entry[] }) {
  const params = useSearchParams(),
    { ready, selected, update, low } = usePrefs(),
    [search, find] = useState(""),
    [target, replace] = useState(""),
    [message, tell] = useState("");
  const query = params.get("ids"),
    parsed = z
      .array(z.uuid())
      .max(4)
      .refine((a) => new Set(a).size === a.length)
      .safeParse(query === null ? selected : query ? query.split(",") : []);
  const ids = parsed.success ? parsed.data : selected;
  const [pair, showPair] = useState(-1);
  const offset =
    pair < 0 || ids.length <= 2 ? 0 : Math.min(pair, ids.length - 2);
  const visible = pair < 0 ? ids : ids.slice(offset, offset + 2);
  const [number, turn] = useState(1);
  const list = useQuery({
    queryKey: ["pick-list", search, number],
    queryFn: ({ signal }) =>
      request(
        "vehicles?size=24&page=" +
          number +
          (search.trim() ? "&q=" + encodeURIComponent(search.trim()) : ""),
        page,
        undefined,
        signal,
      ),
    enabled: ready && (ids.length < 4 || !!target),
  });
  const single = useQuery({
    queryKey: ["selection", ids],
    queryFn: ({ signal }) => selection(ids, signal),
    enabled: ready && ids.length === 1,
  });
  const result = useQuery({
    queryKey: ["studio", ids],
    initialData:
      initial?.map((r) => r.vehicle.id).join() === ids.join()
        ? initial
        : undefined,
    queryFn: ({ signal }) =>
      request("compare/studio", entry.array(), { ids }, signal),
    enabled: ready && ids.length >= 2,
  });
  const options = list.data?.items.filter((v) => !ids.includes(v.id));
  function set(next: string[]) {
    if (next.length > 4 || new Set(next).size !== next.length) return;
    if (query === null)
      history.replaceState(null, "", "?ids=" + selected.join(","));
    history.pushState(null, "", "?ids=" + next.join(","));
    update({ selected: next });
    replace("");
    find("");
    turn(1);
    tell("");
  }
  const replacing = ids.includes(target);
  async function share(native: boolean) {
    const url = location.origin + "/compare?ids=" + ids.join(",");
    try {
      if (native && navigator.share) await navigator.share({ url });
      else {
        await navigator.clipboard.writeText(url);
        tell("Link copied");
      }
    } catch {
      tell(url);
    }
  }
  if (!ready && !initial) return <p>Restoring comparison…</p>;
  return (
    <div className="mvStudio" aria-busy={!ready} inert={!ready}>
      <small>PERFORMANCE LAB / {ids.length} OF 4</small>
      <h1>Compare</h1>
      {!parsed.success && (
        <p role="alert">Invalid selection. Showing your saved machines.</p>
      )}
      {selected.length > 0 &&
        query !== null &&
        selected.join(",") !== ids.join(",") && (
          <button onClick={() => set(selected)}>Restore saved selection</button>
        )}
      <div className="mvTools">
        {(ids.length < 4 || replacing) && (
          <>
            <label>
              Search vehicles
              <input
                type="search"
                value={search}
                maxLength={80}
                onChange={(e) => {
                  turn(1);
                  find(e.target.value);
                }}
              />
            </label>
            <label>
              {replacing ? "Replace machine" : "Add machine"}
              <select
                value=""
                onChange={(e) =>
                  set(
                    replacing
                      ? ids.map((id) => (id === target ? e.target.value : id))
                      : [...ids, e.target.value],
                  )
                }
              >
                <option value="" disabled>
                  {options ? options.length + " matches" : "Loading…"}
                </option>
                {options?.map((v) => (
                  <option value={v.id} key={v.id}>
                    {title(v)}
                  </option>
                ))}
              </select>
            </label>
            {number > 1 && (
              <button onClick={() => turn(number - 1)}>Previous matches</button>
            )}
            {list.data && list.data.total > number * 24 && (
              <button onClick={() => turn(number + 1)}>More matches</button>
            )}
          </>
        )}
        {replacing && (
          <button onClick={() => replace("")}>Cancel replacement</button>
        )}
        {!!ids.length && <button onClick={() => set([])}>Clear all</button>}
        {result.data && (
          <>
            <button onClick={() => share(false)}>Copy link</button>
            <button onClick={() => share(true)}>Share</button>
          </>
        )}
      </div>
      {list.isError && (
        <button onClick={() => list.refetch()}>Retry vehicle list</button>
      )}
      <p role="status">{message}</p>
      {ids.length < 2 && (
        <h3>
          {ids.length
            ? (single.data?.[0]?.name || "One selected") + " · add one more"
            : "Choose two to four machines to begin."}
        </h3>
      )}
      <Pending
        local
        active={result.isFetching}
        label="Matching technical sheets"
      />
      {result.isError && (
        <button onClick={() => result.refetch()}>
          Machine unavailable or connection failed. Retry
        </button>
      )}
      {ids.length > 2 && (
        <div className="mvTools">
          <button aria-pressed={pair < 0} onClick={() => showPair(-1)}>
            All columns
          </button>
          {ids.slice(1).map((id, i) => (
            <button
              key={id}
              aria-pressed={pair >= 0 && offset === i}
              onClick={() => showPair(i)}
            >
              Pair {i + 1} + {i + 2}
            </button>
          ))}
        </div>
      )}
      {ids.length >= 2 && (
        <div className="mvScroll">
          <div
            className="mvGrid"
            style={{
              gridTemplateColumns:
                "var(--label) repeat(" +
                visible.length +
                ",minmax(var(--cell),1fr))",
            }}
          >
            <div className="mvHead">
              Line-up
              <br />
              Scroll for more →
            </div>
            {visible.map((id, j) => {
              const i = j + offset;
              const v =
                result.data?.[i]?.vehicle ||
                list.data?.items.find((v) => v.id === id);
              return (
                <div key={id} className="mvHead">
                  {v && !low && (
                    <VehiclePhoto slug={v.slug} view="comparison" />
                  )}
                  {v ? (
                    <Link
                      href={
                        (v.kind === "car" ? "/cars/" : "/motorcycles/") + v.slug
                      }
                    >
                      <ModelName text={title(v)} />
                    </Link>
                  ) : (
                    "Slot " + (i + 1)
                  )}
                  <div>
                    {i > 0 && (
                      <button
                        aria-label={"Move slot " + (i + 1) + " left"}
                        onClick={() => {
                          const next = ids.slice();
                          next.splice(i, 1);
                          next.splice(i - 1, 0, id);
                          set(next);
                        }}
                      >
                        ←
                      </button>
                    )}
                    <button disabled={!ready} onClick={() => replace(id)}>
                      Replace
                    </button>
                    <button
                      aria-label={"Remove slot " + (i + 1)}
                      onClick={() => set(ids.filter((x) => x !== id))}
                    >
                      ×
                    </button>
                  </div>
                </div>
              );
            })}
            {result.data && (
              <Matrix
                key={visible.join()}
                data={result.data.slice(offset, offset + visible.length)}
              />
            )}
          </div>
        </div>
      )}
      <p>
        First technical sheet per vehicle. Check year and market. Personal costs
        are estimates. Missing figures are unverified. Bars show magnitude.{" "}
        <a href="/images/heritage/CREDITS.md">Archive credits</a>
      </p>
    </div>
  );
}
type Row = Record<string, string | number | null | undefined>;
function column({ vehicle: v, archive: a, sheets: [s] }: Entry, cost?: number) {
  const r: Row = {
    manufacturer: v.brand,
    model: v.name,
    variant: s?.variant || v.variant || "Not verified",
    generation: a?.generation,
    release_year: a?.year,
    launch_price: a?.launch,
    editions: a?.editions.map((e) => e.name).join(", ") || null,
    market: s?.market || a?.market,
    year: s?.year ?? (a ? null : v.model_year) ?? "Not verified",
    classification: v.competition_only
      ? "Competition only"
      : v.road_legal
        ? "Road eligible (demo)"
        : "Unconfirmed",
    price: v.competition_only ? "Not applicable" : price(v) || "Not verified",
    evidence: s?.title || "Research pending",
    source: s?.source || v.source_url,
    evidence_status: s?.status,
    ...s?.fields,
    annual_cost_INR: cost,
  };
  if (!r.power_kw && typeof r.power_ps === "number")
    r.power_kw = r.power_ps * 0.73549875;
  if (!r.power_kw && typeof r.power_bhp === "number")
    r.power_kw = r.power_bhp * 0.745699872;
  for (const [key, n, d] of [
    ["specific_kw_per_litre", "power_kw", "displacement_cc"],
    ["kerb_kw_per_t", "power_kw", "kerb_kg"],
    ["din_kw_per_t", "power_kw", "din_kg"],
    ["wet_no_fuel_kw_per_t", "power_kw", "wet_no_fuel_kg"],
    ["dry_kw_per_t", "power_kw", "dry_kg"],
    ["kerb_nm_per_t", "torque_nm", "kerb_kg"],
  ]) {
    const num = r[n],
      den = r[d];
    if (typeof num === "number" && typeof den === "number" && den > 0)
      r[key] = (num * 1000) / den;
  }
  return r;
}
function csvCell(value: unknown) {
  const s = String(value ?? "");
  return (
    '"' +
    (typeof value === "string" && /^\s*[=+@-]/.test(s) ? "'" : "") +
    s.replaceAll('"', '""') +
    '"'
  );
}
const priorities: Record<string, string[]> = {
  "Daily commuting": ["kerb_kg", "lowest"],
  "Weekend enjoyment": ["specific_kw_per_litre", "highest"],
  Touring: ["range_km", "highest"],
  "Track performance": ["kerb_kw_per_t", "highest"],
  Budget: ["purchase_price", "lowest"],
  "Running expenses": ["annual_cost_INR", "lowest"],
  Technology: ["technology", "highest"],
  "Rider accessibility": ["seat_height_mm", "lowest"],
  Luxury: ["luxury", "highest"],
  Practicality: ["boot_l", "highest"],
};
function compatible(data: Entry[], metric: string) {
  const first = data[0];
  if (
    data.some(
      ({ vehicle: v }) =>
        v.competition_only !== first.vehicle.competition_only ||
        v.slug.startsWith("demo-"),
    )
  )
    return false;
  if (/^(power_|specific_kw|.*_kw_per_t)/.test(metric)) {
    const fields = first.sheets[0]?.fields;
    return Boolean(
      fields?.power_standard &&
      fields?.output_basis &&
      data.every(
        ({ sheets: [s] }) =>
          s?.fields.power_standard === fields.power_standard &&
          s?.fields.output_basis === fields.output_basis,
      ),
    );
  }
  return !["purchase_price", "launch_price", "ex_showroom", "msrp"].includes(
    metric,
  );
}
function insight(data: Entry[], cols: Row[], goal: string) {
  const [metric, mode] = priorities[goal],
    values = cols.map((r) => r[metric]),
    label = mode + " " + metric.replaceAll("_", " ");
  const missing =
    "Insufficient comparable evidence for " +
    label +
    ". Check market, price and road eligibility.";
  if (
    !compatible(data, metric) ||
    data.some(
      ({ vehicle: v, sheets: [s] }) =>
        v.kind !== data[0].vehicle.kind ||
        (v.competition_only && goal !== "Track performance") ||
        s?.market !== data[0].sheets[0]?.market ||
        !s ||
        s.market === "Unconfirmed" ||
        (metric === "range_km" &&
          (!s.fields.range_standard ||
            s.fields.range_standard !== cols[0].range_standard)),
    ) ||
    !values.every((v) => typeof v === "number")
  )
    return missing;
  const best = (mode === "lowest" ? Math.min : Math.max)(...values);
  if (values.filter((v) => v === best).length !== 1)
    return "No single leader for " + label;
  return (
    data[values.indexOf(best)].vehicle.name +
    " has the " +
    label +
    " in this group. Road eligibility may be unconfirmed. This single measure leaves comfort, equipment and purchase price unresolved. Check fit and local restrictions."
  );
}
function Matrix({ data }: { data: Entry[] }) {
  const [imperial, units] = useState(false),
    [diff, only] = useState(false),
    [q, filter] = useState(""),
    [ref, base] = useState(0),
    [goal, choose] = useState("Track performance"),
    [hidden, hide] = useState<string[]>([]),
    [costs, save] = useState<Record<string, number | undefined>>({});
  const cols = data.map((d) => column(d, costs[d.vehicle.id]));
  const keys = Array.from(new Set(cols.flatMap((c) => Object.keys(c)))).filter(
    (k) => cols.some((c) => c[k] != null),
  );
  function download() {
    const rows = [
      ["Metric", ...data.map((d) => title(d.vehicle))],
      ...keys
        .filter((k) => k !== "annual_cost_INR")
        .map((k) => [k, ...cols.map((c) => c[k])]),
    ];
    const url = URL.createObjectURL(
      new Blob(
        ["\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n")],
        { type: "text/csv;charset=utf-8" },
      ),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "motorverse-metric.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const groups: Record<string, string[]> = {};
  for (const key of keys) {
    if (
      !key.replaceAll("_", " ").toLowerCase().includes(q.toLowerCase()) ||
      (diff && new Set(cols.map((c) => c[key] ?? null)).size === 1)
    )
      continue;
    const group =
      key === "annual_cost_INR"
        ? "Personal estimates"
        : (Object.entries(categories).find(([, fields]) =>
            fields.includes(key),
          )?.[0] ??
          (key.includes("_per_") ? "Performance" : "Identity and sources"));
    (groups[group] ??= []).push(key);
  }
  return (
    <>
      <div className="mvWide mvTools">
        <label>
          Find specification
          <input value={q} onChange={(e) => filter(e.target.value)} />
        </label>
        <button aria-pressed={diff} onClick={() => only(!diff)}>
          Differences only
        </button>
        <button onClick={() => units(!imperial)}>
          {imperial ? "US units" : "Metric"}
        </button>
        <label>
          Reference
          <select value={ref} onChange={(e) => base(+e.target.value)}>
            {data.map(({ vehicle: v }, i) => (
              <option key={v.id} value={i}>
                {v.name}
              </option>
            ))}
          </select>
        </label>
        <button onClick={download}>Download CSV</button>
        <button onClick={() => print()}>Print / PDF</button>
      </div>
      {Object.entries(groups).map(([name, fields]) => (
        <div className="mvParts" key={name}>
          <button
            className="mvWide"
            aria-expanded={!hidden.includes(name)}
            onClick={() =>
              hide(
                hidden.includes(name)
                  ? hidden.filter((g) => g !== name)
                  : [...hidden, name],
              )
            }
          >
            {name} ±
          </button>
          {!hidden.includes(name) &&
            fields.map((k) => {
              const values = cols.map((c) => c[k]),
                numbers = values.filter((n) => typeof n === "number"),
                max = Math.max(...numbers),
                start = values[ref],
                chart =
                  compatible(data, k) &&
                  max > 0 &&
                  numbers.length === values.length &&
                  numbers.length >= 2 &&
                  !["season", "gears", "cylinders"].includes(k) &&
                  !["year", "release_year", "range_km", "charge_min"].includes(
                    k,
                  );
              return (
                <div className="mvParts" key={k}>
                  <strong>{field(k) || k.replaceAll("_", " ")}</strong>
                  {values.map((n, i) => (
                    <div
                      key={i}
                      className={
                        start != null &&
                        compatible(data, k) &&
                        n != null &&
                        n !== start
                          ? "mvDelta"
                          : ""
                      }
                    >
                      {n == null ? (
                        "Not verified"
                      ) : k === "source" ? (
                        <a href={String(n)}>Evidence ↗</a>
                      ) : (
                        display(k, n, imperial)
                      )}
                      {data[i].sheets[0]?.references[k] && (
                        <small>
                          <a
                            href={data[i].sheets[0].references[k].source}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Source
                          </a>
                        </small>
                      )}
                      {chart && typeof n === "number" && (
                        <>
                          <meter aria-label={field(k)} max={max} value={n} />
                          {typeof start === "number" &&
                            start > 0 &&
                            i !== ref && (
                              <small>
                                {((n / start - 1) * 100).toFixed(1)}%
                              </small>
                            )}
                        </>
                      )}
                    </div>
                  ))}
                </div>
              );
            })}
        </div>
      ))}
      <div className="mvWide">
        <label>
          Priority
          <select value={goal} onChange={(e) => choose(e.target.value)}>
            {Object.keys(priorities).map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
        <p>{insight(data, cols, goal)} Exploratory comparison only.</p>
      </div>
      <strong>Annual running costs</strong>
      {data.map(({ vehicle: v }) => (
        <div key={v.id}>
          {v.competition_only ? (
            "Circuit use"
          ) : (
            <details>
              <summary>Estimate INR</summary>
              <Ownership onCost={(n) => save({ ...costs, [v.id]: n })} />
            </details>
          )}
        </div>
      ))}
    </>
  );
}
