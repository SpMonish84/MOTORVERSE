"use client";
import { usePrefs } from "@/stores/preferences";
import Image from "next/image";
import { ArrowDown, ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { media } from "./media";
const slideMs = 5000;
const slides = [
  [
    "porsche-911",
    "Performance cars",
    "Beyond the",
    "ordinary",
    "Explore Cars",
    "car",
    media("porsche-911-poster"),
  ],
  [
    "rossi-yamaha-victory",
    "Superbikes",
    "Born to",
    "race",
    "Explore Motorcycles",
    "bike",
    media("rossi-yamaha-victory-poster"),
  ],
];
function Clip({
  src,
  poster,
  stopped,
  activeSlide,
}: {
  src: string;
  poster: string;
  stopped: boolean;
  activeSlide: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [failed, fail] = useState(false);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (activeSlide && video.current?.readyState) video.current.currentTime = 0;
  }, [activeSlide]);
  useEffect(() => {
    const el = video.current;
    if (!el || stopped) return;
    let active = true;
    el.play().catch(() => {
      if (active) fail(true);
    });
    return () => {
      active = false;
      el.pause();
    };
  }, [stopped, src]);
  return failed ? null : (
    <video
      ref={video}
      muted
      playsInline
      preload="none"
      className={playing ? "isPlaying" : ""}
      onPlaying={() => setPlaying(true)}
      onLoadedMetadata={({ currentTarget: clip }) => {
        // Fit shorter clips to one slide without looping the action.
        clip.playbackRate = Math.min(
          1,
          Math.max(0.75, (clip.duration * 1000) / slideMs),
        );
      }}
      poster={poster || undefined}
      src={src}
      aria-hidden
      onError={() => fail(true)}
    />
  );
}
export function Hero({ browse }: { browse: (kind: string) => void }) {
  const [index, setIndex] = useState(0),
    [paused, pause] = useState(false),
    [away, setAway] = useState(true),
    [hidden, setHidden] = useState(false),
    [hover, setHover] = useState(false);
  const root = useRef<HTMLElement>(null),
    start = useRef([0, 0]);
  const [img, category, line, end, action, kind] = slides[index];
  const { low, ready } = usePrefs();
  const [reduced, reduce] = useState(true);
  const stopped = !ready || low || paused || hidden || away || hover;
  const clock = useRef({ index: 0, left: slideMs });
  useEffect(() => {
    if (clock.current.index !== index) clock.current = { index, left: slideMs };
    if (stopped) return;
    const start = performance.now();
    const timer = setTimeout(() => setIndex((i) => 1 - i), clock.current.left);
    return () => {
      clearTimeout(timer);
      clock.current.left = Math.max(
        0,
        clock.current.left - (performance.now() - start),
      );
    };
  }, [index, stopped]);
  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => {
      reduce(mq.matches);
      if (mq.matches) pause(true);
    };
    const visibility = () => setHidden(document.hidden);
    motion();
    visibility();
    // A narrow strip behind the fixed navigation still intersects the viewport.
    const observer = new IntersectionObserver(
      ([entry]) => setAway(entry.intersectionRatio < 0.2),
      { threshold: 0.2 },
    );
    observer.observe(root.current!);
    mq.addEventListener("change", motion);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      observer.disconnect();
      mq.removeEventListener("change", motion);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  function move(delta: number) {
    pause(true);
    setIndex((i) => (i + delta + 2) % 2);
  }
  return (
    <section
      id="home"
      ref={root}
      aria-label="Performance collection"
      aria-roledescription="carousel"
      className="hero"
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") move(1);
        if (e.key === "ArrowLeft") move(-1);
      }}
      onFocus={(e) => {
        if (e.target.matches(":focus-visible") && !e.target.closest(".count"))
          pause(true);
      }}
      onTouchStart={(e) => {
        start.current = [e.touches[0].clientX, e.touches[0].clientY];
      }}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - start.current[0];
        if (
          Math.abs(dx) > 55 &&
          Math.abs(dx) >
            Math.abs(e.changedTouches[0].clientY - start.current[1])
        )
          move(dx > 0 ? -1 : 1);
      }}
    >
      {slides.map(([id, , , , , , poster], i) =>
        (!ready || low) && id !== img ? null : (
          <div key={id} className={"scene " + (id === img ? "current" : "")}>
            {poster && (
              <Image
                src={poster}
                alt=""
                fill
                sizes="100vw"
                fetchPriority={i === 0 ? "high" : "low"}
                loading={i === 0 ? "eager" : "lazy"}
              />
            )}
            {ready && !low && !reduced && media(id) && (
              <Clip
                src={media(id)}
                poster={poster}
                activeSlide={id === img}
                stopped={stopped || id !== img}
              />
            )}
          </div>
        ),
      )}
      <div className="heroCopy" key={img} aria-live={paused ? "polite" : "off"}>
        <p className="eyebrow">{category}</p>
        <h1>
          {line}
          <br />
          {end}
          <em>.</em>
        </h1>
        <button
          className="cta"
          onClick={() => {
            pause(true);
            browse(kind);
          }}
          onMouseEnter={() => setHover(true)}
          onMouseLeave={() => setHover(false)}
        >
          {action}
          <ArrowRight size={19} />
        </button>
      </div>
      <div className="dash">
        <div className="count">
          0{index + 1}
          <div className="timeline">
            <i
              key={index}
              style={{ animationPlayState: stopped ? "paused" : "running" }}
            />
          </div>
          <span>/ 02</span>
          <button
            hidden={low}
            aria-label={paused ? "Play slideshow" : "Pause slideshow"}
            onClick={() => pause(!paused)}
          >
            {paused ? <Play size={15} /> : <Pause size={15} />}
          </button>
        </div>
        <a href="#discover" className="scroll">
          <ArrowDown size={16} />
          Scroll to explore
        </a>
        <div
          className="arrows"
          onMouseEnter={() => setHover(true)}
          onMouseLeave={() => setHover(false)}
        >
          <button aria-label="Previous slide" onClick={() => move(-1)}>
            <ArrowLeft />
          </button>
          <button aria-label="Next slide" onClick={() => move(1)}>
            <ArrowRight />
          </button>
        </div>
      </div>
    </section>
  );
}
