"use client";
import { usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  useQuery,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, Menu, X, Warehouse, Scale } from "lucide-react";
import { Wordmark } from "@/components/brand/Wordmark";
import {
  useLoadPrefs,
  usePrefs,
  remember,
  toggleId,
} from "@/stores/preferences";
import { type Machine, title, request, machine } from "@/services/catalog";
import {
  href,
  label,
  selection,
  price,
  matches,
  type Kind,
} from "@/services/discovery";
import { Save, Comparison } from "../home/Collection";

export function Loading() {
  return (
    <div className="skeleton" role="status">
      Loading machines…
    </div>
  );
}
export function Failure({
  retry,
  message,
}: {
  retry: () => void;
  message?: string;
}) {
  return (
    <div role="alert" className="notice">
      {message || "Cannot reach catalogue."}{" "}
      <button onClick={retry}>Try again</button>
    </div>
  );
}
const images: Record<string, string> = {
  "porsche-911-gt3-rs": "eUDs6kqCxig",
  "bmw-s-1000-rr": "QrAHF1MMsW0",
  "ferrari-296-gtb": "HLWuzJQES8A",
};
function Artwork({ v }: { v: Machine }) {
  const [failed, set] = useState(false);
  const { low, ready } = usePrefs();
  const id = images[v.slug];
  const accents: Record<string, string> = {
    "lamborghini-revuelto": "hero/scarlet",
    "ferrari-sf90-stradale": "engineering/engine",
    "mercedes-amg-gt": "cars/road",
    "nissan-gt-r-nismo": "engineering/engine",
    "toyota-gr-supra": "hero/scarlet",
    "bmw-m5": "garage/studio",
    "bentley-continental-gt": "cars/road",
    "koenigsegg-jesko": "engineering/engine",
    "pagani-utopia": "hero/scarlet",
    "lotus-evija": "hero/tunnel",
    "ducati-panigale-v4": "hero/rider",
    "kawasaki-ninja-zx-10r": "engineering/brakes",
    "bmw-r-1300-gs": "engineering/brakes",
    "ducati-streetfighter-v4": "motorcycles/street",
    "ktm-1390-super-duke-r": "engineering/brakes",
    "ducati-desmosedici-gp": "motorcycles/apex",
    "ktm-rc16": "motorsport/circuit",
    "demo-le-mans-hypercar": "motorsport/circuit",
  };
  const file = id
    ? "catalogue/" + id
    : accents[v.slug] ||
      (v.competition_only
        ? v.kind === "bike"
          ? "motorsport/rider"
          : "motorsport/formula"
        : v.kind === "bike"
          ? v.category === "superbike"
            ? "hero/rider"
            : "motorcycles/street"
          : v.category === "electric"
            ? "cars/electric"
            : v.category === "hypercar"
              ? "hero/tunnel"
              : "cars/twilight");
  return (
    <div className="art">
      {!failed && ready && (!low || id) ? (
        <>
          <Image
            src={"/images/" + file + ".webp"}
            fill
            sizes={
              low
                ? "240px"
                : "(max-width: 650px) 94vw, (max-width: 1050px) 46vw, 32vw"
            }
            alt={id ? title(v) + " model reference, year may differ" : ""}
            onError={() => set(true)}
          />
          <span>
            {id
              ? v.brand === "porsche"
                ? "Model render"
                : "Model reference"
              : "Editorial image"}
          </span>
        </>
      ) : (
        <>
          <Wordmark />
          <span>{low ? "Low data" : "No image"}</span>
        </>
      )}
    </div>
  );
}
function Controls({ v }: { v: Machine }) {
  const { selected, saved, update } = usePrefs();
  const on = selected.includes(v.id);
  return (
    <div className="cardActions">
      <button
        aria-pressed={on}
        disabled={!on && selected.length >= 2}
        onClick={() => update({ selected: toggleId(selected, v.id).reverse() })}
      >
        <Scale size={17} />
        {on ? "Selected" : "Compare"}
      </button>
      <Save
        saved={saved.includes(v.id)}
        toggle={() => update({ saved: toggleId(saved, v.id) })}
      />
    </div>
  );
}
export function Card({ v, reasons }: { v: Machine; reasons?: string[] }) {
  return (
    <article className="machine">
      <Link prefetch={false} href={href(v)}>
        <Artwork v={v} />
        <div className="identity">
          <small>
            {label(v.category)} ·{" "}
            {v.competition_only
              ? "Track only"
              : v.road_legal
                ? "Road"
                : "Use unconfirmed"}
          </small>
          <h3>
            {title(v)} <ArrowUpRight size={22} />
          </h3>
          <p>
            {[v.model_year, v.power_kw && v.power_kw + " kW", v.fuel, price(v)]
              .filter(Boolean)
              .join(" · ") || "Specifications pending"}
          </p>
          {reasons?.map((x) => (
            <p key={x}>{x}</p>
          ))}
        </div>
      </Link>
      <Controls v={v} />
    </article>
  );
}
function useSelection(ids: string[]) {
  return useQuery({
    queryKey: ["selection", ids],
    queryFn: ({ signal }) => selection(ids, signal),
    enabled: !!ids.length,
    staleTime: 15000,
  });
}
function Shelf({ garage = false }: { garage?: boolean }) {
  const { saved, recent, update } = usePrefs();
  const ids = garage ? saved : recent;
  const { data, isError, refetch } = useSelection(ids.slice(0, 48));
  if (!ids.length)
    return garage ? <p>Bookmark a machine to start your garage.</p> : null;
  if (isError) return <Failure retry={refetch} />;
  if (!data) return <Loading />;
  return (
    <section className="shelf">
      <div className="between">
        <h2>{garage ? "Saved machines" : "Recently viewed"}</h2>
        {!garage && (
          <button onClick={() => update({ recent: [] })}>Clear history</button>
        )}
      </div>
      {ids.slice(0, 48).map((id) => {
        const v = data.find((x) => x.id === id);
        return (
          <div className="between" key={id}>
            {v ? (
              <Link href={href(v)} prefetch={false}>
                {title(v)}
              </Link>
            ) : (
              <span>Unavailable machine</span>
            )}
            <button
              aria-label={"Remove " + (v ? title(v) : "unavailable")}
              onClick={() =>
                update({
                  [garage ? "saved" : "recent"]: ids.filter((x) => x !== id),
                })
              }
            >
              <X size={19} />
            </button>
          </div>
        );
      })}
    </section>
  );
}
function Tray() {
  const { selected, update } = usePrefs();
  const { data, isError, refetch } = useSelection(selected);
  const modal = useRef<HTMLDialogElement>(null);
  if (!selected.length) return null;
  return (
    <aside className="tray" aria-label="Comparison tray">
      <div>
        {selected.map((id) => (
          <button
            key={id}
            onClick={() =>
              update({ selected: selected.filter((x) => x !== id) })
            }
          >
            {data?.find((x) => x.id === id)?.name ??
              (data ? "Unavailable" : "Loading…")}{" "}
            <X size={16} />
          </button>
        ))}
      </div>
      {isError && <button onClick={() => refetch()}>Retry</button>}
      <button onClick={() => update({ selected: [] })}>Clear</button>
      <button
        className="cta"
        disabled={data?.length !== 2}
        onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          modal.current?.showModal();
        }}
      >
        Compare {selected.length}/2
      </button>
      <dialog aria-label="Side by side" ref={modal}>
        <button
          aria-label="Close comparison"
          onClick={() => modal.current?.close()}
        >
          <X />
        </button>
        {data?.length === 2 && (
          <Comparison list={data} initial={data[0]} second={data[1]} />
        )}
      </dialog>
    </aside>
  );
}
function Frame({ children }: { children: ReactNode }) {
  const path = usePathname();
  useLoadPrefs();
  const { low, temporary, update, selected } = usePrefs();
  const modal = useRef<HTMLDialogElement>(null);
  const [garage, show] = useState(false);
  function open(g: boolean, trigger: HTMLButtonElement) {
    trigger.focus({ preventScroll: true });
    show(g);
    modal.current?.showModal();
  }
  const links = (
    <>
      <Link aria-current={path === "/cars" ? "page" : undefined} href="/cars">
        Cars
      </Link>
      <Link
        aria-current={path === "/motorcycles" ? "page" : undefined}
        href="/motorcycles"
      >
        Motorcycles
      </Link>
      <Link
        aria-current={path === "/discover" ? "page" : undefined}
        href="/discover"
      >
        Find my machine
      </Link>
      <Link href="/#motorsport">Motorsport</Link>
    </>
  );
  return (
    <div
      className={
        "discovery" + (low ? " lite" : "") + (selected.length ? " hasTray" : "")
      }
    >
      <a className="skip" href="#catalogue">
        Skip to catalogue
      </a>
      <header className="solid">
        <Link aria-label="Motorverse home" href="/">
          <Wordmark />
        </Link>
        <nav aria-label="Catalogue">{links}</nav>
        <div className="tools">
          <button
            className="desktop dataSwitch"
            aria-pressed={low}
            onClick={() => update({ low: !low })}
          >
            Low data
          </button>
          <button
            aria-label="Garage"
            onClick={(event) => open(true, event.currentTarget)}
          >
            <Warehouse />
          </button>
          <button
            className="mobile"
            aria-label="Menu"
            onClick={(event) => open(false, event.currentTarget)}
          >
            <Menu />
          </button>
        </div>
      </header>
      <dialog ref={modal} aria-label={garage ? "Garage" : "Menu"}>
        <button aria-label="Close" onClick={() => modal.current?.close()}>
          <X />
        </button>
        {garage ? (
          <Shelf garage />
        ) : (
          <>
            <nav onClick={() => modal.current?.close()}>{links}</nav>
            <button aria-pressed={low} onClick={() => update({ low: !low })}>
              Low data · {low ? "On" : "Off"}
            </button>
          </>
        )}
      </dialog>
      <main id="catalogue">
        {temporary && (
          <p role="status">
            Device storage unavailable. Changes are temporary.
          </p>
        )}
        {children}
        <Shelf />
      </main>
      <footer>
        <nav aria-label="More">{links}</nav>
        <Link href="/">MOTORVERSE · Home</Link>
      </footer>
      <Tray />
    </div>
  );
}
export function Shell({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            staleTime: 60000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <Frame>{children}</Frame>
    </QueryClientProvider>
  );
}
export function Details({ kind, slug }: { kind: Kind; slug: string }) {
  const path = "vehicles/" + encodeURIComponent(slug);
  const q = useQuery({
    queryKey: ["detail", slug],
    queryFn: ({ signal }) => request(path, machine, undefined, signal),
  });
  const v = q.data;
  const other = useQuery({
    queryKey: ["similar", slug],
    queryFn: ({ signal }) =>
      request(path + "/similar", matches, undefined, signal),
    enabled: v?.kind === kind,
  });
  useEffect(() => {
    if (v?.kind === kind) remember(v.id);
  }, [v, kind]);
  if (q.error) return <Failure retry={q.refetch} message={q.error.message} />;
  if (!v) return <Loading />;
  if (v.kind !== kind) return <Link href={href(v)}>Open {title(v)}</Link>;
  return (
    <section className="detail">
      <Link href={kind === "car" ? "/cars" : "/motorcycles"}>
        ← {kind === "car" ? "Cars" : "Motorcycles"}
      </Link>
      <div className="detailHead">
        <Artwork v={v} />
        <div>
          <small>
            {v.category} / {v.verification}
          </small>
          <h1>{title(v)}</h1>
          <p>
            {v.competition_only
              ? "Competition only"
              : v.road_legal
                ? "Road eligible in demo"
                : "Road status unknown"}
          </p>
          <p>
            {v.model_year} {v.fuel} {v.transmission} {price(v)}
          </p>
          {[
            [v.power_kw, "kW"],
            [v.torque_nm, "Nm"],
            [v.zero_100_s, "s · 0–100 km/h"],
            [v.displacement_cc, "cc"],
          ].map(
            ([n, unit]) =>
              n != null && (
                <p key={unit}>
                  {n} {unit}
                </p>
              ),
          )}
          {v.source_url?.startsWith("https://") ? (
            <a href={v.source_url}>Manufacturer source ↗</a>
          ) : (
            <p>Specifications await verification.</p>
          )}
          <Controls v={v} />
        </div>
      </div>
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
        <p>No suitable alternatives with matching eligibility yet.</p>
      )}
    </section>
  );
}
