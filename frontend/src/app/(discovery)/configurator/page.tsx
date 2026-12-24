import Garage from "@/features/configurator/Garage";
import Link from "next/link";
import { slugs, manifest } from "@/features/configurator/manifest";
import { Illustration } from "@/features/configurator/Illustration";
import "@/features/configurator/builder.css";
export const metadata = {
  title: "MOTORVERSE Studio",
  description:
    "Shape a concept motorcycle or GT in the interactive vehicle studio.",
};
export default function Studio() {
  return (
    <section className="landing8">
      <small>MOTORVERSE / STUDIO</small>
      <h1>
        Your Machine.
        <br />
        Your Identity<span>.</span>
      </h1>
      <p>
        Explore two original MOTORVERSE concepts. All prices are simulated in
        USD.
      </p>
      <div>
        {slugs.map((slug) => {
          const m = manifest(slug);
          return (
            <Link key={slug} href={"/configurator/" + slug}>
              <small>
                0{m.bike ? 1 : 2} / {m.bike ? "SUPERSPORT" : "GRAND TOURER"}
              </small>
              <Illustration
                model={m}
                build={{
                  ...m.defaults,
                  paint: m.bike ? "Racing Red" : "Graphite Silver",
                }}
              />
              <h2>{m.name} ↗</h2>
              <p>
                3D orbit · 2D fallback · {Object.keys(m.groups).length}{" "}
                components
              </p>
              <p>{Object.keys(m.groups).join(" / ")}</p>
            </Link>
          );
        })}
      </div>
      <Garage />
      <p>
        Manufacturer vehicles remain in the{" "}
        <Link href="/motorcycles">motorcycle</Link> and{" "}
        <Link href="/cars">car</Link> catalogues.
      </p>
    </section>
  );
}
