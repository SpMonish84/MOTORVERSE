"use client";
import {
  Paintbrush,
  Disc3,
  Layers,
  RotateCcw,
  CircleDot,
  Palette,
  Undo2,
  Redo2,
  CarFront,
  Wind,
  GlassWater,
  Lightbulb,
} from "lucide-react";
import type { Placement } from "./buildConfig";
import Link from "next/link";
import { useState, useEffect } from "react";
import { post, usePrefs } from "@/stores/preferences";
import type { Asset, Config, Draft } from "./buildConfig";
import Livery from "./Livery";
import "./workshop.css";

export function BuildList({ refresh = 0 }: { refresh?: number }) {
  const owner = usePrefs((s) => s.account?.id);
  const [items, set] = useState<
    (Omit<Draft, "config"> & { slug: string; model: string })[]
  >([]);
  const [message, say] = useState("");
  useEffect(() => {
    if (!owner) return;
    const controller = new AbortController();
    fetch("/api/v1/workshop", { cache: "no-store", signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const rows = await r.json();
        if (!controller.signal.aborted) {
          set(rows);
          say("");
        }
      })
      .catch(() => {
        if (!controller.signal.aborted)
          say("Builds unavailable. Refresh to retry.");
      });
    return () => controller.abort();
  }, [owner, refresh]);
  if (!owner) return null;
  return (
    <section className="customList">
      <h2>Custom builds</h2>
      {message || (!items.length && <p>No custom builds saved yet.</p>)}
      {items.map((row) => (
        <a key={row.id} href={"/configurator/" + row.slug + "?build=" + row.id}>
          <strong>{row.name}</strong> · {row.model} / Edit in Studio →
        </a>
      ))}
    </section>
  );
}

