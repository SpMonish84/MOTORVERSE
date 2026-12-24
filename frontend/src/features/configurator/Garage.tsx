"use client";
import { usePrefs } from "@/stores/preferences";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { garageKey, readGarage, manifest } from "./manifest";
function subscribe(fn: () => void) {
  window.addEventListener("storage", fn);
  return () => window.removeEventListener("storage", fn);
}
function read() {
  try {
    return localStorage.getItem(garageKey);
  } catch {
    return null;
  }
}
export default function Garage() {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  const account = usePrefs((s) => s.account);
  const builds = account?.builds ?? readGarage(raw);
  return (
    <section className="garage8">
      <h2>Studio builds</h2>
      {builds.length ? (
        builds.map((item, i) => (
          <Link
            key={i}
            href={"/configurator/" + item.slug + "?build=" + item.code}
          >
            {manifest(item.slug).name} / {item.name} ↗
          </Link>
        ))
      ) : (
        <p>Save a named build in either studio to reopen it here.</p>
      )}
    </section>
  );
}
