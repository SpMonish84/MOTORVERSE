"use client";
import Image from "next/image";
import { useState, type ReactNode } from "react";
import { usePrefs } from "@/stores/preferences";
import { photos } from "./media";

type View =
  | "thumb"
  | "feature"
  | "collection"
  | "comparison"
  | "booking"
  | "garage"
  | "card";
const widths: Record<View, string> = {
  thumb: "72px",
  feature: "(max-width:700px) 70vw, 40vw",
  collection: "(max-width:760px) 90vw, 42vw",
  comparison: "(max-width:700px) 150px, 22vw",
  booking: "(max-width:700px) 78vw, 34vw",
  garage: "(max-width:640px) 80vw, 280px",
  card: "(max-width:650px) 94vw, (max-width:1050px) 46vw, 31vw",
};
export function VehiclePhoto({
  slug,
  view = "thumb",
  fallback = null,
  localOnly = false,
}: {
  slug?: string;
  view?: View;
  fallback?: ReactNode;
  localOnly?: boolean;
}) {
  const source = slug ? photos[slug]?.[0] : undefined;
  const [failed, set] = useState<string[]>([]);
  const first =
    source && failed.includes(source.src) ? source.fallback : source;
  const low = usePrefs((s) => s.low);
  if (
    low ||
    !first ||
    (localOnly && !first.preview) ||
    failed.includes(first.src)
  )
    return fallback;
  return (
    <span
      className={"vehiclePhoto vehiclePhoto-" + view}
      style={
        first.preview
          ? {
              aspectRatio: first.preview.ratio,
              height: "auto",
              alignSelf: "center",
            }
          : undefined
      }
    >
      <Image
        src={first.src}
        fill
        alt={view === "thumb" ? "" : first.alt}
        sizes={widths[view]}
        style={{
          objectFit: first.preview?.fit ?? "scale-down",
          objectPosition: first.preview?.position ?? "center",
        }}
        onError={() => set((prev) => [...prev, first.src])}
      />
    </span>
  );
}
