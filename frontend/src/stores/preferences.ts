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
type State = Values & {
  ready: boolean;
  temporary: boolean;
  update: (patch: Partial<Values>) => void;
};
const keys = {
  saved: "mv-saved",
  recent: "mv-recent",
  selected: "mv-selected",
  searches: "mv-searches",
  low: "mv-low",
  list: "mv-list",
};
export const usePrefs = create<State>((set) => ({
  ...schema.parse({}),
  ready: false,
  temporary: false,
  update(patch) {
    set(patch);
    try {
      for (const k of Object.keys(patch) as (keyof Values)[])
        localStorage.setItem(keys[k], JSON.stringify(patch[k]));
    } catch {
      set({ temporary: true });
    }
  },
}));
export function useLoadPrefs() {
  useEffect(() => {
    function read() {
      if (usePrefs.getState().temporary) return;
      const signal = !!(
        navigator as Navigator & { connection?: { saveData: boolean } }
      ).connection?.saveData;
      try {
        const values = schema.parse(
          Object.fromEntries(
            Object.entries(keys).map(([k, key]) => {
              try {
                return [k, JSON.parse(localStorage.getItem(key) || "null")];
              } catch {
                return [k, null];
              }
            }),
          ),
        );
        values.recent = [...new Set(values.recent)].slice(0, 10);
        values.selected = [...new Set(values.selected)].slice(0, 2);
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
    window.addEventListener("storage", read);
    window.addEventListener("pageshow", read);
    return () => {
      window.removeEventListener("storage", read);
      window.removeEventListener("pageshow", read);
    };
  }, []);
}
export function remember(id: string) {
  const { recent, update } = usePrefs.getState();
  if (recent[0] !== id)
    update({ recent: [id, ...recent.filter((x) => x !== id)].slice(0, 10) });
}
export const toggleId = (ids: string[], id: string) =>
  ids.includes(id) ? ids.filter((x) => x !== id) : [id, ...ids];
