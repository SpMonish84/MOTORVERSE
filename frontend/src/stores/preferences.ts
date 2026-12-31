"use client";
import { create } from "zustand";
import { useEffect } from "react";
import { z } from "zod";
const identifiers = z.array(z.uuid()).catch([]);
const schema = z.object({
  saved: identifiers,
  recent: identifiers,
  selected: identifiers,
  searches: z.array(z.string().max(80)).catch([]),
  low: z.boolean().catch(false),
  list: z.boolean().catch(false),
});
type Values = z.infer<typeof schema>;
import {
  garageKey,
  readGarage,
  type Slug,
} from "@/features/configurator/manifest";
export type BuildItem = {
  id: string;
  name: string;
  slug: Slug;
  code: string;
  total_cents: number;
};
type Account = {
  role: "member" | "admin";
  id: string;
  display_name: string;
  email: string;
  vehicles: { id: string; slug: string; kind: string; name: string }[];
  builds: BuildItem[];
};
type ComparisonSlot = { id: string; kind: "car" | "bike" | "" };
type State = Values & {
  account: Account | null;
  checked: boolean;
  issue: string;
  ready: boolean;
  temporary: boolean;
  update: (patch: Partial<Values>, slots?: ComparisonSlot[]) => void;
};
const keys = {
  saved: "mv-saved",
  recent: "mv-recent",
  selected: "mv-selected",
  searches: "mv-searches",
  low: "mv-low",
  list: "mv-list",
};
export function comparisonSlots(owner: string | null) {
  try {
    const item = JSON.parse(sessionStorage.getItem(keys.selected) || "null");
    if (item?.owner === owner)
      return z
        .array(
          z.object({
            id: z.union([z.uuid(), z.literal("")]),
            kind: z.enum(["car", "bike", ""]),
          }),
        )
        .length(2)
        .parse(item.slots);
  } catch {
    // Older selections and storage-disabled tabs use the shared IDs.
  }
}
function restoreComparison(owner: string | null) {
  try {
    const item = JSON.parse(sessionStorage.getItem(keys.selected) || "null");
    if (item?.owner === owner)
      return [...new Set(identifiers.parse(item.ids))].slice(0, 4);
  } catch {
    /* URL selections still work when storage is disabled. */
  }
  return [];
}
export const usePrefs = create<State>((set) => ({
  ...schema.parse({}),
  account: null,
  checked: false,
  issue: "",
  ready: false,
  temporary: false,
  update(patch, slots) {
    const prev = usePrefs.getState();
    if (!prev.checked && patch.saved && loading) {
      const changed = patch.saved.filter((id) => !prev.saved.includes(id));
      const removed = prev.saved.filter((id) => !patch.saved?.includes(id));
      void loading.then(() => {
        const state = usePrefs.getState();
        state.update({
          ...patch,
          saved: [
            ...new Set([
              ...changed,
              ...state.saved.filter((id) => !removed.includes(id)),
            ]),
          ],
        });
      });
      return;
    }
    if (patch.selected) {
      try {
        sessionStorage.setItem(
          keys.selected,
          JSON.stringify({
            owner: prev.account?.id ?? null,
            ids: patch.selected,
            slots,
          }),
        );
      } catch {
        set({ temporary: true });
      }
    }
    if (prev.account) {
      set(patch);
      if (patch.saved) {
        for (const id of new Set([...patch.saved, ...prev.saved])) {
          const add = patch.saved.includes(id);
          if (add !== prev.saved.includes(id))
            void mutate("account/garage/" + id + (add ? "" : "/remove")).catch(
              (e) => {
                set({ issue: e.message });
                void refresh();
              },
            );
        }
      }
      return;
    }
    set(patch);
    try {
      for (const k of Object.keys(patch) as (keyof Values)[])
        if (k !== "selected")
          localStorage.setItem(keys[k], JSON.stringify(patch[k]));
    } catch {
      set({ temporary: true });
    }
  },
}));
export function useLoadPrefs() {
  useEffect(() => {
    function read() {
      if (usePrefs.getState().temporary || usePrefs.getState().account) return;
      const signal = !!(
        navigator as Navigator & { connection?: { saveData: boolean } }
      ).connection?.saveData;
      try {
        const values = schema.parse(
          Object.fromEntries(
            Object.entries(keys).map(([k, key]) => {
              try {
                if (k === "selected") return [k, []];
                return [k, JSON.parse(localStorage.getItem(key) || "null")];
              } catch {
                return [k, null];
              }
            }),
          ),
        );
        values.recent = [...new Set(values.recent)].slice(0, 10);
        values.selected = usePrefs.getState().ready
          ? usePrefs.getState().selected
          : restoreComparison(null);
        localStorage.getItem(keys.low);
        usePrefs.setState({
          ...values,
          ready: true,
          low: signal || values.low,
        });
      } catch {
        usePrefs.setState({ ready: true, temporary: true, low: signal });
      }
    }
    read();
    void refresh();
    const bus =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("mv-session")
        : null;
    if (bus)
      bus.onmessage = (event) => {
        if (event.data === "deleted") clearPreferences();
        if (!leaving) location.reload();
      };
    const resume = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener("pageshow", resume);
    // Revalidate on real interaction, never extend the idle limit in the background.
    function active(e: Event) {
      if (e.isTrusted && usePrefs.getState().account && Date.now() >= nextCheck)
        void refresh();
    }
    window.addEventListener("pointerdown", active);
    window.addEventListener("keydown", active);
    const timer = setInterval(() => {
      if (usePrefs.getState().account && Date.now() >= deadline) void refresh();
    }, 15000);
    window.addEventListener("storage", read);
    window.addEventListener("pageshow", read);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pointerdown", active);
      window.removeEventListener("keydown", active);
      bus?.close();
      window.removeEventListener("pageshow", resume);
      window.removeEventListener("storage", read);
      window.removeEventListener("pageshow", read);
    };
  }, []);
}
let leaving = false;
let token = "",
  deadline = 0,
  nextCheck = 0;
