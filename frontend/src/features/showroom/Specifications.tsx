import { useState } from "react";
import type { Sheet } from "./server";
export const groups: Record<string, string[]> = {
  "Engine and powertrain": [
    "engine_configuration",
    "displacement_cc",
    "cylinders",
    "compression_ratio",
    "aspiration",
    "cooling",
    "motor_configuration",
  ],
  Performance: [
    "power_kw",
    "power_ps",
    "power_bhp",
    "power_rpm",
    "torque_rpm",
    "torque_band",
    "output_basis",
    "output_claim",
    "sprint_claim",
    "limited_kmh",
    "torque_nm",
    "zero_100_s",
    "zero_200_s",
    "top_kmh",
    "max_rpm",
    "braking_100_m",
  ],
  Transmission: ["gears", "transmission", "drivetrain"],
  Dimensions: [
    "length_mm",
    "width_mm",
    "mirror_width_mm",
    "height_mm",
    "wheelbase_mm",
    "seat_height_mm",
    "clearance_mm",
    "kerb_kg",
    "wet_kg",
    "dry_kg",
    "wet_no_fuel_kg",
    "din_kg",
    "boot_l",
    "turning_circle_m",
    "seats",
  ],
  "Fuel and energy": [
    "fuel_type",
    "consumption",
    "charging",
    "charge_kw",
    "emissions",
    "battery_kwh",
    "charge_min",
    "range_km",
    "range_standard",
    "tank_l",
  ],
  "Chassis and frame": ["frame"],
  Suspension: [
    "front_travel_mm",
    "rear_travel_mm",
    "front_suspension",
    "rear_suspension",
  ],
  Brakes: ["front_disc_mm", "rear_disc_mm", "front_brakes", "rear_brakes"],
  "Wheels and tyres": ["tyres", "wheels"],
  "Technology and electronics": ["electronics"],
  "Safety and assistance": ["assistance"],
  Interior: ["interior"],
  "Colours and editions": ["colour"],
  "Additional equipment": [
    "equipment",
    "bore_mm",
    "stroke_mm",
    "fuel_delivery",
    "abs",
    "traction_control",
    "vva",
    "quickshifter",
    "instrumentation",
    "clutch",
    "connectivity",
    "modes",
    "launch_control",
    "aerodynamics",
  ],
  "Pricing and availability": ["availability", "launch_price", "msrp"],
  "Model history": ["release_date", "production_years"],
  Motorsport: ["season", "team", "riders", "results", "regulation_minimum_kg"],
};
const names: Record<string, string> = {
  zero_100_s: "0–100 km/h",
  zero_200_s: "0–200 km/h",
  top_kmh: "Top speed",
  din_kg: "DIN unladen mass",
  kerb_kg: "Kerb mass",
  limited_kmh: "Limited speed",
  power_rpm: "Peak power speed",
  torque_rpm: "Peak torque speed",
  power_bhp: "Brake power",
  power_ps: "Metric horsepower",
  msrp: "MSRP",
  dry_kg: "Dry mass",
  wet_no_fuel_kg: "Wet mass without fuel",
  seat_height_mm: "Standard seat height",
  mirror_width_mm: "Width including mirrors",
  braking_100_m: "100–0 km/h distance",
  front_disc_mm: "Front disc diameter",
  rear_disc_mm: "Rear disc diameter",
  max_rpm: "Maximum engine speed",
  kerb_kw_per_t: "Power / kerb mass (kW/t)",
  din_kw_per_t: "Power / DIN mass (kW/t)",
  wet_no_fuel_kw_per_t: "Power / wet mass without fuel (kW/t)",
  dry_kw_per_t: "Power / dry mass (kW/t)",
  kerb_nm_per_t: "Torque / kerb mass (Nm/t)",
  specific_kw_per_litre: "Specific power (kW/L)",
};
export const field = (k: string) =>
  names[k] ||
  k
    .replace(/_(mm|kg|cc|kwh|kw|nm|l|km|min|m)$/, "")
    .replaceAll("_", " ")
    .replace(/^./, (a) => a.toUpperCase());
