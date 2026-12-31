"use client";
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

export function Workshop({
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
      <small>Motorverse / Workshop</small>
      <h2>Custom build</h2>
      <p>
        {asset
          ? "Options match this asset version."
          : "Photography only. Parts and finishes require an approved modular model. Save a photo view and a separate livery design."}
      </p>
      <fieldset disabled={busy}>
        {asset &&
          (["materials", "components"] as const).map((group) =>
            Object.entries(asset[group]).map(([key, part]) => (
              <label key={group + key}>
                {key}
                <select
                  value={config[group][key] ?? ""}
                  onChange={(e) => {
                    const choices = { ...config[group] };
                    if (e.target.value) choices[key] = e.target.value;
                    else delete choices[key];
                    edit({ ...config, [group]: choices });
                  }}
                >
                  <option value="">Factory</option>
                  {Object.entries<{ label: string }>(part.choices).map(
                    ([id, item]) => (
                      <option key={id} value={id}>
                        {item.label}
                      </option>
                    ),
                  )}
                </select>
              </label>
            )),
          )}
        <Livery
          projected={asset?.artwork?.project}
          layers={config.decals}
          previous={past.at(-1)?.decals}
          change={(decals) => edit({ ...config, decals })}
        />
        <div className="workActions">
          <button
            disabled={!past.length}
            onClick={() => {
              historyForward([config, ...future]);
              change(past[past.length - 1]);
              historyBack(past.slice(0, -1));
            }}
          >
            Undo
          </button>
          <button
            disabled={!future.length}
            onClick={() => {
              historyBack([...past, config]);
              change(future[0]);
              historyForward(future.slice(1));
            }}
          >
            Redo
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
                className="roomSave"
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
      </fieldset>
      <p role="status">{busy ? "Saving…" : message}</p>
    </section>
  );
}
