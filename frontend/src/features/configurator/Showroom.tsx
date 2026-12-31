"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Bookmark, Check, RotateCcw } from "lucide-react";
import { catalogue, type Machine } from "@/services/catalog";
import { href, label } from "@/services/discovery";
import { usePrefs, toggleId } from "@/stores/preferences";
import { Loading, Failure } from "../discovery/Shared";
import Garage from "./Garage";
import Viewer from "./Viewer";
import { Workshop, BuildList } from "./Workshop";
import {
  factory,
  type Asset,
  type Config,
  type Draft,
  type Placement,
} from "./buildConfig";
import { gallery } from "./registry";
import "./showroom.css";

const brand = (id: string) =>
  id === "motorverse"
    ? "MOTORVERSE"
    : id === "mclaren"
      ? "McLaren"
      : id === "harley-davidson"
        ? "Harley-Davidson"
        : label(id);
const collator = new Intl.Collator("en", {
  numeric: true,
  sensitivity: "base",
});

export default function Showroom() {
  const path = usePathname();
  const { account, ready, checked } = usePrefs();
  const { data, isError, refetch } = useQuery({
    queryKey: ["studio-catalogue"],
    queryFn: catalogue,
  });
  const assets = useQuery({
    queryKey: ["workshop-assets"],
    queryFn: () => read<Record<string, Asset>>("assets"),
  });
  if (isError) return <Failure retry={() => refetch()} />;
  if (assets.isPending || !data || !ready || !checked)
    return (
      <section className="mvRoom">
        <h1>MOTORVERSE Studio</h1>
        <Loading />
      </section>
    );
  const list = [...data.items];
  for (const [slug, make, name, category, kind] of [
    [
      "porsche-911-carrera-4s",
      "porsche",
      "911 Carrera 4S",
      "sports car",
      "car",
    ],
    [
      "bmw-s1000rr-local-pilot",
      "bmw",
      "S1000RR older-generation prototype",
      "prototype",
      "bike",
    ],
    [
      "motorverse-sport-motorcycle",
      "motorverse",
      "Sport Motorcycle concept",
      "concept",
      "bike",
    ],
  ] as const) {
    if (assets.data?.[slug]?.localPilot)
      list.push({
        id: slug,
        slug,
        brand: make,
        name,
        category,
        kind,
        model_year: null,
        road_legal: null,
        variant: null,
        fuel: null,
        transmission: null,
        base_cents: null,
        demo_price: false,
        currency: null,
        competition_only: false,
        verification: "unverified",
        source_url: assets.data[slug].source,
      });
  }
  const slug = path.split("/")[2];
  const v = slug
    ? list.find((x) => x.slug === slug)
    : (list.find((x) => x.slug === "ferrari-296-gtb") ?? list[0]);
  if (!v)
    return (
      <div className="notice">
        Vehicle unavailable. <Link href="/configurator">Return to Studio</Link>
      </div>
    );
  return (
    <OpenRoom
      candidate={assets.data?.[v.slug]}
      key={v.id + (account?.id ?? "guest")}
      v={v}
      list={list}
    />
  );
}

