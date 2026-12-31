"use client";
import Image from "next/image";
import dynamic from "next/dynamic";
import { Maximize2, Minimize2, Plus, Minus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePrefs } from "@/stores/preferences";
import {
  factory,
  type Asset,
  type Config,
  type Placement,
} from "./buildConfig";
import type { Photo } from "../showroom/media";

const Model = dynamic(() => import("./StudioModel"), {
  ssr: false,
  loading: () => <p>Loading model...</p>,
});
type Props = {
  photo?: Photo;
  zoom: number;
  onZoom: (z: number) => void;
  onFail: (src: string) => void;
  model?: Asset;
  place: Placement;
  config: Config;
  reset: number;
  camera: string;
  onModelFail: () => void;
};

export default function Viewer({
  photo,
  zoom,
  onZoom,
  onFail,
  model,
  config,
  reset,
  camera,
  onModelFail,
  place,
}: Props) {
  const [step, stepZoom] = useState(0);
  const low = usePrefs((s) => s.low);
  const [allow, load] = useState(false);
  const [expanded, expand] = useState(false);
  const [baseline, compare] = useState<Config>();
  const before =
    !!model &&
    baseline?.components === config.components &&
    baseline.materials === config.materials &&
    baseline.decals === config.decals;
  const modified =
    model &&
    (Object.keys(config.components).length > 0 ||
      Object.keys(config.materials).length > 0 ||
      (model.artwork && config.decals.length > 0));
  const scroll = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = scroll.current;
    if (el) {
      el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
      el.scrollTop = (el.scrollHeight - el.clientHeight) / 2;
    }
  }, [zoom, expanded, photo?.src]);
  useEffect(() => {
    if (expanded) dialog.current?.showModal();
  }, [expanded]);
  const visible = photo && (!low || allow);
  const stage = (
    <div className="roomStage">
      {model ? (
        <Model
          asset={model}
          step={step}
          place={place}
          config={
            before
              ? { ...factory(model), environment: config.environment }
              : config
          }
          reset={reset}
          camera={camera}
          fail={onModelFail}
        />
      ) : !photo ? (
        <p>Photography unavailable</p>
      ) : !visible ? (
        <button onClick={() => load(true)}>Load photograph</button>
      ) : (
        <div
          className="roomScroll"
          ref={scroll}
          tabIndex={zoom > 1 ? 0 : -1}
          role="region"
          aria-label="Vehicle photograph"
        >
          <div
            style={{
              position: "relative",
              width: zoom * 100 + "%",
              height: zoom * 100 + "%",
            }}
          >
            <Image
              key={photo.src}
              fill
              src={photo.src}
              alt={photo.alt}
              sizes={
                low
                  ? "480px"
                  : expanded
                    ? "100vw"
                    : "(max-width: 900px) 100vw, 66vw"
              }
              loading="eager"
              onError={() => onFail(photo.src)}
            />
          </div>
        </div>
      )}
      {(model || visible) && (
        <div className="roomTools">
          {modified && (
            <button
              className="factoryCompare"
              aria-pressed={before}
              onClick={() => compare(before ? undefined : config)}
            >
              {before ? "After / Custom" : "Before / Factory"}
            </button>
          )}
          {model ? (
            <>
              <button
                aria-label="Zoom out"
                onClick={() => stepZoom((n) => n - 1)}
              >
                <Minus />
              </button>
              <button
                aria-label="Zoom in"
                onClick={() => stepZoom((n) => n + 1)}
              >
                <Plus />
              </button>
            </>
          ) : (
            <>
              <button
                aria-label="Zoom out"
                disabled={zoom <= 1}
                onClick={() => onZoom(zoom - 0.25)}
              >
                <Minus />
              </button>
              <output>{Math.round(zoom * 100)}%</output>
              <button
                aria-label="Zoom in"
                disabled={zoom >= 2}
                onClick={() => onZoom(zoom + 0.25)}
              >
                <Plus />
              </button>
            </>
          )}
          <button
            aria-label={expanded ? "Exit fullscreen" : "Fullscreen"}
            onClick={() => (expanded ? dialog.current?.close() : expand(true))}
          >
            {expanded ? <Minimize2 /> : <Maximize2 />}
          </button>
        </div>
      )}
    </div>
  );
  return expanded ? (
    <dialog
      ref={dialog}
      className="roomDialog"
      aria-label="Fullscreen vehicle"
      onClose={() => expand(false)}
    >
      {stage}
    </dialog>
  ) : (
    stage
  );
}
