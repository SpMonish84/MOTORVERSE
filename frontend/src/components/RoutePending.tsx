"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Pending } from "./Pending";

// Keep the initial document response free to return a real HTTP 404.
export default function RoutePending() {
  const path = usePathname();
  return <Transition key={path} path={path} />;
}
function Transition({ path }: { path: string }) {
  const [from, setFrom] = useState<string | null>(null);
  useEffect(() => {
    let timer: number | undefined;
    function stop() {
      window.clearTimeout(timer);
      setFrom(null);
    }
    function start(e: Event) {
      stop();
      if ((e as CustomEvent<string>).detail === path) return;
      // A synchronous update here would wait for the route transition itself.
      timer = window.setTimeout(() => {
        setFrom(path);
        timer = window.setTimeout(stop, 12000);
      }, 0);
    }
    window.addEventListener("mv-route", start);
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("mv-route", start);
      window.removeEventListener("pagehide", stop);
      window.clearTimeout(timer);
    };
  }, [path]);
  return <Pending active={from === path} />;
}
