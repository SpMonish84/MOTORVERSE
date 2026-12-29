import { usePrefs } from "@/stores/preferences";
import { useEffect } from "react";
export function useReveals() {
  useEffect(() => {
    let alive = true,
      cleanup = () => {};
    if (
      usePrefs.getState().low ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(
      ([{ gsap }, { ScrollTrigger }]) => {
        if (!alive) return;
        gsap.registerPlugin(ScrollTrigger);
        const mm = gsap.matchMedia();
        mm.add("(prefers-reduced-motion: no-preference)", () => {
          for (const el of document.querySelectorAll(".blockSpace h2")) {
            gsap.from(el, {
              y: 24,
              opacity: 0.45,
              duration: 0.75,
              ease: "power2.out",
              scrollTrigger: { trigger: el, start: "top 96%", once: true },
            });
          }
          for (const panel of document.querySelectorAll(".split button")) {
            gsap.from(panel.querySelectorAll("img,span"), {
              opacity: 0.35,
              y: (i: number) => (i === 0 ? 0 : 14),
              duration: 0.65,
              stagger: 0.1,
              ease: "power2.out",
              clearProps: "transform,opacity",
              scrollTrigger: { trigger: panel, start: "top 95%", once: true },
            });
          }
          gsap.fromTo(
            ".plate",
            { y: 12 },
            {
              y: -12,
              ease: "none",
              scrollTrigger: { trigger: ".engineering", scrub: true },
            },
          );
        });
        cleanup = () => mm.revert();
      },
    );
    return () => {
      alive = false;
      cleanup();
    };
  }, []);
}
