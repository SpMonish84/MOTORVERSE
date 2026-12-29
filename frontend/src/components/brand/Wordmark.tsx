import Link from "next/link";
import type { ReactNode } from "react";

let returningHome = false;

function topOfHome() {
  if (location.pathname !== "/" || location.hash || location.search) return;
  document
    .querySelector<HTMLAnchorElement>("header .brandHome")
    ?.focus({ preventScroll: true });
  window.scrollTo({ left: 0, top: 0, behavior: "instant" });
}

// Only a brand navigation overrides restoration. Back and explicit hashes keep their targets.
export function finishBrandNavigation() {
  if (!returningHome) return;
  returningHome = false;
  history.replaceState({ ...history.state, brandHome: true }, "", "/");
  topOfHome();
  requestAnimationFrame(topOfHome);
}

export function restoreBrandEntry(event: PopStateEvent) {
  if (event.state?.brandHome) requestAnimationFrame(topOfHome);
}

export function BrandHome({ children }: { children?: ReactNode }) {
  return (
    <Link
      href="/"
      className="brandHome"
      aria-label="Motorverse home"
      scroll={false}
      onNavigate={(event) => {
        returningHome = true;
        if (location.pathname === "/") {
          event.preventDefault();
          if (location.hash || location.search)
            history.pushState(null, "", "/");
          finishBrandNavigation();
        }
      }}
    >
      {children ?? <Wordmark />}
    </Link>
  );
}

const glyphs = {
  M: "M0 14V0h4l4 7 4-7h4v14h-3V5l-5 8-5-8v9Z",
  O: "M3 0h10l3 3v8l-3 3H3l-3-3V3Zm1 3L3 4v6l1 1h8l1-1V4l-1-1Z",
  T: "M0 0h16v3H9.5v11h-3V3H0Z",
  R: "M0 14V0h13l3 3v4l-3 2 4 5h-4l-4-5H3v5Zm3-8h9l1-1V4l-1-1H3Z",
  V: "M0 0h4l4 10 4-10h4l-6 14H6Z",
  E: "M0 0h15v3H3v2.5h10v3H3V11h12v3H0Z",
  S: "M15 0v3H4L3 4v1l1 .5h9l3 2.5v3l-3 3H0v-3h12l1-1V9l-1-.5H3L0 6V3l3-3Z",
};
export function Wordmark({ dark = false }: { dark?: boolean }) {
  return (
    <svg
      className="wordmark"
      viewBox="0 0 245 30"
      role="img"
      aria-label="MOTORVERSE"
      fill={dark ? "#070708" : "#f5f5f7"}
    >
      <path
        fill="#ff302f"
        d="M0 27 13 3h9l1 12L36 3h10L33 27h-9l6-11-12 11h-3l-1-11-6 11Z"
      />
      <g transform="translate(56 8) skewX(-10)" fillRule="evenodd">
        {Array.from("MOTORVERSE").map((g, i) => (
          <path
            key={i}
            transform={`translate(${i * 19} 0)`}
            d={glyphs[g as keyof typeof glyphs]}
          />
        ))}
      </g>
    </svg>
  );
}
