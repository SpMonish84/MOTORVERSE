import { VehiclePhoto } from "../showroom/VehiclePhoto";
import { ModelName } from "@/components/ModelName";
import { comparisonSlots, usePrefs } from "@/stores/preferences";
import { useState, useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Check,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import {
  type Machine,
  title,
  compare,
  specifications,
} from "@/services/catalog";

export function Save({
  saved,
  toggle,
}: {
  saved: boolean;
  toggle: () => void;
}) {
  return (
    <button
      className="save"
      aria-label={saved ? "Remove from garage" : "Save to garage"}
      aria-pressed={saved}
      onClick={toggle}
    >
      {saved ? <Check /> : <Bookmark />}
    </button>
  );
}

function Metrics({ vehicle }: { vehicle: Machine }) {
  const { data } = useQuery({
    queryKey: ["spec", vehicle.slug],
    queryFn: () => specifications(vehicle.slug),
    enabled: vehicle.verification !== "incomplete",
  });
  return (
    <div className="metrics">
      {data?.power_kw && <b>{data.power_kw} kW</b>}
      {data?.top_kmh && <b>{data.top_kmh} km/h</b>}
      {data?.displacement_cc && (
        <b>
          {data.displacement_cc}
          {"\u00a0"}cc
        </b>
      )}
      {vehicle.verification === "incomplete" && (
        <small>Specifications pending</small>
      )}
    </div>
  );
}
export function Featured({
  featured,
  list,
  inspect,
  choose,
}: {
  featured: Machine[];
  list: Machine[];
  inspect: (v: Machine) => void;
  choose: (v: Machine) => void;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const [position, set] = useState(0);
  const m1 = list.find((v) => v.slug === "yamaha-m1-2015");
  const picks = [
    ...featured.map((v) => (v.slug === "ducati-panigale-v4" && m1 ? m1 : v)),
    ...["supercar", "electric", "motogp", "hypercar", "formula-1"].flatMap(
      (k) => list.filter((v) => v.category === k).slice(0, 1),
    ),
  ];
  const cars = [...new Map(picks.map((v) => [v.id, v])).values()];
  function shift(d: number) {
    const el = rail.current!;
    el.scrollBy({
      left: d * (el.children[0].clientWidth + 20),
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  return (
    <>
      <div className="between">
        <h2>
          Featured machines<em>.</em>
        </h2>
        {cars.length > 1 && (
          <div className="arrows">
            <small>
              {position + 1} / {cars.length}
            </small>
            <button
              disabled={!position}
              onClick={() => shift(-1)}
              aria-label="Previous machine"
            >
              <ArrowLeft />
            </button>
            <button
              disabled={position === cars.length - 1}
              onClick={() => shift(1)}
              aria-label="Next machine"
            >
              <ArrowRight />
            </button>
          </div>
        )}
      </div>
      {cars.length === 0 && <p>No featured machines yet.</p>}
      <div
        className="rail"
        ref={rail}
        onScroll={(e) => {
          const el = e.currentTarget;
          set(Math.round(el.scrollLeft / (el.children[0].clientWidth + 20)));
        }}
      >
        {cars.map((v, i) => (
          <article key={v.id} className={"ticket " + v.kind}>
            <small>
              {String(i + 1).padStart(2, "0")} /{" "}
              {v.category.replaceAll("-", " ")}
            </small>
            <h3>
              <ModelName text={title(v)} />
            </h3>
            <VehiclePhoto view="feature" slug={v.slug} />
            <Metrics vehicle={v} />
            <p>
              {v.model_year}{" "}
              {v.competition_only
                ? "Competition only"
                : v.kind === "bike"
                  ? "Motorcycle"
                  : "Car"}
            </p>
            <div className="between">
              <button onClick={() => inspect(v)}>
                Explore <ArrowUpRight size={17} />
              </button>
              <button onClick={() => choose(v)}>Compare +</button>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

export function Detail({
  vehicle,
  choose,
}: {
  vehicle: Machine;
  choose: (v: Machine) => void;
}) {
  const { data, isError, refetch } = useQuery({
    queryKey: ["spec", vehicle.slug],
    queryFn: () => specifications(vehicle.slug),
  });
  return (
    <>
      <p className="eyebrow">
        {vehicle.category} / {vehicle.verification}
      </p>
      <h2>
        <ModelName text={title(vehicle)} />
      </h2>
      {isError ? (
        <button onClick={() => refetch()}>Retry specifications</button>
      ) : !data ? (
        <p>Loading specifications…</p>
      ) : (
        <>
          {Object.values(data).some((n) => n !== null) ? (
            <dl>
              {Object.entries(data).map(
                ([key, n]) =>
                  n !== null && (
                    <div className="between" key={key}>
                      <dt>
                        {
                          {
                            power_kw: "Power",
                            top_kmh: "Top speed",
                            zero_100_s: "0–100 km/h",
                            displacement_cc: "Displacement",
                          }[key]
                        }
                      </dt>
                      <dd>
                        {n}
                        {"\u00a0"}
                        {
                          {
                            power_kw: "kW",
                            top_kmh: "km/h",
                            zero_100_s: "s",
                            displacement_cc: "cm³",
                          }[key]
                        }
                      </dd>
                    </div>
                  ),
              )}
            </dl>
          ) : (
            <p>Specifications await verification.</p>
          )}
          {vehicle.source_url?.startsWith("https://") && (
            <a className="source" href={vehicle.source_url}>
              Manufacturer source ↗
            </a>
          )}
        </>
      )}
      <button className="cta" onClick={() => choose(vehicle)}>
        Compare machine <ArrowRight />
      </button>
    </>
  );
}

const labels: Record<string, string> = {
  power_kw: "Power",
  torque_nm: "Torque",
  kerb_kg: "Kerb weight",
  dry_kg: "Dry weight",
  displacement_cc: "Displacement",
  zero_100_s: "0–100 km/h",
  top_kmh: "Top speed",
};
const comparisonBrands: Record<string, string> = {
  mclaren: "McLaren",
  "royal-enfield": "Royal Enfield",
  "harley-davidson": "Harley-Davidson",
};
function comparisonTitle(v: Machine) {
  const brand = comparisonBrands[v.brand];
  return brand ? brand + " " + v.name : title(v);
}

export function Comparison({
  list,
  initial,
  second,
}: {
  list: Machine[];
  initial?: Machine;
  second?: Machine;
}) {
  const { selected, update, account } = usePrefs();
  const fixed = !!initial && !!second;
  type Slot = { id: string; kind: Machine["kind"] | "" };
  const empty: Slot = { id: "", kind: "" };
  const [slots, setSlots] = useState<Slot[]>(() => {
    const saved = fixed ? undefined : comparisonSlots(account?.id ?? null);
    const seen = new Set<string>();
    return [initial, second].map((preset, i) => {
      const id = preset?.id ?? saved?.[i].id ?? selected[i];
      const vehicle = list.find((v) => v.id === id);
      if (!vehicle || seen.has(vehicle.id))
        return { id: "", kind: saved?.[i].kind ?? "" };
      seen.add(vehicle.id);
      return { id: vehicle.id, kind: vehicle.kind };
    });
  });
  const [extras] = useState(() =>
    selected.filter((id) => !slots.some((slot) => slot.id === id)),
  );
  const [a, b] = fixed ? [initial.id, second.id] : slots.map((slot) => slot.id);
  function choose(next: Slot[]) {
    setSlots(next);
    const ids = next.map((slot) => slot.id).filter(Boolean);
    update({ selected: [...new Set([...ids, ...extras])].slice(0, 4) }, next);
  }
  function change(i: number, slot: Slot) {
    if (
      slot.id &&
      (slot.id === slots[1 - i].id ||
        !list.some((v) => v.id === slot.id && v.kind === slot.kind))
    )
      return;
    choose(slots.map((current, j) => (i === j ? slot : current)));
  }
  const { data, isError, refetch } = useQuery({
    queryKey: ["compare", a, b],
    queryFn: () => compare([a, b]),
    enabled: !!a && !!b,
  });
  if (list.length < 2) return <p>Two machines are needed for comparison.</p>;
  return (
    <>
      {!fixed && (
        <>
          <div className="selects">
            {slots.map(({ id, kind }, i) => (
              <div key={i}>
                <label>
                  Vehicle {i + 1} type
                  <select
                    value={kind}
                    autoComplete="off"
                    onChange={(e) => {
                      const type = e.target.value;
                      if (type === "" || type === "car" || type === "bike")
                        change(i, { id: "", kind: type });
                    }}
                  >
                    <option value="">Choose vehicle type</option>
                    <option value="car">Car</option>
                    <option value="bike">Motorcycle</option>
                  </select>
                </label>
                <label>
                  Vehicle {i + 1} model
                  <select
                    value={id}
                    disabled={!kind}
                    autoComplete="off"
                    onChange={(e) => change(i, { kind, id: e.target.value })}
                  >
                    <option value="">Select Vehicle {i + 1}</option>
                    {list
                      .filter((v) => v.kind === kind)
                      .sort((x, y) =>
                        comparisonTitle(x).localeCompare(
                          comparisonTitle(y),
                          "en",
                          {
                            numeric: true,
                            sensitivity: "base",
                          },
                        ),
                      )
                      .map((v) => (
                        <option
                          key={v.id}
                          disabled={v.id === slots[1 - i].id}
                          value={v.id}
                        >
                          {comparisonTitle(v)}
                        </option>
                      ))}
                  </select>
                </label>
                {kind && (
                  <button onClick={() => change(i, empty)}>
                    <span aria-hidden>&times;</span> Clear Vehicle {i + 1}
                  </button>
                )}
                {id && (
                  <VehiclePhoto
                    view="comparison"
                    slug={list.find((v) => v.id === id)?.slug}
                  />
                )}
              </div>
            ))}
          </div>
          <button
            disabled={!slots.some((slot) => slot.kind)}
            onClick={() => choose([empty, empty])}
          >
            Clear All
          </button>
        </>
      )}
      {!a || !b ? (
        <p role="status">Select two vehicles to compare specifications.</p>
      ) : isError ? (
        <button onClick={() => refetch()}>Retry comparison</button>
      ) : !data ? (
        <p role="status">Comparing…</p>
      ) : (
        <table>
          <caption>
            — Measurement unavailable. Weight standards are shown separately.
          </caption>
          <thead>
            <tr>
              <th>Measure</th>
              {data.vehicles.map((v) => (
                <th key={v.id}>
                  <ModelName text={comparisonTitle(v)} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.rows
              .filter((r) => labels[r.key])
              .map((r) => (
                <tr key={r.key}>
                  <th scope="row">{labels[r.key]}</th>
                  {r.values.map((n, i) => (
                    <td key={i}>
                      {n === null
                        ? "—"
                        : n +
                          (r.key === "displacement_cc" ? "\u00a0" : " ") +
                          r.unit}
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      )}
    </>
  );
}
