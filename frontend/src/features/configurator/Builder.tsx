"use client";
import "./builder.css";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Component,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { mutate, usePrefs } from "@/stores/preferences";
import { Illustration } from "./Illustration";
import {
  manifest,
  encode,
  decode,
  conflict,
  levels,
  paints,
  move,
  readGarage,
  garageKey,
  type Timeline,
  type Slug,
  type Saves,
  type Build,
} from "./manifest";
import { useQuote, money } from "./pricing";
import type { Shot } from "./VehicleCanvas";
export class Boundary extends Component<
  { children: ReactNode; fail: () => void },
  { bad: boolean }
> {
  state = { bad: false };
  static getDerivedStateFromError() {
    return { bad: true };
  }
  componentDidCatch() {
    this.props.fail();
  }
  render() {
    return this.state.bad ? null : this.props.children;
  }
}
const View = dynamic(() => import("./VehicleCanvas"), {
  ssr: false,
  loading: () => <p>Preparing geometry…</p>,
});
export default function Builder({ slug }: { slug: Slug }) {
  const m = useMemo(() => manifest(slug), [slug]);
  const { ready, low, account, checked } = usePrefs();
  const [time, tick] = useState<Timeline>({
      now: m.defaults,
      past: [],
      future: [],
    }),
    [original, toggle] = useState(false),
    [group, choose] = useState("paint"),
    [stage, setStage] = useState(m.environments[0]),
    [quality, level] = useState("Auto"),
    [view, preset] = useState(m.views[0]),
    [reset, home] = useState(0),
    [spin, rotate] = useState(false),
    [failed, error] = useState(false),
    [active, live] = useState(false),
    [boot, start] = useState(false),
    [message, say] = useState(""),
    [name, label] = useState(""),
    [garage, store] = useState<Saves>([]),
    [open, expand] = useState(false),
    [wide, full] = useState(false),
    [folded, fold] = useState(false);
  const shot = useRef<Shot | null>(null),
    stageEl = useRef<HTMLDivElement>(null),
    session = "mv-session-" + slug;
  const setShot = useCallback((fn: Shot | null) => {
    shot.current = fn;
  }, []);
  const stop = useCallback(() => rotate(false), []),
    fail = useCallback(() => {
      error(true);
      rotate(false);
      live(false);
    }, []),
    loaded = useCallback(() => live(true), []);
  const b = time.now,
    shown = original ? m.defaults : b,
    code = encode(m, b);
  const { quote, options } = useQuote(m, b);
  const staticMode = quality === "Static" || (quality === "Auto" && low);
  const interactive = boot && ready && !failed && !staticMode;
  const changes = Object.keys(m.groups).filter((k) => b[k] !== m.defaults[k]);
  useEffect(() => {
    function restore() {
      const url = new URL(location.href);
      let saved: string | null = null;
      try {
        store(readGarage(localStorage.getItem(garageKey)));
        if (!account?.id) saved = localStorage.getItem(session);
      } catch {
        say("Device storage unavailable. Session only.");
      }
      const raw = url.searchParams.get("build") ?? saved;
      const ok =
        raw !== null && url.searchParams.getAll("build").length <= 1
          ? decode(m, raw)
          : null;
      if (raw !== null && !ok)
        say("Invalid or outdated build. Showing original.");
      tick({ past: [], now: ok || m.defaults, future: [] });
      toggle(false);
      start(true);
    }
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [m, session, account?.id]);
  useEffect(() => {
    if (!interactive) return;
    const probe = document.createElement("canvas").getContext("webgl2");
    if (!probe) {
      queueMicrotask(fail);
      return;
    }
    probe.getExtension("WEBGL_lose_context")?.loseContext();
    const timer = setTimeout(() => {
      if (!shot.current) fail();
    }, 18000);
    return () => clearTimeout(timer);
  }, [interactive, fail]);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") full(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  function commit(next: Build | "undo" | "redo") {
    const t = move(time, next),
      reason = conflict(m, t.now);
    if (reason) {
      say(reason);
      return;
    }
    tick(t);
    toggle(false);
    say("");
    const value = encode(m, t.now);
    history.replaceState(null, "", "?build=" + value);
    try {
      if (!account && checked) localStorage.setItem(session, value);
    } catch {
      say("Temporary changes only.");
    }
  }
  function update(items: Saves) {
    if (items.length > 32) {
      say("Garage full. Delete a build first.");
      return;
    }
    try {
      localStorage.setItem(garageKey, JSON.stringify(items));
      store(items);
      say("Garage updated on this device.");
    } catch {
      say("Could not save to device.");
    }
  }
  async function share() {
    const url = location.origin + location.pathname + "?build=" + code;
    try {
      await navigator.clipboard.writeText(url);
      say("Configuration link copied.");
    } catch {
      say(url);
    }
  }
  const total = quote.data?.total_cents;
  function capture() {
    if (!shot.current) return;
    try {
      const frame = shot.current(),
        out = document.createElement("canvas");
      out.width = 1280;
      const height = Math.round((1280 * frame.height) / frame.width);
      out.height = height + 212;
      const ctx = out.getContext("2d")!;
      ctx.fillStyle = "#111217";
      ctx.fillRect(0, 0, out.width, out.height);
      ctx.drawImage(frame, 0, 0, 1280, height);
      ctx.fillStyle = "white";
      ctx.font = "bold 30px sans-serif";
      ctx.fillText(
        "MOTORVERSE / " + m.name + "     " + money(total) + " · Simulated USD",
        40,
        height + 46,
      );
      ctx.font = "20px sans-serif";
      Object.entries(b).forEach(([k, v], i) =>
        ctx.fillText(
          k + " · " + v,
          40 + (i % 3) * 410,
          height + 85 + Math.floor(i / 3) * 31,
        ),
      );
      out.toBlob((blob) => {
        if (!blob) return say("Snapshot unavailable.");
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "motorverse-" + slug + ".png";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      });
    } catch {
      say("Capture unavailable. Try Print summary.");
    }
  }
  function camera(key: string) {
    preset(key);
    home(reset + 1);
    stop();
  }
  function graphics(key: string) {
    level(key);
    live(false);
    stop();
    error(false);
  }
  return (
    <div className={"builder" + (wide ? " expanded" : "")}>
      <div className="renderSide">
        <div
          className={
            "viewport " +
            (stage === "Pure White"
              ? "light"
              : stage === "Race Garage"
                ? "pit"
                : "")
          }
          ref={stageEl}
        >
          {interactive ? (
            <Boundary fail={fail}>
              <View
                model={m}
                build={shown}
                stage={stage}
                quality={quality}
                spin={spin}
                stop={stop}
                view={view}
                reset={reset}
                shot={setShot}
                loaded={loaded}
                fail={fail}
              />
            </Boundary>
          ) : (
            <Illustration model={m} build={shown} />
          )}
          <div className="modelName">
            <small>MOTORVERSE / CONCEPT</small>
            <h1>{m.name}</h1>
            <span>
              {original ? "Original" : shown.paint} ·{" "}
              {interactive ? (active ? "3D" : "Loading 3D") : "2D illustration"}
            </span>
          </div>
          <button
            className="expand"
            aria-pressed={wide}
            onClick={() => full(!wide)}
          >
            {wide ? "Exit fullscreen" : "Fullscreen"}
          </button>
          {!interactive && boot && (
            <div className="fallback">
              {failed ? "3D unavailable. " : "Static preview. "}
              <button onClick={() => graphics("Low")}>
                {failed ? "Retry 3D" : "Enable 3D"}
              </button>
            </div>
          )}
        </div>
        <div className="viewbar" aria-label="Studio controls" role="group">
          {interactive && (
            <>
              <label>
                Camera
                <select value={view} onChange={(e) => camera(e.target.value)}>
                  {m.views.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <button onClick={() => camera(m.views[0])}>Recenter</button>
              <button aria-pressed={spin} onClick={() => rotate(!spin)}>
                {spin ? "Pause" : "Orbit"}
              </button>
            </>
          )}
          <label>
            Environment
            <select value={stage} onChange={(e) => setStage(e.target.value)}>
              {m.environments.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            Graphics
            <select value={quality} onChange={(e) => graphics(e.target.value)}>
              {levels.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <div className={"panel" + (folded ? " folded" : "")} id="build-controls">
        <button
          className="fold"
          aria-expanded={!folded}
          onClick={() => fold(!folded)}
        >
          {folded ? "Expand controls" : "Collapse controls"}
        </button>
        <div className="bill" aria-live="polite">
          <div>
            <small>SIMULATED USD</small>
            <strong>
              {quote.isLoading || options.isLoading ? "Pricing…" : money(total)}
            </strong>
          </div>
          <button
            onClick={() => {
              fold(false);
              expand(!open);
            }}
            aria-expanded={open}
          >
            {open ? "Close summary" : "Build summary"}
          </button>
        </div>
        {(options.isError || quote.isError) && (
          <button
            onClick={() =>
              options.isError ? options.refetch() : quote.refetch()
            }
          >
            Pricing unavailable · Retry
          </button>
        )}
        <div className="history">
          <button disabled={!time.past.length} onClick={() => commit("undo")}>
            Undo
          </button>
          <button disabled={!time.future.length} onClick={() => commit("redo")}>
            Redo
          </button>
          <button onClick={() => commit(m.defaults)}>Reset all</button>
          <button aria-pressed={original} onClick={() => toggle(!original)}>
            {original ? "Show custom" : "Show original"}
          </button>
        </div>
        {original && (
          <p>Original preview · Prices and controls show your custom build.</p>
        )}
        <div className="parts">
          {Object.keys(m.groups).map((k) => (
            <button
              key={k}
              onClick={() => choose(k)}
              aria-pressed={group === k}
            >
              {k}
            </button>
          ))}
        </div>
        <h2>
          {group} <span>{b[group]}</span>
        </h2>
        <div className={"picks " + group}>
          {m.groups[group].map((value) => {
            const reason = conflict(m, { ...b, [group]: value }),
              delta = options.data?.options.find(
                (o) => o.group_key === group && o.code === value,
              )?.delta_cents;
            return (
              <button
                key={value}
                disabled={!!reason}
                aria-pressed={b[group] === value}
                onClick={() => commit({ ...b, [group]: value })}
              >
                {group === "paint" && (
                  <i style={{ background: paints[value] }} />
                )}
                {value}
                <span>
                  {delta === undefined
                    ? "—"
                    : delta
                      ? "+" + money(delta)
                      : "Included"}
                </span>
              </button>
            );
          })}
        </div>
        {[m.accessory, "wheels"].includes(group) && (
          <p>
            {m.groups[m.accessory][1]} requires Turbine wheels in this simulated
            package.
          </p>
        )}
        <button onClick={() => commit({ ...b, [group]: m.defaults[group] })}>
          Reset {group}
        </button>
        <div className={"summary " + (open ? "visible" : "")}>
          <h2>Build summary</h2>
          <p>MOTORVERSE {m.name} · Concept · Simulated USD</p>
          <p>
            Base {money(quote.data?.base_cents)} · Options{" "}
            {money(
              total === undefined ? undefined : total - quote.data!.base_cents,
            )}{" "}
            · Total {money(total)}
          </p>
          {Object.entries(b).map(([k, v]) => (
            <div key={k}>
              <span>
                {k} · {v}
              </span>
              <span>
                {money(
                  quote.data?.lines.find((line) => line.group_key === k)
                    ?.delta_cents,
                )}
              </span>
            </div>
          ))}
          <h3>{changes.length} changes</h3>
          {changes.map((k) => (
            <button
              key={k}
              onClick={() => commit({ ...b, [k]: m.defaults[k] })}
            >
              {m.defaults[k]} → {b[k]} · Reset {k}
            </button>
          ))}
          <p>Illustrative only. No tax, registration, or dealer quote.</p>
        </div>
        <div className="actions8">
          <button className="accent" onClick={share}>
            Copy link
          </button>
          <button onClick={() => print()}>Print summary</button>
          {interactive && active && !original && (
            <button onClick={capture}>Save PNG</button>
          )}
        </div>
        <p role="status">{message}</p>
        <h2>{account ? "Account builds" : "Local garage"}</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) {
              if (account) {
                void mutate("account/builds", { slug, name: name.trim(), code })
                  .then(() => say("Saved to your account."))
                  .catch((e) => say(e.message));
              } else update([...garage, { slug, name: name.trim(), code }]);
              label("");
            }
          }}
        >
          <input
            required
            maxLength={48}
            placeholder="Name this build"
            aria-label="Build name"
            value={name}
            onChange={(e) => label(e.target.value)}
          />
          <button disabled={!checked} className="accent">
            Save build
          </button>
        </form>
        {account ? (
          <Link href="/account/builds">Manage saved builds →</Link>
        ) : (
          garage.map((item, i) => (
            <div className="saveRow" key={i}>
              <strong>{item.name}</strong>
              {item.slug === slug ? (
                <button onClick={() => commit(decode(m, item.code)!)}>
                  Restore
                </button>
              ) : (
                <Link
                  href={"/configurator/" + item.slug + "?build=" + item.code}
                >
                  Open
                </Link>
              )}
              <button
                onClick={() =>
                  update([
                    ...garage,
                    { ...item, name: item.name.slice(0, 42) + " copy" },
                  ])
                }
              >
                Duplicate
              </button>
              <button onClick={() => update(garage.filter((_, j) => j !== i))}>
                Delete
              </button>
            </div>
          ))
        )}
        <Link href="/configurator">← Switch machine</Link>
      </div>
    </div>
  );
}
