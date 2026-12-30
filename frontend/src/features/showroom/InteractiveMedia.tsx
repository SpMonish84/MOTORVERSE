import Image from "next/image";
import { useRef, useState } from "react";
import type { Photo } from "./media";
export function Gallery({ items, low }: { items: Photo[]; low: boolean }) {
  const [i, set] = useState(0),
    [errors, setErrors] = useState<string[]>([]),
    [open, setOpen] = useState(false);
  const modal = useRef<HTMLDialogElement>(null),
    trigger = useRef<HTMLButtonElement>(null),
    touch = useRef(0);
  const entry = items[i],
    current = entry && errors.includes(entry.src) ? entry.fallback : entry,
    many = items.length > 1;
  function fail(src: string) {
    setErrors((prev) => [...prev, src]);
  }
  function move(delta: number) {
    set((i + items.length + delta) % items.length);
  }
  if (!current || errors.includes(current.src))
    return (
      <div className="noPhoto">
        <span>MV</span>Model imagery unavailable
      </div>
    );
  const credit =
    current.group +
    " · " +
    current.credit +
    (current.preview
      ? ""
      : current.group === "Archive"
        ? " / Wikimedia Commons"
        : " / Unsplash");
  return (
    <div
      className={"vehicleArt" + (current.preview ? " suppliedPhoto" : "")}
      style={
        current.preview ? { aspectRatio: current.preview.ratio } : undefined
      }
    >
      <button
        className="zoom"
        aria-label={
          "Open gallery · ↗ View " +
          current.group.toLowerCase() +
          " · " +
          (i + 1) +
          "/" +
          items.length +
          " · " +
          current.alt
        }
        ref={trigger}
        onClick={() => {
          trigger.current?.focus();
          setOpen(true);
          modal.current?.showModal();
        }}
      >
        <Image
          src={current.src}
          alt={current.alt}
          fill
          loading="eager"
          fetchPriority="high"
          sizes={low ? "360px" : "(max-width: 800px) 100vw, 58vw"}
          style={
            current.preview
              ? {
                  objectFit: current.preview.fit,
                  objectPosition: current.preview.position,
                }
              : undefined
          }
          onError={() => fail(current.src)}
        />
        <span>
          ↗ View {current.group.toLowerCase()} · {i + 1}/{items.length}
        </span>
      </button>
      <small>
        {credit}
        {current.src.endsWith("r15m.jpg") && " · " + current.alt}
      </small>
      <dialog
        ref={modal}
        aria-label="Vehicle gallery"
        onClose={() => {
          setOpen(false);
          trigger.current?.focus();
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") move(-1);
          if (e.key === "ArrowRight") move(1);
        }}
        onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          const d = touch.current - e.changedTouches[0].clientX;
          if (Math.abs(d) > 50) move(Math.sign(d));
        }}
      >
        <button onClick={() => modal.current?.close()}>Close gallery ×</button>
        <div className="fullPhoto">
          {open && (
            <Image
              fill
              sizes={low ? "640px" : "100vw"}
              src={current.src}
              alt={current.alt}
              onError={() => fail(current.src)}
            />
          )}
        </div>
        <p aria-live="polite">
          {i + 1} / {items.length} · {current.alt} · {credit}
        </p>
        {many && open && (
          <div>
            {items.map((item, j) => (
              <button
                key={item.src}
                aria-pressed={i === j}
                onClick={() => set(j)}
              >
                <Image
                  src={item.src}
                  width={60}
                  height={42}
                  style={{ objectFit: "contain" }}
                  alt={item.alt}
                />
                {item.group}
              </button>
            ))}
          </div>
        )}
      </dialog>
    </div>
  );
}
type Finish = { name: string; hex: string; preview?: Photo };
export function Finishes({ options = [] }: { options?: Finish[] }) {
  const [i, pick] = useState(0);
  const choices = options.length
    ? options
    : [
        { name: "Graphite", hex: "#55585e" },
        { name: "Chalk", hex: "#e1ded2" },
        { name: "Scarlet", hex: "#e43732" },
      ];
  const selected: Finish = choices[i];
  return (
    <fieldset className="finish">
      <legend>
        {options.length
          ? "Manufacturer finishes"
          : "Illustrative palette · no factory availability or price implied"}
      </legend>
      <div className="finishChoices">
        {choices.map((c, j) => (
          <label key={c.name}>
            <input
              type="radio"
              name="finish"
              checked={i === j}
              onChange={() => pick(j)}
            />
            <span style={{ backgroundColor: c.hex }} />
            {c.name}
          </label>
        ))}
      </div>
      <p aria-live="polite">Selected · {selected.name}</p>
      {selected.preview && (
        <Image
          width={480}
          height={300}
          src={selected.preview.src}
          alt={selected.preview.alt}
        />
      )}
    </fieldset>
  );
}
export function Recording({ file }: { file?: string }) {
  const player = useRef<HTMLAudioElement>(null);
  return file && /^[a-z0-9-]+\.(mp3|ogg)$/.test(file) ? (
    <div>
      <audio
        aria-label="Engine recording"
        ref={player}
        onPlay={(e) => {
          for (const a of document.querySelectorAll("audio"))
            if (a !== e.currentTarget) a.pause();
        }}
        controls
        preload="none"
        src={"/audio/" + file}
      />
      <button
        onClick={() => {
          const a = player.current;
          if (a) {
            a.pause();
            a.currentTime = 0;
          }
        }}
      >
        Stop recording
      </button>
    </div>
  ) : null;
}
