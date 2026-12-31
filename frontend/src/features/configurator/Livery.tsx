"use client";
import { useRef, useEffect, useState } from "react";
import { draw, type Layer, type Placement, type Surface } from "./buildConfig";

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
  aim,
  place: placeRef,
  surfaces,
  active,
  previous,
  change,
}: {
  aim: (next: string) => void;
  place: Placement;
  surfaces?: Surface[];
  active: boolean;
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
  const [pending, target] = useState<Surface>("Right");
  const surface = layer?.surface ?? pending;
  function face(next: Surface) {
    target(next);
    aim(
      next === "Right"
        ? "Profile"
        : next === "Left" || next === "Windscreen"
          ? next
          : "Top",
    );
  }
  useEffect(() => {
    const items = comparing ? previous : layers;
    if (canvas.current)
      draw(
        canvas.current,
        surfaces ? items.filter((l) => l.surface === layer?.surface) : items,
      );
  }, [layers, previous, comparing, surfaces, layer]);
  useEffect(() => {
    if (!active || !layer?.surface || busy) return;
    placeRef.current = (side, x, y) => {
      if (side === layer.surface)
        change(layers.map((l, i) => (i === current ? { ...l, x, y } : l)));
    };
    return () => {
      placeRef.current = null;
    };
  }, [active, layer, placeRef, layers, current, change, busy]);
  function add(kind: Layer["kind"], pixels?: string) {
    if (layers.length >= 12) return;
    if (surfaces) face(surface);
    pick(layers.length);
    change([
      ...layers,
      {
        kind,
        ...(surfaces ? { surface, opacity: 100 } : {}),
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
      {surfaces ? (
        <>
          <label>
            Surface
            <select
              value={layer && !layer.surface ? "" : surface}
              onChange={(e) => {
                const next = e.target.value as Surface;
                face(next);
                if (layer) patch({ surface: next });
              }}
            >
              {layer && !layer.surface && (
                <option disabled value="">
                  Legacy artwork
                </option>
              )}
              {surfaces.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <p>
            {layer
              ? "Tap the design sheet or the selected vehicle panel to place the layer."
              : "Choose a panel and add up to 12 layers."}
          </p>
        </>
      ) : (
        <legend>Livery artwork</legend>
      )}
      <div className="artLayout">
        <div>
          <canvas
            ref={canvas}
            onClick={(e) => {
              if (!layer) return;
              const rect = e.currentTarget.getBoundingClientRect();
              patch({
                x: Math.round((100 * (e.clientX - rect.left)) / rect.width),
                y: Math.round((100 * (e.clientY - rect.top)) / rect.height),
              });
            }}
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
              <select
                value={current}
                onChange={(e) => {
                  const i = +e.target.value;
                  pick(i);
                  const next = layers[i].surface;
                  if (next) face(next);
                }}
              >
                {layers.map((l, i) => (
                  <option key={i} value={i}>
                    {i + 1} / {l.kind} {l.surface}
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
            {(["x", "y", "scale", "rotation", "opacity"] as const).map((k) => (
              <label key={k}>
                {k} · {layer[k] ?? 100}
                {k === "rotation" ? "°" : "%"}
                <input
                  type="range"
                  aria-label={k}
                  min={k === "rotation" ? -180 : k === "scale" ? 10 : 0}
                  max={k === "rotation" ? 180 : k === "scale" ? 200 : 100}
                  value={layer[k] ?? 100}
                  onChange={(e) => patch({ [k]: +e.target.value })}
                />
              </label>
            ))}
            <div className="workActions">
              {surfaces &&
                layer.kind !== "upload" &&
                (layer.surface === "Right" || layer.surface === "Left") && (
                  <button
                    disabled={layers.length >= 12}
                    onClick={() => {
                      const next = layer.surface === "Right" ? "Left" : "Right";
                      face(next);
                      pick(layers.length);
                      change([...layers, { ...layer, surface: next }]);
                    }}
                  >
                    Copy to opposite side
                  </button>
                )}
              {[-1, 1].map((dir) => (
                <button
                  key={dir}
                  disabled={!layers[current + dir]}
                  onClick={() => {
                    const next = layers.slice();
                    next[current] = layers[current + dir];
                    next[current + dir] = layer;
                    pick(current + dir);
                    change(next);
                  }}
                >
                  {dir < 0 ? "Move down" : "Move up"}
                </button>
              ))}
              <button
                onClick={() => change(layers.filter((_, i) => i !== current))}
              >
                Remove layer
              </button>
            </div>
          </div>
        ) : (
          <p>Add a number, lettering or graphic to start.</p>
        )}
      </div>
    </fieldset>
  );
}
