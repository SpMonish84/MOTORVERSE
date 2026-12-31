"use client";
import { useRef, useEffect, useState } from "react";
import { draw, type Layer } from "./buildConfig";

async function tile(file: File) {
  if (file.type !== "image/png" || file.size > 1048576) throw Error();
  const header = new DataView(await file.slice(0, 24).arrayBuffer());
  if (
    header.getUint32(0) !== 0x89504e47 ||
    header.getUint32(4) !== 0x0d0a1a0a ||
    header.getUint32(12) !== 0x49484452 ||
    header.getUint32(16) > 2048 ||
    header.getUint32(20) > 2048
  )
    throw Error();
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 96;
    const ctx = canvas.getContext("2d")!,
      s = 96 / Math.max(image.width, image.height);
    ctx.drawImage(
      image,
      (96 - image.width * s) / 2,
      (96 - image.height * s) / 2,
      image.width * s,
      image.height * s,
    );
    return btoa(String.fromCharCode(...ctx.getImageData(0, 0, 96, 96).data));
  } finally {
    image.close();
  }
}
export default function Livery({
  layers,
  projected,
  previous,
  change,
}: {
  projected?: boolean;
  layers: Layer[];
  previous?: Layer[];
  change: (next: Layer[]) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [index, pick] = useState(0),
    [allowed, permit] = useState(false),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const [comparison, compare] = useState<Layer[]>();
  const comparing = previous && comparison === layers;
  const current = Math.min(index, layers.length - 1),
    layer = layers[current];
  useEffect(() => {
    if (canvas.current) draw(canvas.current, comparing ? previous : layers);
  }, [layers, previous, comparing]);
  function add(kind: Layer["kind"], pixels?: string) {
    if (layers.length >= 12) return;
    pick(layers.length);
    change([
      ...layers,
      {
        kind,
        text: kind === "number" ? "07" : kind === "text" ? "MOTORVERSE" : "",
        colour: kind === "stripe" ? "#ed3434" : "#ffffff",
        x: 50,
        y: 50,
        scale: 100,
        rotation: 0,
        ...(pixels ? { pixels, permission: true } : {}),
      },
    ]);
  }
  function patch(values: Partial<Layer>) {
    change(layers.map((l, i) => (i === current ? { ...l, ...values } : l)));
  }
  return (
    <fieldset disabled={busy} className="artPanel">
      <legend>Livery artwork</legend>
      <p>
        Flat design sheet · 12 layers maximum.{" "}
        {projected
          ? "Side projection on primary paint. Graphics may mirror or stretch across panels."
          : "Artwork requires a mapped 3D surface."}
      </p>
      <div className="artLayout">
        <div>
          <canvas
            ref={canvas}
            width={768}
            height={384}
            aria-label="Flat livery design"
          />
          {previous && previous !== layers && (
            <button
              aria-pressed={!!comparing}
              onClick={() => compare(comparing ? undefined : layers)}
            >
              {comparing ? "Show current artwork" : "Show previous artwork"}
            </button>
          )}
          <div className="workActions">
            {(["number", "text", "stripe", "diamond"] as const).map((k) => (
              <button
                key={k}
                disabled={layers.length >= 12}
                onClick={() => add(k)}
              >
                Add {k}
              </button>
            ))}
          </div>
          <label>
            <input
              type="checkbox"
              checked={allowed}
              onChange={(e) => permit(e.target.checked)}
            />{" "}
            I have permission to use this graphic
          </label>
          <label>
            Upload PNG · 1 MiB, up to 2048 × 2048 · one 96px tile
            <input
              type="file"
              accept="image/png"
              disabled={
                !allowed ||
                layers.length >= 12 ||
                layers.some((l) => l.kind === "upload")
              }
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!allowed || !file) return;
                wait(true);
                warn("");
                try {
                  add("upload", await tile(file));
                  permit(false);
                } catch {
                  warn("Use a valid PNG within the size limits.");
                } finally {
                  wait(false);
                }
              }}
            />
          </label>
          {error && <p role="alert">{error}</p>}
        </div>
        {layer ? (
          <div>
            <label>
              Layer
              <select value={current} onChange={(e) => pick(+e.target.value)}>
                {layers.map((l, i) => (
                  <option key={i} value={i}>
                    {i + 1} / {l.kind}
                  </option>
                ))}
              </select>
            </label>
            {(layer.kind === "number" || layer.kind === "text") && (
              <label>
                {layer.kind === "number" ? "Racing number" : "Lettering"}
                <input
                  maxLength={layer.kind === "number" ? 3 : 32}
                  value={layer.text}
                  onChange={(e) =>
                    patch({
                      text:
                        layer.kind === "number"
                          ? e.target.value.replace(/\D/g, "")
                          : e.target.value,
                    })
                  }
                />
              </label>
            )}
            {layer.kind !== "upload" && (
              <label>
                Graphic colour
                <input
                  type="color"
                  value={layer.colour}
                  onChange={(e) => patch({ colour: e.target.value })}
                />
              </label>
            )}
            {(["x", "y", "scale", "rotation"] as const).map((k) => (
              <label key={k}>
                {k} · {layer[k]}
                {k === "rotation" ? "°" : "%"}
                <input
                  type="range"
                  aria-label={k}
                  min={k === "rotation" ? -180 : k === "scale" ? 10 : 0}
                  max={k === "rotation" ? 180 : k === "scale" ? 200 : 100}
                  value={layer[k]}
                  onChange={(e) => patch({ [k]: +e.target.value })}
                />
              </label>
            ))}
            <button
              onClick={() => change(layers.filter((_, i) => i !== current))}
            >
              Remove layer
            </button>
          </div>
        ) : (
          <p>Add a number, lettering or graphic to start.</p>
        )}
      </div>
    </fieldset>
  );
}
