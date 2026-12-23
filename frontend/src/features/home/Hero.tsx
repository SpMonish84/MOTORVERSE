"use client";
import { usePrefs } from "@/stores/preferences";
import Image from "next/image";
import { ArrowDown, ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const slides = [
  [
    "scarlet",
    "Performance cars",
    "Beyond the",
    "ordinary",
    "Explore cars",
    "car",
  ],
  [
    "rider",
    "Superbikes",
    "Lean into",
    "the curve",
    "Explore motorcycles",
    "bike",
  ],
  [
    "tunnel",
    "Hypercars",
    "Chase the",
    "horizon",
    "Explore hypercars",
    "hypercar",
  ],
];
export function Hero({ browse }: { browse: (kind: string) => void }) {
  const [index, setIndex] = useState(0),
    [paused, pause] = useState(false),
    [away, setAway] = useState(false),
    [hidden, setHidden] = useState(false),
    [hover, setHover] = useState(false);
  const root = useRef<HTMLElement>(null),
    start = useRef([0, 0]);
  const [img, category, line, end, action, kind] = slides[index];
  const { low, ready } = usePrefs();
  const stopped = low || paused || hidden || away || hover;
  useEffect(() => {
    if (stopped || !matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % 3), 9000);
    return () => clearTimeout(timer);
  }, [index, stopped]);
  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => {
      if (mq.matches) pause(true);
    };
    const visibility = () => setHidden(document.hidden);
    motion();
    visibility();
    const observer = new IntersectionObserver(([entry]) =>
      setAway(!entry.isIntersecting),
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
    setIndex((i) => (i + delta + 3) % 3);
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
        if (e.target.matches(":focus-visible")) pause(true);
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
      {slides.map(([id], i) =>
        (!ready || low) && id !== img ? null : (
          <div key={id} className={"scene " + (id === img ? "current" : "")}>
            <picture>
              <source
                media="(max-width: 700px)"
                srcSet={`/images/hero/${id}-mobile.webp`}
              />
              <Image
                src={`/images/hero/${id}.webp`}
                alt=""
                fill
                unoptimized
                fetchPriority={i === 0 ? "high" : "low"}
                loading={i === 0 ? "eager" : "lazy"}
              />
            </picture>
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
              onAnimationEnd={() => setIndex((i) => (i + 1) % 3)}
            />
          </div>
          <span>03</span>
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
