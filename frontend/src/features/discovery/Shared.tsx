"use client";
import { Pending } from "@/components/Pending";
import { ModelName } from "@/components/ModelName";
import { usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  useQuery,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, Menu, X, Warehouse, Scale } from "lucide-react";
import { BrandHome, Wordmark } from "@/components/brand/Wordmark";
import { useLoadPrefs, usePrefs, toggleId } from "@/stores/preferences";
import { type Machine, title } from "@/services/catalog";
import { href, label, selection, price } from "@/services/discovery";
import { Save, Comparison } from "../home/Collection";

export function Loading() {
  return (
    <div className="skeleton">
      <Pending local label="Loading machines" />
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
import { publicPhotos } from "../showroom/media";
import { VehiclePhoto } from "../showroom/VehiclePhoto";
function Artwork({ v }: { v: Machine }) {
  return (
    <VehiclePhoto
      slug={v.slug}
      localOnly
      view="card"
      fallback={<Fallback v={v} />}
    />
  );
}
function Fallback({ v }: { v: Machine }) {
  const [failed, set] = useState(false);
  const { low, ready } = usePrefs();
  const id = publicPhotos[v.slug]?.[0]?.src.split("/").pop()?.split(".")[0];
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
  if (v.slug.startsWith("yamaha-")) {
    const photo = publicPhotos[v.slug]?.[0];
    return (
      <div className="art">
        {ready && !low && photo && !failed ? (
          <Image
            fill
            sizes="33vw"
            src={photo.src}
            alt={photo.alt}
            onError={() => set(true)}
          />
        ) : (
          <span>{v.variant || v.name} · Archive</span>
        )}
      </div>
    );
  }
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
export function Controls({ v }: { v: Machine }) {
  const { selected, saved, update } = usePrefs();
  const on = selected.includes(v.id);
  return (
    <div className="cardActions">
      <button
        aria-pressed={on}
        disabled={!on && selected.length >= 4}
        onClick={() =>
          update({
            selected: on
              ? selected.filter((id) => id !== v.id)
              : [...selected, v.id],
          })
        }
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
            <ModelName text={title(v)} /> <ArrowUpRight size={22} />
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
                <VehiclePhoto slug={v.slug} />
                <span>
                  <ModelName text={title(v)} />
                </span>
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
      <Link href="/compare">Studio {selected.length}/4</Link>
      <button onClick={() => update({ selected: [] })}>Clear</button>
      <button
        className="cta"
        disabled={data?.length !== 2}
        onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          modal.current?.showModal();
        }}
      >
        {selected.length <= 2
          ? "Compare " + selected.length + "/2"
          : "Pair only"}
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
  const { low, temporary, update, selected, account, issue } = usePrefs();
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
      <Link href={account ? "/account" : "/login"}>
        {account ? "Account" : "Log in"}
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
        <BrandHome />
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
      {issue && <p role="alert">{issue}</p>}
      <dialog ref={modal} aria-label={garage ? "Garage" : "Menu"}>
        <button aria-label="Close" onClick={() => modal.current?.close()}>
          <X />
        </button>
        {garage ? (
          <>
            <Link href="/configurator" onClick={() => modal.current?.close()}>
              Studio builds →
            </Link>
            <Link href={account ? "/account/garage" : "/login"}>
              {account ? "My garage" : "Log in"}
            </Link>
            <Shelf garage />
          </>
        ) : (
          <>
            <nav onClick={() => modal.current?.close()}>
              <Link href="/configurator">Studio</Link>
              {links}
              <Link href="/compare">Compare</Link>
              <Link href="/brands/yamaha">Yamaha</Link>
            </nav>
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
        <Link href="/configurator">Studio</Link>
        <Link href="/brands/yamaha">Yamaha</Link>
        <Link href={account ? "/account" : "/login"}>
          {account ? "Account" : "Log in"}
        </Link>
        <BrandHome>MOTORVERSE · Home</BrandHome>
      </footer>
      {path !== "/compare" && <Tray />}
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