function icon(label: string) {
  if (label.includes("rim")) return Disc3;
  if (label.includes("caliper")) return CircleDot;
  if (/screen|Windows/i.test(label)) return GlassWater;
  if (label.includes("Headlight")) return Lightbulb;
  return /body|paint|Fairing/i.test(label) ? Palette : CarFront;
}
function Sketch({ part, id }: { part: string; id: string }) {
  const n = (
    { three: 3, five: 5, ten: 10, mesh: 12, racing: 7 } as Record<
      string,
      number
    >
  )[id];
  return (
    <svg
      viewBox="0 0 60 44"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      {part.includes("wheel") ? (
        <g transform="translate(30,22)">
          <circle r="19" />
          <circle r="16" strokeWidth="1" />
          <circle r="4" />
          {Array.from({ length: n ?? 6 }, (_, i) => (
            <path
              key={i}
              transform={"rotate(" + (360 * i) / (n ?? 6) + ")"}
              d={
                id === "mesh"
                  ? "M-4 -17 L0 -4 L4 -17"
                  : id === "racing"
                    ? "M0 -4 L4 -17"
                    : "M0 -4 V-17"
              }
              strokeWidth={id === "mesh" ? 1 : 3}
            />
          ))}
        </g>
      ) : (
        <>
          <path d="M5 33 H55 L47 25 H13 Z" stroke="#808894" />
          {id && (
            <path
              d={
                part === "Screen"
                  ? "M45 26 Q38 10 15 " + (id === "race" ? 13 : 4)
                  : part === "Rear aero"
                    ? id === "gt"
                      ? "M18 25 V8 H43 V25 M5 8 H55 M6 3 V13 M54 3 V13"
                      : id === "sport"
                        ? "M18 25 V16 H43 V25 M7 15 Q30 19 53 15"
                        : "M9 25 L6 17 Q30 25 54 17 L51 25"
                    : part === "Diffuser"
                      ? "M14 30 L9 41 M25 30 L22 41 M46 30 L51 41 M35 30 L38 41"
                      : part === "Winglets"
                        ? "M15 26 L2 10 L24 22 M45 26 L58 10 L36 22"
                        : "M2 37 Q30 41 58 37"
              }
              strokeWidth="3"
            />
          )}
        </>
      )}
    </svg>
  );
}
export function Workshop({
  aim,
  place,
  vehicle,
  standalone,
  slug,
  initial,
  config,
  change,
  asset,
  reset,
  onSaved,
}: {
  aim: (next: string) => void;
  place: Placement;
  vehicle: string;
  standalone?: boolean;
  slug: string;
  initial?: Draft;
  config: Config;
  change: (next: Config) => void;
  asset?: Asset;
  reset: () => void;
  onSaved: () => void;
}) {
  const account = usePrefs((s) => s.account);
  const [art, showArt] = useState(false);
  const [draft, setDraft] = useState(initial),
    [name, rename] = useState(initial?.name ?? "");
  const [past, historyBack] = useState<Config[]>([]),
    [future, historyForward] = useState<Config[]>([]);
  const [busy, wait] = useState(false),
    [message, say] = useState("");
  function edit(next: Config) {
    historyBack([...past.slice(-39), config]);
    historyForward([]);
    change(next);
    say("");
  }
  function clear() {
    historyBack([]);
    historyForward([]);
    reset();
  }
  async function save(action: "save" | "duplicate" | "delete") {
    if (busy || !account) return;
    if (action === "delete" && !confirm("Permanently delete this build?"))
      return;
    wait(true);
    say("");
    try {
      const url = "/configurator/" + slug;
      if (action === "delete" && draft) {
        await post("workshop/" + draft.id + "/delete");
        setDraft(undefined);
        rename("");
        clear();
        window.history.replaceState(null, "", url);
        say("Build deleted.");
      } else {
        const copy = action === "duplicate";
        const next = await post<Draft>(
          "workshop" + (draft && !copy ? "/" + draft.id : ""),
          {
            vehicle_id: standalone ? null : vehicle,
            studio_slug: standalone ? slug : undefined,
            name: copy ? name.trim().slice(0, 54) + " copy" : name.trim(),
            config,
            revision: copy ? 0 : (draft?.revision ?? 0),
          },
        );
        window.history.replaceState(null, "", url + "?build=" + next.id);
        setDraft(next);
        rename(next.name);
        say("Build saved to your garage.");
      }
      onSaved();
    } catch (e) {
      say(e instanceof Error ? e.message : "Could not save. Try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <section className="workshop" id="workshop">
      {asset ? (
        <div className="benchTabs" role="group" aria-label="Customization mode">
          <button aria-pressed={!art} onClick={() => showArt(false)}>
            <Paintbrush />
            Custom Build
          </button>
          <button aria-pressed={art} onClick={() => showArt(true)}>
            <Layers />
            Livery Artwork
          </button>
        </div>
      ) : (
        <>
          <h2>Custom build</h2>
          <p>Photo preferences and separate artwork sheet.</p>
        </>
      )}
      <fieldset disabled={busy}>
        {asset && (
          <div hidden={art} className="finishBank">
            {Object.entries(asset.materials).map(([key, part]) => {
              const Icon = icon(key);
              const value = config.materials[key] ?? "";
              return (
                <div
                  className="finishRow"
                  role="group"
                  aria-label={key}
                  key={key}
                >
                  <div>
                    <Icon />
                    {key}
                    <small>{part.choices[value]?.label ?? "Factory"}</small>
                  </div>
                  <div className="chips">
                    {["", ...Object.keys(part.choices)].map((id) => {
                      const choice = part.choices[id],
                        title = key + " / " + (choice?.label ?? "Factory");
                      return (
                        <button
                          key={id}
                          title={title}
                          aria-label={title}
                          aria-pressed={id === value}
                          onClick={() => {
                            const materials = { ...config.materials };
                            if (id) materials[key] = id;
                            else delete materials[key];
                            edit({ ...config, materials });
                          }}
                        >
                          {choice ? (
                            <span style={{ backgroundColor: choice.colour }} />
                          ) : (
                            <RotateCcw />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            {Object.entries(asset.modules ?? {}).map(([part, ids]) => (
              <div
                key={part}
                className="finishRow"
                role="group"
                aria-label={part}
              >
                <div>
                  {part.includes("wheel") ? <Disc3 /> : <Wind />}
                  {part}
                </div>
                <div className="designs">
                  {["", ...ids].map((id) => {
                    const label = id === "gt" ? "GT wing" : id || "Factory";
                    return (
                      <button
                        key={id}
                        title={part + " / " + label}
                        aria-label={part + " / " + label}
                        aria-pressed={(config.components[part] ?? "") === id}
                        onClick={() => {
                          const components = { ...config.components };
                          if (id) components[part] = id;
                          else delete components[part];
                          edit({ ...config, components });
                        }}
                      >
                        <Sketch part={part} id={id} />
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            {Object.entries(asset.components).map(([key, part]) => (
              <div key={key}>
                {key}
                {["", ...Object.keys(part.choices)].map((id) => (
                  <button
                    key={id}
                    aria-pressed={(config.components[key] ?? "") === id}
                    onClick={() => {
                      const components = { ...config.components };
                      if (id) components[key] = id;
                      else delete components[key];
                      edit({ ...config, components });
                    }}
                  >
                    {part.choices[id]?.label ?? "Factory"}
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}
        <div hidden={!!asset && !art}>
          <Livery
            surfaces={asset?.surfaces}
            aim={aim}
            place={place}
            active={art && !!asset}
            layers={config.decals}
            previous={past.at(-1)?.decals}
            change={(decals) => edit({ ...config, decals })}
          />
        </div>
        <div className="benchFooter">
          <div className="workActions">
            <button
              disabled={!past.length}
              onClick={() => {
                historyForward([config, ...future]);
                change(past[past.length - 1]);
                historyBack(past.slice(0, -1));
              }}
            >
              <Undo2 /> Undo
            </button>
            <button
              disabled={!future.length}
              onClick={() => {
                historyBack([...past, config]);
                change(future[0]);
                historyForward(future.slice(1));
              }}
            >
              <Redo2 /> Redo
            </button>
            <button
              onClick={() => {
                clear();
                say("Factory settings restored. Save to update the build.");
              }}
            >
              Reset to factory
            </button>
          </div>
          {account ? (
            <>
              <label>
                Custom build name
                <input
                  maxLength={60}
                  value={name}
                  onChange={(e) => rename(e.target.value)}
                />
              </label>
              <div className="workActions">
                <button
                  className="saveDraft"
                  disabled={!name.trim()}
                  onClick={() => save("save")}
                >
                  {draft ? "Update build" : "Save custom build"}
                </button>
                {draft && (
                  <>
                    <button
                      disabled={!name.trim()}
                      onClick={() => save("duplicate")}
                    >
                      Duplicate build
                    </button>
                    <button onClick={() => save("delete")}>Delete build</button>
                    <a href={location.pathname}>Start new build</a>
                  </>
                )}
              </div>
            </>
          ) : (
            <Link href="/login">Log in to save builds across devices →</Link>
          )}
        </div>
      </fieldset>
      <p role="status">{busy ? "Saving…" : message}</p>
    </section>
  );
}