async function read<T>(path: string): Promise<T> {
  const r = await fetch("/api/v1/workshop/" + path, {
    cache: "no-store",
    signal: AbortSignal.timeout(9000),
  });
  if (!r.ok) throw Error("Unavailable");
  return r.json();
}
function OpenRoom({
  v,
  list,
  candidate,
}: {
  candidate?: Asset;
  v: Machine;
  list: Machine[];
}) {
  const [bid] = useState(() =>
    new URLSearchParams(location.search).get("build"),
  );
  const build = useQuery({
    queryKey: ["workshop-build", bid],
    enabled: !!bid && /^[a-f0-9-]{36}$/.test(bid),
    gcTime: 0,
    queryFn: () => read<Draft>(bid!),
  });
  if (
    bid &&
    (build.isError ||
      !/^[a-f0-9-]{36}$/.test(bid) ||
      (build.data &&
        (build.data.vehicle_id ?? build.data.studio_slug) !== v.id))
  )
    return (
      <section className="notice">
        Build unavailable.{" "}
        <a href={"/configurator/" + v.slug}>Start new build</a>
      </section>
    );
  if (bid && !build.data) return <Loading />;
  const asset =
    candidate?.localPilot && build.data?.config.asset_version === "photo-v1"
      ? undefined
      : candidate;
  if (
    build.data &&
    build.data.config.asset_version !== (asset?.version ?? "photo-v1")
  )
    return (
      <section className="notice">
        This asset version is unavailable.{" "}
        <a href={"/configurator/" + v.slug}>Start new build</a>
      </section>
    );
  return <Room v={v} list={list} initial={build.data} asset={asset} />;
}
function Room({
  v,
  list,
  initial,
  asset,
}: {
  v: Machine;
  list: Machine[];
  initial?: Draft;
  asset?: Asset;
}) {
  const { account, saved, selected, update, low, issue } = usePrefs();
  const standalone = v.id === v.slug;
  const inGarage = saved.includes(v.id);
  const key = "mv-studio-view:" + (account?.id ?? "guest") + ":" + v.id;
  const frames = gallery(v.slug);
  const [state, setState] = useState(initial?.config ?? factory(asset));
  const [refresh, refreshList] = useState(0);
  const [resetCamera, bump] = useState(0);
  const [failed, fail] = useState<string[]>([]);
  const available = frames.filter((p) => !failed.includes(p.src));
  const [view, setView] = useState(() => {
    const defaults = { src: "", zoom: 1 };
    if (initial)
      return {
        src:
          frames.find((p) => p.src.endsWith("/" + initial.config.photo))?.src ??
          "",
        zoom: initial.config.zoom,
      };
    if (inGarage)
      try {
        const value = JSON.parse(localStorage.getItem(key) ?? "null");
        if (
          value &&
          frames.some((p) => p.src === value.src) &&
          Number.isFinite(value.zoom) &&
          value.zoom >= 1 &&
          value.zoom <= 2
        )
          return { src: String(value.src), zoom: Number(value.zoom) };
      } catch {
        /* Device preferences are optional. */
      }
    return defaults;
  });
  const photo = available.find((p) => p.src === view.src) ?? available[0];
  const [message, say] = useState("");
  const [show3d, enable] = useState(
    standalone || (!!initial && !!asset?.localPilot),
  );
  const [broken, disable] = useState(false);
  const place = useRef<Placement["current"]>(null);
  const [collapsed, collapse] = useState(false);
  const [camera, preset] = useState("Front quarter");
  const config = {
    ...state,
    zoom: view.zoom,
    photo: photo?.src.split("/").pop() ?? "",
  };
  function apply(next: Config) {
    setState(next);
    setView({
      src: frames.find((p) => p.src.endsWith("/" + next.photo))?.src ?? "",
      zoom: next.zoom,
    });
  }
  const interactive = !low && !broken && !!asset;
  const active = interactive && show3d;
  function save() {
    if (!inGarage) update({ saved: toggleId(saved, v.id) });
    try {
      if (photo)
        localStorage.setItem(
          key,
          JSON.stringify({ src: photo.src, zoom: view.zoom }),
        );
      say(photo ? "Photo preferences saved on this device." : "Vehicle saved.");
    } catch {
      say("Device preferences unavailable.");
    }
  }
  function choose(slug: string) {
    if (slug !== v.slug)
      window.history.replaceState(null, "", "/configurator/" + slug);
  }
  const family = list.filter((x) => x.kind === v.kind);
  const brands = [...new Set(family.map((x) => x.brand))].sort((a, b) =>
    collator.compare(brand(a), brand(b)),
  );
  const variants = family
    .filter((x) => x.brand === v.brand)
    .sort((a, b) => collator.compare(a.name, b.name));
  const ids = [v.id, ...selected.filter((id) => id !== v.id)].slice(0, 4);
  const stats = [
    ["Model year", v.model_year],
    ["Power", v.power_kw && v.power_kw + " kW"],
    ["Torque", v.torque_nm && v.torque_nm + " Nm"],
    ["Capacity", v.displacement_cc && v.displacement_cc + " cm\u00b3"],
    ["Fuel", v.fuel],
    ["Transmission", v.transmission],
  ]
    .filter(([, value]) => value != null)
    .slice(0, 4);
  return (
    <article className={active ? "mvRoom liveRoom" : "mvRoom"}>
      <div className="roomMain">
        <section>
          <div className="roomKicker">
            <small>
              MOTORVERSE /{" "}
              {active ? "3D workshop" : photo ? "Photo preview" : "Studio"}
            </small>
            <span>
              {v.competition_only ? "Competition" : label(v.category)}
            </span>
          </div>
          <h1>
            <span>{brand(v.brand)}</span> {v.name}
          </h1>
          {asset?.localPilot && (
            <p className="pilotNote">
              {asset.note ??
                "Local Yamaha R1M pilot / Exact model year unverified."}{" "}
            </p>
          )}
          <Viewer
            place={place}
            photo={photo}
            zoom={view.zoom}
            onZoom={(zoom) => setView({ ...view, zoom })}
            onFail={(src) => fail((old) => [...old, src])}
            model={active ? asset : undefined}
            config={config}
            reset={resetCamera}
            camera={camera}
            onModelFail={() => {
              disable(true);
              say("3D unavailable on this device.");
            }}
          />
          {active && (
            <div className="cameraBar">
              <label>
                Lighting
                <select
                  value={config.environment}
                  onChange={(e) =>
                    setState({
                      ...config,
                      environment:
                        e.target.value === "studio" ? "studio" : "garage",
                    })
                  }
                >
                  <option value="garage">Dark garage</option>
                  <option value="studio">Neutral studio</option>
                </select>
              </label>
              <button
                onClick={() => {
                  preset("Front quarter");
                  bump((n) => n + 1);
                }}
              >
                Reset camera
              </button>

              <label>
                Camera
                <select value={camera} onChange={(e) => preset(e.target.value)}>
                  {[
                    "Front quarter",
                    "Front",
                    "Profile",
                    "Left",
                    "Top",
                    "Windscreen",
                    "Rear",
                    "Rear quarter",
                  ].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            </div>
          )}
          <div className="roomCredit">
            {active ? (
              asset.localPilot ? (
                <>
                  <a href={asset.source}>
                    {v.name} by {asset.credit}
                  </a>{" "}
                  <a
                    href={
                      asset.licence === "CC BY-SA 4.0"
                        ? "https://creativecommons.org/licenses/by-sa/4.0/"
                        : asset.licence === "CC0 1.0"
                          ? "https://creativecommons.org/publicdomain/zero/1.0/"
                          : "https://creativecommons.org/licenses/by/4.0/"
                    }
                  >
                    {asset.licence}
                  </a>{" "}
                  /{" "}
                  {asset.licence === "CC BY-SA 4.0"
                    ? "Adapted under the same licence. Decoded Draco, converted textures to PNG, separated materials and omitted the shadow card."
                    : asset.note
                      ? "Adapted geometry and material groups."
                      : "Adapted static pose, geometry, finishes and UVs."}
                </>
              ) : (
                asset.credit + " / " + asset.licence
              )
            ) : photo ? (
              <>
                {v.brand === "demo"
                  ? "Illustrative reference for a fictional entry"
                  : photo.alt}{" "}
                / {photo.credit}{" "}
                {photo.preview ? (
                  ""
                ) : (
                  <a
                    href={
                      photo.group === "Archive"
                        ? "/images/heritage/CREDITS.md"
                        : "https://github.com/SpMonish84/MOTORVERSE/blob/main/docs/ASSETS.md"
                    }
                  >
                    Image credits
                  </a>
                )}
              </>
            ) : (
              "No approved image for this configuration."
            )}
          </div>
        </section>
        <aside aria-label="Studio configuration">
          {active && (
            <button
              className="foldPanel"
              aria-expanded={!collapsed}
              onClick={() => collapse(!collapsed)}
            >
              {collapsed ? "Show controls" : "Hide controls"}
            </button>
          )}
          <div
            className={active && collapsed ? "workPanel folded" : "workPanel"}
          >
            <details open={!active} className="vehiclePicker">
              <summary>Choose your vehicle</summary>

              <div className="roomTypes">
                {["car", "bike"].map((k) => (
                  <button
                    key={k}
                    aria-pressed={v.kind === k}
                    onClick={() => {
                      if (k !== v.kind) {
                        const first =
                          list.find(
                            (x) => x.kind === k && gallery(x.slug).length,
                          ) ?? list.find((x) => x.kind === k);
                        if (first) choose(first.slug);
                      }
                    }}
                  >
                    {k === "car" ? "Cars" : "Motorcycles"}
                  </button>
                ))}
              </div>
              <label>
                Manufacturer
                <select
                  value={v.brand}
                  onChange={(e) =>
                    choose(family.find((x) => x.brand === e.target.value)!.slug)
                  }
                >
                  {brands.map((b) => (
                    <option key={b} value={b}>
                      {brand(b)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Model
                <select value={v.slug} onChange={(e) => choose(e.target.value)}>
                  {variants.map((m) => (
                    <option key={m.id} value={m.slug}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
            </details>
            {interactive && !standalone && (
              <button aria-pressed={active} onClick={() => enable(!active)}>
                {active
                  ? "Photography"
                  : asset.localPilot
                    ? "View local 3D pilot"
                    : "View in 3D"}
              </button>
            )}
            {!active && available.length > 1 && (
              <label>
                Photographed views
                <select
                  value={photo.src}
                  onChange={(e) => setView({ src: e.target.value, zoom: 1 })}
                >
                  {available.map((p) => (
                    <option key={p.src} value={p.src}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {(!standalone || active) && (
              <Workshop
                place={place}
                aim={(next) => {
                  preset(next);
                  bump((n) => n + 1);
                }}
                standalone={standalone}
                slug={v.slug}
                vehicle={v.id}
                initial={initial}
                config={config}
                change={apply}
                asset={active ? asset : undefined}
                reset={() => {
                  apply(factory(asset));
                  preset("Front quarter");
                  bump((n) => n + 1);
                }}
                onSaved={() => refreshList((n) => n + 1)}
              />
            )}
            {!standalone && (
              <>
                <button className="roomSave" onClick={save}>
                  {inGarage ? <Check /> : <Bookmark />}
                  {inGarage
                    ? photo
                      ? "Save photo preferences"
                      : "In garage"
                    : "Save to garage"}
                </button>
                <button
                  onClick={() => {
                    setView({ src: "", zoom: 1 });
                    enable(false);
                    preset("Front quarter");
                    say("");
                  }}
                >
                  <RotateCcw />
                  Reset view
                </button>
              </>
            )}
            <p role="status">
              {issue || message || (inGarage ? "Saved in your garage" : "")}
            </p>
            {!standalone && (
              <div className="roomLinks">
                <Link prefetch={false} href={href(v)}>
                  Vehicle details <ArrowUpRight />
                </Link>
                <Link prefetch={false} href={"/compare?ids=" + ids.join(",")}>
                  Compare <ArrowUpRight />
                </Link>
              </div>
            )}
          </div>
        </aside>
      </div>
      {!standalone && (
        <section className="roomSpecs">
          <h2>Specifications</h2>
          {stats.length ? (
            <dl>
              {stats.map(([name, value]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p>Specifications await verification.</p>
          )}
          <Link prefetch={false} href={href(v) + "#specifications"}>
            View specifications and sources &rarr;
          </Link>
        </section>
      )}
      <section className="roomGarage">
        <h2>Personal garage</h2>
        {list
          .filter((m) => saved.includes(m.id))
          .map((m) => (
            <button key={m.id} onClick={() => choose(m.slug)}>
              {brand(m.brand)} {m.name}
            </button>
          ))}
        <BuildList refresh={refresh} />
        <Garage />
        <Link prefetch={false} href="/configurator/gt">
          Original GT concept
        </Link>
        <Link prefetch={false} href="/configurator/r-sport">
          Original R-Sport concept
        </Link>
      </section>
    </article>
  );
}