const conversions: Record<string, [string, number, string]> = {
  mm: ["mm", 1 / 25.4, "in"],
  kg: ["kg", 2.20462262, "lb"],
  cc: ["cm³", 1 / 16.387064, "in³"],
  kw: ["kW", 1.34102209, "hp"],
  nm: ["Nm", 0.73756215, "lb-ft"],
  kmh: ["km/h", 0.62137119, "mph"],
  km: ["km", 0.62137119, "mi"],
  l: ["L", 0.264172, "US gal"],
  m: ["m", 3.28084, "ft"],
};
export function display(key: string, value: string | number, imperial = false) {
  if (typeof value === "string") return value;
  if (key === "charge_kw") return value + " kW";
  const tag = key.split("_").pop()!,
    c = conversions[tag];
  const unit = c
    ? c[imperial ? 2 : 0]
    : (
        {
          bhp: "bhp",
          ps: "PS",
          s: "s",
          rpm: "rpm",
          kwh: "kWh",
          min: "min",
        } as Record<string, string>
      )[tag] || "";
  return (
    Number((imperial && c ? value * c[1] : value).toFixed(3)) + "\u00a0" + unit
  );
}
export function citation(s: Sheet) {
  return (
    [s.variant, s.market].filter(Boolean).join(" / ") +
    " · " +
    (s.year ? "MY " + s.year : "Year unconfirmed")
  );
}
export function Source({ s }: { s: Sheet }) {
  return (
    <div className="source">
      <a href={s.source} target="_blank" rel="noreferrer">
        {s.title} ↗
      </a>{" "}
      <span>
        {citation(s)} /{" "}
        {s.status === "context" ? "Reference only" : "Partial evidence"}{" "}
        {s.published && " / Published " + s.published} · Checked {s.checked}
      </span>
      {Array.from(
        new Map(Object.values(s.references).map((r) => [r.source, r])).values(),
      ).map((r) => (
        <p key={r.source}>
          <a href={r.source} target="_blank" rel="noreferrer">
            {r.title} / Workbook reviewed {r.checked}
          </a>
        </p>
      ))}
      {s.conflict && <p>{s.conflict}</p>}
    </div>
  );
}
type Props = {
  sheets: Sheet[];
  imperial: boolean;
  toggle: () => void;
  bike: boolean;
  competition?: boolean;
};
function Units({ imperial, toggle }: Pick<Props, "imperial" | "toggle">) {
  return (
    <button aria-pressed={imperial} onClick={toggle}>
      {imperial ? "Use metric" : "Use imperial"}
    </button>
  );
}
export function Specs({ sheets, bike, competition, ...units }: Props) {
  const [search, set] = useState(""),
    [open, expand] = useState<string[]>(["Performance"]);
  const panels = Object.entries(groups)
    .map(([name, keys]) => {
      const electric = sheets.some(
        (s) =>
          ["Nevera", "Evija"].includes(s.variant ?? "") ||
          s.variant?.startsWith("Taycan"),
      );
      const race =
        competition ||
        sheets.some((s) =>
          ["MotoGP", "WorldSBK", "Formula 1", "Le Mans Hypercar"].includes(
            s.market,
          ),
        );
      const items = keys
        .filter((k) => {
          if (sheets.some((s) => s.fields[k] != null)) return true;
          if (
            [
              "colour",
              "wet_kg",
              "fuel_type",
              "equipment",
              "charge_kw",
            ].includes(k)
          )
            return false;
          if (name === "Motorsport") return race;
          if (race && name === "Pricing and availability") return false;
          if (
            electric &&
            [
              "engine_configuration",
              "displacement_cc",
              "cylinders",
              "compression_ratio",
              "aspiration",
              "bore_mm",
              "stroke_mm",
              "fuel_delivery",
              "tank_l",
              "clutch",
              "vva",
              "emissions",
            ].includes(k)
          )
            return false;
          if (
            [
              "power_ps",
              "power_bhp",
              "output_claim",
              "sprint_claim",
              "limited_kmh",
              "torque_band",
              "output_basis",
              "vva",
            ].includes(k)
          )
            return false;
          if (
            [
              "battery_kwh",
              "range_km",
              "range_standard",
              "charging",
              "charge_min",
              "motor_configuration",
            ].includes(k)
          )
            return (
              electric ||
              sheets.some(
                (s) =>
                  s.fields.battery_kwh ||
                  String(s.fields.output_basis)
                    .toLowerCase()
                    .includes("hybrid"),
              )
            );
          return true;
        })
        .filter(
          (k) =>
            !(
              bike
                ? [
                    "mirror_width_mm",
                    "boot_l",
                    "seats",
                    "turning_circle_m",
                    "interior",
                  ]
                : ["seat_height_mm"]
            ).includes(k),
        )
        .flatMap((k) => {
          const found = sheets.filter((s) => s.fields[k] != null);
          return (found.length ? found : [undefined]).map((s) => ({
            k,
            s,
            value: s ? display(k, s.fields[k], units.imperial) : "Not verified",
          }));
        })
        .filter(({ k, value }) =>
          (name + " " + field(k) + " " + value)
            .toLowerCase()
            .includes(search.toLowerCase().trim()),
        );
      return { name, items };
    })
    .filter((p) => p.items.length);
  return (
    <section id="specifications">
      <small>06 / Reference</small>
      <h2>Technical specifications</h2>
      <p>
        Check the cited source, market and year for each figure. Estimates and
        bounds are labelled. Not verified means we lack matching evidence.
        Unpublished means the source explicitly withholds the figure. Imperial
        values are converted. Acceleration endpoints stay metric.
      </p>
      <div className="specTools">
        <label>
          Search specifications
          <input
            type="search"
            value={search}
            onChange={(e) => {
              set(e.target.value);
              expand(Object.keys(groups));
            }}
          />
        </label>
        <Units {...units} />
        <button onClick={() => expand(Object.keys(groups))}>Expand all</button>
        <button onClick={() => expand([])}>Collapse all</button>
        <button
          onClick={() => {
            set("");
            expand(Object.keys(groups));
            requestAnimationFrame(() => window.print());
          }}
        >
          Print sheet
        </button>
      </div>
      {!panels.length && <p role="status">No matching specifications.</p>}
      {panels.map(({ name, items }) => (
        <div key={name} className="specGroup">
          <h3>
            <button
              aria-expanded={open.includes(name)}
              onClick={() =>
                expand(
                  open.includes(name)
                    ? open.filter((x) => x !== name)
                    : [...open, name],
                )
              }
            >
              {name} <span>{open.includes(name) ? "−" : "+"}</span>
            </button>
          </h3>
          {open.includes(name) && (
            <dl>
              {items.map(({ k, s, value }, i) => (
                <div key={k + i}>
                  <dt>{field(k)}</dt>
                  <dd>
                    {value}
                    {s && (
                      <a
                        href={s.references[k]?.source ?? s.source}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Source · {s.references[k]?.title ?? citation(s)} ↗
                      </a>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      ))}
      <h3>Official sources</h3>
      {sheets.map((s) => (
        <Source key={s.source} s={s} />
      ))}
    </section>
  );
}
export function Lab({ sheets, bike, ...units }: Props) {
  const [i, pick] = useState(0),
    s = sheets[i],
    f = s?.fields || {},
    imp = units.imperial;
  const weight = ["din_kg", "kerb_kg", "dry_kg", "wet_no_fuel_kg"].find(
    (k) => f[k],
  );
  const metrics: [string, string, string][] = [];
  if (weight)
    for (const k of ["power_kw", "torque_nm"]) {
      if (!f[k]) continue;
      const factor = imp ? conversions[k === "power_kw" ? "kw" : "nm"][1] : 1;
      const unit =
        k === "power_kw" ? (imp ? "hp" : "kW") : imp ? "lb-ft" : "Nm";
      metrics.push([
        field(k) + " to weight",
        ((Number(f[k]) * factor * 1000) / Number(f[weight])).toFixed(2) +
          " " +
          unit +
          "/t",
        display(k, f[k], imp) +
          " ÷ (" +
          f[weight] +
          " kg ÷ 1,000) · " +
          field(weight),
      ]);
    }
  if (f.power_kw && f.displacement_cc && !f.battery_kwh)
    metrics.push([
      "Specific power",
      (
        (Number(f.power_kw) * (imp ? 1.34102209 : 1) * 1000) /
        Number(f.displacement_cc)
      ).toFixed(2) + (imp ? " hp/L" : " kW/L"),
      display("power_kw", f.power_kw, imp) +
        " ÷ " +
        Number(f.displacement_cc) / 1000 +
        " L",
    ]);
  return (
    <section id="lab">
      <small>03 / Analysis</small>
      <h2>Performance Lab</h2>
      <Units {...units} />{" "}
      {sheets.length > 1 && (
        <label>
          Reference sheet
          <select value={i} onChange={(e) => pick(+e.target.value)}>
            {sheets.map((o, j) => (
              <option key={j} value={j}>
                {citation(o)}
              </option>
            ))}
          </select>
        </label>
      )}
      <p>
        Each calculation uses one reference only. Mass ratios use metric tonnes.{" "}
        {bike
          ? "Dry and fuelled weights differ."
          : "Hybrid system output is excluded from combustion-specific output."}
      </p>
      {weight && f.power_kw && (
        <div className="comparisonScale">
          {(
            [
              ["Rated output", 1],
              ["Output normalized to one tonne", 1000 / Number(f[weight])],
            ] as const
          ).map(([name, ratio]) => (
            <div key={name}>
              {name} · {display("power_kw", Number(f.power_kw) * ratio, imp)}
              <span
                className="measure"
                style={{
                  width:
                    (100 * ratio) / Math.max(1, 1000 / Number(f[weight])) + "%",
                }}
              />
            </div>
          ))}
          <p>
            Derived comparison at constant power-to-weight ratio using{" "}
            {field(weight).toLowerCase()}.
          </p>
        </div>
      )}
      {metrics.map(([label, value, basis]) => (
        <div key={label} className="derived">
          <small>Derived · {label}</small>
          <strong>{value}</strong>
          <p>{basis}</p>
        </div>
      ))}
      {["zero_100_s", "zero_200_s"].map(
        (k) =>
          f[k] && (
            <div className="derived" key={k}>
              <small>Manufacturer milestone · {field(k)}</small>
              <strong>{display(k, f[k])}</strong>
              <div className="milestone" aria-hidden="true">
                <span>0</span>
                <i />
                <span>
                  {display("top_kmh", k === "zero_100_s" ? 100 : 200, imp)}
                </span>
              </div>
              <p>Single timed interval · continuous telemetry unavailable.</p>
            </div>
          ),
      )}
      {!metrics.length && !f.zero_100_s && (
        <p>
          Insufficient compatible measurements.{" "}
          {sheets.length > 1
            ? "Inspect the other sheet for additional measurements."
            : ""}
        </p>
      )}
      {s && <Source s={s} />}
    </section>
  );
}
