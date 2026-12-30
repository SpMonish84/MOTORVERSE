"use client";
import { useState } from "react";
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
import { gallery, models } from "./registry";
import "./showroom.css";

const brand = (id: string) =>
  id === "mclaren"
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
  if (isError) return <Failure retry={() => refetch()} />;
  if (!data || !ready || !checked)
    return (
      <section className="mvRoom">
        <h1>MOTORVERSE Studio</h1>
        <Loading />
      </section>
    );
  const list = data.items;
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
  return <Room key={v.id + (account?.id ?? "guest")} v={v} list={list} />;
}

function Room({ v, list }: { v: Machine; list: Machine[] }) {
  const { account, saved, selected, update, low, issue } = usePrefs();
  const inGarage = saved.includes(v.id);
  const key = "mv-studio-view:" + (account?.id ?? "guest") + ":" + v.id;
  const frames = gallery(v.slug);
  const asset = models[v.slug];
  const [failed, fail] = useState<string[]>([]);
  const available = frames.filter((p) => !failed.includes(p.src));
  const [view, setView] = useState(() => {
    const defaults = { src: "", zoom: 1 };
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
  const [show3d, enable] = useState(false);
  const [broken, disable] = useState(false);
  const [camera, preset] = useState("Front quarter");
  const interactive = !low && !broken && asset?.status === "approved";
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
    <article className="mvRoom">
      <div className="roomMain">
        <section>
          <div className="roomKicker">
            <small>MOTORVERSE / STUDIO</small>
            <span>
              {v.competition_only ? "Competition" : label(v.category)}
            </span>
          </div>
          <h1>
            <span>{brand(v.brand)}</span> {v.name}
          </h1>
          <Viewer
            photo={photo}
            zoom={view.zoom}
            onZoom={(zoom) => setView({ ...view, zoom })}
            onFail={(src) => fail((old) => [...old, src])}
            model={active ? asset.src : undefined}
            camera={camera}
            onModelFail={() => {
              disable(true);
              say("3D unavailable on this device.");
            }}
          />
          <div className="roomCredit">
            {active ? (
              asset.credit + " / " + asset.licence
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
          <h2>Choose your vehicle</h2>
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
          {interactive && (
            <button aria-pressed={active} onClick={() => enable(!active)}>
              {active ? "Photography" : "View in 3D"}
            </button>
          )}
          {active ? (
            <label>
              Camera
              <select value={camera} onChange={(e) => preset(e.target.value)}>
                {["Front quarter", "Profile", "Rear quarter"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          ) : (
            available.length > 1 && (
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
            )
          )}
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
          <p role="status">
            {issue || message || (inGarage ? "Saved in your garage" : "")}
          </p>
          <div className="roomLinks">
            <Link prefetch={false} href={href(v)}>
              Vehicle details <ArrowUpRight />
            </Link>
            <Link prefetch={false} href={"/compare?ids=" + ids.join(",")}>
              Compare <ArrowUpRight />
            </Link>
          </div>
        </aside>
      </div>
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
      <section className="roomGarage">
        <h2>Personal garage</h2>
        {list
          .filter((m) => saved.includes(m.id))
          .map((m) => (
            <button key={m.id} onClick={() => choose(m.slug)}>
              {brand(m.brand)} {m.name}
            </button>
          ))}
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