let loading: Promise<void> | undefined;
export function refresh() {
  if (loading) return loading;
  loading = (async () => {
    try {
      const res = await fetch("/api/v1/auth/csrf", {
        signal: AbortSignal.timeout(12000),
        cache: "no-store",
      });
      if (!res.ok) throw Error();
      const response: { token: string; account: Account | null } =
        await res.json();
      const { account } = response;
      const old = usePrefs.getState().account;
      if (old && old.id !== account?.id) {
        location.reload();
        return;
      }
      token = response.token;
      deadline = Date.now() + 1800000;
      nextCheck = Date.now() + 300000;
      usePrefs.setState({
        account,
        checked: true,
        issue: "",
        ...(account
          ? {
              saved: account.vehicles.map((v) => v.id),
              ...(!old
                ? {
                    recent: [],
                    selected: restoreComparison(account.id),
                    searches: [],
                  }
                : {}),
            }
          : {}),
      });
    } catch {
      nextCheck = Date.now() + 15000;
      usePrefs.setState({
        checked: true,
        issue: "Account service unavailable. Reload to reconnect.",
      });
    } finally {
      loading = undefined;
    }
  })();
  return loading;
}
export async function post<T = unknown>(
  path: string,
  data: object = {},
): Promise<T> {
  if (loading) await loading;
  const res = await fetch("/api/v1/" + path, {
    method: "POST",
    keepalive: path !== "account/delete" && path !== "account/profile",
    signal: AbortSignal.timeout(20000),
    headers: { "Content-Type": "application/json", "X-CSRF-Token": token },
    body: JSON.stringify(data),
    cache: "no-store",
  });
  if (!res.ok) {
    if (
      (res.status === 401 || res.status === 403) &&
      usePrefs.getState().account &&
      !(path === "account/profile" && res.status === 401) &&
      path !== "account/password" &&
      path !== "account/delete"
    ) {
      location.reload();
      throw Error("Sign in again.");
    }
    throw Error((await res.json()).error?.message || "Please retry.");
  }
  return res.json();
}
function clearPreferences() {
  try {
    sessionStorage.removeItem(keys.selected);
  } catch {}
  try {
    for (const key of [
      ...Object.values(keys),
      garageKey,
      "mv-import-offered",
      ...Object.keys(localStorage).filter((k) => k.startsWith("mv-session-")),
    ])
      localStorage.removeItem(key);
  } catch {}
}
export async function mutate(path: string, data: object = {}, to?: string) {
  await post(path, data);
  if (to) {
    leaving = true;
    const deleted = path === "account/delete";
    if (deleted) clearPreferences();
    if (typeof BroadcastChannel !== "undefined") {
      const bus = new BroadcastChannel("mv-session");
      bus.postMessage(deleted ? "deleted" : "changed");
      bus.close();
    }
    location.replace(to);
  } else await refresh();
}
export function guestData() {
  try {
    return {
      vehicles: identifiers.parse(
        JSON.parse(localStorage.getItem(keys.saved) || "[]"),
      ),
      builds: readGarage(localStorage.getItem(garageKey)),
    };
  } catch {
    return { vehicles: [], builds: [] };
  }
}
export function remember(id: string) {
  const { recent, update } = usePrefs.getState();
  if (recent[0] !== id)
    update({ recent: [id, ...recent.filter((x) => x !== id)].slice(0, 10) });
}
export const toggleId = (ids: string[], id: string) =>
  ids.includes(id) ? ids.filter((x) => x !== id) : [id, ...ids];
