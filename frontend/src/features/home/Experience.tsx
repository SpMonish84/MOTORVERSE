"use client";
import { VehiclePhoto } from "../showroom/VehiclePhoto";
import { ModelName } from "@/components/ModelName";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  usePrefs,
  useLoadPrefs,
  remember,
  toggleId,
} from "@/stores/preferences";
import { href } from "@/services/discovery";
import { useEffect, useState, useRef, type ReactNode } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import {
  ArrowRight,
  Search,
  UserRound,
  Menu,
  X,
  Warehouse,
} from "lucide-react";
import { Hero } from "./Hero";
import { Split, Engineering, Studio, Racing } from "./Editorial";
import { Featured, Comparison, Save, Detail } from "./Collection";
import { Wordmark } from "@/components/brand/Wordmark";
import { useReveals } from "@/animations/useReveals";
import { catalogue, type Machine, title } from "@/services/catalog";

const names: Record<string, string> = {
  car: "Cars",
  bike: "Motorcycles",
  search: "Search",
  garage: "Garage",

  menu: "Menu",
  detail: "Machine",
  hypercar: "Hypercars",
  "formula-1": "Formula 1",
  motogp: "MotoGP",
  worldsbk: "World Superbike",
  endurance: "Endurance",
};
// Restoration can run after hydration. Only handle the original document load.
let handledReload = false;
function Home() {
  const router = useRouter();
  useLoadPrefs();
  useReveals();
  const modal = useRef<HTMLDialogElement>(null),
    header = useRef<HTMLElement>(null);
  const [panel, setPanel] = useState(""),
    [text, setText] = useState(""),
    [current, setCurrent] = useState<Machine>(),
    [first, setFirst] = useState<Machine>();
  const { saved, temporary, selected, update, account, issue } = usePrefs();
  const { data, isError, refetch } = useQuery({
    queryKey: ["catalogue"],
    queryFn: catalogue,
  });
  const list = data?.items ?? [];
  useEffect(() => {
    const navigation = performance.getEntriesByType("navigation")[0] as
      PerformanceNavigationTiming | undefined;
    if (
      !handledReload &&
      navigation?.type === "reload" &&
      location.pathname === "/" &&
      (!location.hash || data || isError) &&
      new URL(navigation.name).pathname === "/"
    ) {
      const previous = history.scrollRestoration;
      history.scrollRestoration = "manual";
      let frame = 0;
      function reset() {
        frame = requestAnimationFrame(() => {
          handledReload = true;
          if (location.pathname === "/") {
            if (location.hash)
              document
                .getElementById(location.hash.slice(1))
                ?.scrollIntoView({ block: "start", behavior: "instant" });
            else window.scrollTo({ top: 0, behavior: "instant" });
          }
          history.scrollRestoration = previous;
        });
      }
      if (document.readyState === "complete") reset();
      else window.addEventListener("pageshow", reset, { once: true });
      return () => {
        window.removeEventListener("pageshow", reset);
        cancelAnimationFrame(frame);
        if (!handledReload) history.scrollRestoration = previous;
      };
    }
  }, [data, isError]);
  useEffect(() => {
    function scroll() {
      const head = header.current!;
      head.classList.toggle("solid", scrollY > 32);
      for (const a of head.querySelectorAll<HTMLAnchorElement>("nav a")) {
        const section =
          a.hash && document.querySelector(a.hash)?.getBoundingClientRect();
        if (section && section.top < 130 && section.bottom > 130)
          a.setAttribute("aria-current", "location");
        else a.removeAttribute("aria-current");
      }
    }
    scroll();
    window.addEventListener("scroll", scroll, { passive: true });
    return () => window.removeEventListener("scroll", scroll);
  }, []);
  function open(name: string, trigger?: HTMLButtonElement) {
    setPanel(name);
    setText("");
    const dialog = modal.current!;
    if (!dialog.open) {
      trigger?.focus({ preventScroll: true });
      dialog.showModal();
    }
    dialog.scrollTop = 0;
    requestAnimationFrame(() => {
      (
        dialog.querySelector<HTMLInputElement>("input") ||
        dialog.querySelector("button")
      )?.focus();
    });
  }
  const close = () => modal.current?.close();
  function inspect(v: Machine) {
    remember(v.id);
    setCurrent(v);
    open("detail");
  }
  function choose(v: Machine) {
    update({
      selected: [v.id, ...selected.filter((id) => id !== v.id)].slice(0, 4),
    });
    setFirst(v);
    close();
    const compare = document.getElementById("compare");
    if (location.hash !== "#compare") history.pushState(null, "", "#compare");
    compare?.scrollIntoView({ block: "start" });
    compare?.focus({ preventScroll: true });
  }
  function save(v: Machine) {
    update({ saved: toggleId(saved, v.id) });
  }
  function control(v: Machine) {
    return <Save saved={saved.includes(v.id)} toggle={() => save(v)} />;
  }
  function status(content: ReactNode) {
    if (isError)
      return (
        <div role="alert">
          Catalogue unavailable.{" "}
          <button className="retry" onClick={() => refetch()}>
            Try again
          </button>
        </div>
      );
    if (!data)
      return (
        <p role="status" className="loading">
          Loading machines…
        </p>
      );
    if (!list.length) return <p>No machines published yet.</p>;
    return content;
  }
  const matches = list.filter(
    (v) =>
      (panel === "search" ||
        panel === v.kind ||
        panel === v.category ||
        (panel === "garage" && saved.includes(v.id))) &&
      [title(v), v.category]
        .join(" ")
        .toLowerCase()
        .includes(text.trim().toLowerCase()),
  );
  function openResult(vehicle: Machine) {
    close();
    router.push(href(vehicle) + "#specifications");
  }
  const links = (
    <>
      <Link href="/cars">Cars</Link>
      <Link href="/motorcycles">Motorcycles</Link>
      <Link href="/discover">Discover</Link>
      <a href="#motorsport" onClick={close}>
        Motorsport
      </a>
      <a href="#compare" onClick={close}>
        Compare
      </a>
    </>
  );
  return (
    <>
      <a className="skip" href="#home">
        Skip to content
      </a>
      <header ref={header}>
        <a href="#home" aria-label="Motorverse home">
          <Wordmark />
        </a>
        <nav aria-label="Main">{links}</nav>
        <div className="tools">
          <button
            aria-label="Search"
            onClick={(event) => open("search", event.currentTarget)}
          >
            <Search />
          </button>
          <button
            className="desktop"
            aria-label="Garage"
            onClick={(event) => open("garage", event.currentTarget)}
          >
            <Warehouse />
            {saved.length > 0 && <i />}
          </button>
          <button
            className="desktop"
            aria-label={account ? "Account" : "Log in"}
            onClick={() => location.assign(account ? "/account" : "/login")}
          >
            <UserRound />
          </button>
          <button
            className="mobile"
            aria-label="Open menu"
            onClick={(event) => open("menu", event.currentTarget)}
          >
            <Menu />
          </button>
        </div>
      </header>
      <main>
        <Hero browse={open} />
        <Split
          browse={(k) => router.push(k === "car" ? "/cars" : "/motorcycles")}
        />
        <section id="featured" className="featured blockSpace">
          <p className="eyebrow">From the catalogue</p>
          {status(
            <Featured
              featured={data?.featured ?? []}
              list={list}
              inspect={inspect}
              choose={choose}
            />,
          )}
        </section>
        <Engineering />
        <Studio />
        <Racing browse={open} />
        <section className="compare blockSpace" id="compare" tabIndex={-1}>
          <p className="eyebrow">Compare</p>
          <h2>
            Side by side<em>.</em>
          </h2>
          <Link href="/compare">Four-vehicle studio →</Link>{" "}
          <Link href="/brands/yamaha">Yamaha heritage →</Link>
          {status(
            <Comparison
              key={first?.id}
              initial={first ?? list.find((v) => v.id === selected[0])}
              second={list.find((v) => v.id === selected[1])}
              list={list}
            />,
          )}
        </section>
        <section className="garage blockSpace">
          {issue && <p role="alert">{issue}</p>}
          <p className="eyebrow">Personal garage</p>
          <h2>
            Your machines.
            <br />
            Your garage<em>.</em>
          </h2>
          <p>
            Save your shortlist here. Sign in to access your garage and Studio
            builds across devices.
          </p>
          <button
            className="cta"
            onClick={(event) => open("garage", event.currentTarget)}
          >
            Open garage <ArrowRight size={18} />
          </button>
        </section>
      </main>
      <footer>
        <Wordmark />
        <div className="between">
          <strong>Two Wheels. Four Wheels. One Passion.</strong>
          <nav aria-label="Footer">{links}</nav>
        </div>
        <div className="between">
          <p>© 2026 MOTORVERSE · Independent portfolio demonstration</p>
          <div>
            <a href="https://github.com/SpMonish84/MOTORVERSE#readme">
              About on GitHub ↗
            </a>
            <a href="https://github.com/SpMonish84/MOTORVERSE/blob/main/docs/ASSETS.md">
              Asset credits ↗
            </a>
          </div>
        </div>
      </footer>
      <dialog
        ref={modal}
        aria-labelledby="dialog-title"
        onClose={() => setPanel("")}
      >
        <div className="between">
          <h2 id="dialog-title">{names[panel]}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {panel === "menu" ? (
          <nav aria-label="Mobile">
            <button onClick={() => open("car")}>Cars</button>
            <button onClick={() => open("bike")}>Motorcycles</button>
            <Link href="/cars">Car catalogue</Link>
            <Link href="/motorcycles">Bike catalogue</Link>
            <Link href="/discover">Discover</Link>
            <a href="#motorsport" onClick={close}>
              Motorsport
            </a>
            <a href="#compare" onClick={close}>
              Compare
            </a>
            <button onClick={(event) => open("garage", event.currentTarget)}>
              Garage
            </button>
            <button
              onClick={() => location.assign(account ? "/account" : "/login")}
            >
              {account ? "Account" : "Log in"}
            </button>
          </nav>
        ) : panel === "detail" && current ? (
          <>
            <Link href={href(current)}>Full details</Link>
            <Detail vehicle={current} choose={choose} />
            {control(current)}
            <button onClick={(event) => open("search", event.currentTarget)}>
              Browse all
            </button>
          </>
        ) : (
          panel &&
          status(
            <>
              {panel === "garage" && (
                <p>
                  {temporary
                    ? "Shortlist available for this session only."
                    : account
                      ? "Saved to your account."
                      : "Saved on this device."}
                </p>
              )}
              {(panel === "car" || panel === "bike" || panel === "search") && (
                <div className="between">
                  {panel !== "bike" && (
                    <Link href={"/cars?q=" + encodeURIComponent(text)}>
                      Car catalogue
                    </Link>
                  )}
                  {panel !== "car" && (
                    <Link href={"/motorcycles?q=" + encodeURIComponent(text)}>
                      Bike catalogue
                    </Link>
                  )}
                </div>
              )}
              <input
                aria-label="Filter machines"
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.nativeEvent.isComposing &&
                    matches[0]
                  ) {
                    e.preventDefault();
                    openResult(matches[0]);
                  }
                }}
                placeholder="Search by brand, model or category"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              {!matches.length && (
                <p>
                  {panel === "garage" && !text
                    ? "Choose the bookmark beside a machine to save it."
                    : "No matching machines."}
                </p>
              )}
              {matches.map((v) => (
                <div className="result" key={v.id}>
                  <button
                    onClick={() =>
                      panel === "garage" && !text ? inspect(v) : openResult(v)
                    }
                  >
                    <span>
                      <VehiclePhoto slug={v.slug} />
                      <ModelName text={title(v)} />
                    </span>
                    <small>{v.category}</small>
                  </button>
                  {control(v)}
                </div>
              ))}
              {panel !== "search" && (
                <button
                  className="cta"
                  onClick={(event) => open("search", event.currentTarget)}
                >
                  Browse all <ArrowRight />
                </button>
              )}
            </>,
          )
        )}
      </dialog>
    </>
  );
}
export default function Experience() {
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
      <Home />
    </QueryClientProvider>
  );
}
