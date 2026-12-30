"use client";
import { ModelName } from "@/components/ModelName";
import Link from "next/link";
import { VehiclePhoto } from "./VehiclePhoto";
import { useState } from "react";
import { photos } from "./media";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useRouter } from "next/navigation";
import { Controls } from "../discovery/Shared";
import { usePrefs } from "@/stores/preferences";
import { credits, photoSrc } from "./archive";
import type { Card } from "./collection";
import "./studio.css";
const root = "/brands/yamaha",
  legend = "/motorsport/legends/valentino-rossi",
  gp = "/motorsport/yamaha-motogp";
const sources = {
  debut: "https://global.yamaha-motor.com/news/2004/1018/rossi.html",
  archive:
    "https://global.yamaha-motor.com/race/wgp-50th/race_archive/season2000_10/",
  career:
    "https://www.motogp.com/en/riders/valentino-rossi-undefined/d6f009a8-5a57-49b1-8c68-a9c78349d500",
  legend:
    "https://www.motogp.com/en/news/2021/11/14/valentino-rossi-named-motogp-legend/186201",
  wins: "https://global.yamaha-motor.com/news/2023/0501/corporate.html",
};
function Photo({ id, family }: { id: string; family?: string }) {
  const [failed, setFailed] = useState("");
  const hero = !!family;
  const local = family && photos["yamaha-" + banners[family]]?.[0]?.preview;
  const preview = local && failed !== local.src ? local : undefined;
  const [caption, author, url, license] = credits[id],
    low = usePrefs((s) => s.low);
  return (
    <figure>
      {!low && (
        <Image
          src={preview?.src ?? photoSrc(id)}
          onError={preview ? () => setFailed(preview.src) : undefined}
          alt={preview?.alt ?? caption}
          width={1400}
          height={900}
          sizes={hero ? "(max-width:760px) 100vw, 60vw" : "(max-width:700px) 100vw,50vw"}
          fetchPriority={hero ? "high" : "auto"}
          loading={hero ? "eager" : "lazy"}
        />
      )}
      {preview ? (
        <figcaption>{preview.alt} / Local reference / Rights pending</figcaption>
      ) : (
        <figcaption>
          {caption} · <a href={url}>{author}</a> · <a href={license}>Licence</a> ·
          {id === "r15m" ? "JPEG" : "WebP"}
        </figcaption>
      )}
    </figure>
  );
}
function History() {
  return (
    <article className="chronicle">
      <h2>Valentino Rossi · The Doctor</h2>
      <p>
        Four Yamaha titles. 56 victories and 142 podiums with the marque. The
        number 46 stayed with him through nine world championships across
        classes.
      </p>
      <h3>2004 / A win at Welkom</h3>
      <p>
        On 18 April, Rossi won his first Grand Prix aboard the M1 in South
        Africa. His first Yamaha season ended with the riders’ championship. The
        next year Yamaha took all three crowns.
      </p>
      <Photo id="donington" />
      <p>
        Yamaha’s{" "}
        <a href="https://global.yamaha-motor.com/showroom/cp/collection/racing_yzr-m1_0wp4/">
          2005 YZR-M1 (0WP4)
        </a>{" "}
        used a short-stroke 990 cc inline four with gear-driven camshafts.
      </p>
      <h3>2006–10 / The fight back</h3>
      <p>
        Hayden edged Rossi in 2006. The 800 cc era began with third place in
        2007. Yamaha worked on balance and weight distribution, and Rossi won
        back-to-back titles in 2008 and 2009. Team-mate Jorge Lorenzo took the
        crown in 2010.
      </p>
      <h3>2013–17 / Back at Assen</h3>
      <p>
        After two Ducati seasons, the Italian returned to Yamaha and won at
        Assen. He finished second for three consecutive years from 2014, losing
        the 2015 decider to Lorenzo. In 2017 the Dutch circuit hosted his last
        Grand Prix win.
      </p>
      <Photo id="assen" />
      <h3>2018–21 / The final laps</h3>
      <p>
        Third overall in 2018, Rossi reached the podium twice in 2019 and again
        in Andalusia in 2020. He closed his career with Petronas Yamaha SRT in
        Valencia and entered the MotoGP Legends hall in 2021.
      </p>
      <Photo id="vr46" />
      <p>
        Independent editorial feature. No affiliation or endorsement. Sources{" "}
        {Object.entries(sources).map(([key, url]) => (
          <a key={key} href={url}>
            {" "}
            / {key}
          </a>
        ))}
      </p>
      <Link href={gp}>Explore the YZR-M1 →</Link>
    </article>
  );
}
const banners: Record<string, string> = {
  yamaha: "r1-1998",
  "r-series": "r1-gytr-2025",
  r1: "r1m-2020",
  r15: "r15-id-2017",
  r125: "r125-2023",
  r25: "r25-jp-2025",
  r3: "r3-2019",
  r6: "r6-2017",
  r7: "r7-2022",
  r9: "r9-2025",
  "special-editions": "r1-sp-2006",
  racing: "r6-race-2022",
  motogp: "m1-2009",
  m1: "m1-2004",
};

const covers: Record<string, string> = {
  yamaha: "r1m",
  "r-series": "r15blue",
  r15: "r15v4",
  r1: "r1",
  r3: "r3",
  r25: "r25",
  r6: "r6",
  r7: "ow02",
  r9: "r9",
  r125: "r125",
  rossi: "sachsenring",
  motogp: "assen",
  racing: "vr46",
  m1: "donington",
  "special-editions": "r15v3",
};
export default function Heritage({
  code,
  results,
  total,
  choices,
}: {
  code: string;
  results: Card[];
  total: number;
  choices: Record<string, string[]>;
}) {
  const params = useSearchParams(),
    router = useRouter(),
    special = code === "special-editions",
    rossi = code === "rossi";
  function change(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (key === "family") {
      next.delete("edition");
      next.delete("colour");
    }
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "limit") next.delete("limit");
    router.push("?" + next, { scroll: false });
  }
  const heading =
    (
      {
        yamaha: "Yamaha",
        r1: "R1 & R1M",
        rossi: "Valentino Rossi",
        motogp: "Yamaha MotoGP",
        racing: "Racing",
        m1: "YZR-M1",
        "special-editions": "Special editions",
      } as Record<string, string>
    )[code] || code.toUpperCase();
  return (
    <div className={"mvStudio " + (rossi ? "doctor" : "")}>
      <div className="mvCover">
        <Photo family={code} id={covers[code] || "r1"} />
        <div>
          <small>{rossi ? "46 / THE DOCTOR" : "YAMAHA / HERITAGE"}</small>
          <h1>{heading}</h1>
          <p>
            {rossi
              ? "From Welkom to Valencia"
              : "Engineering through the years"}
          </p>
        </div>
      </div>
      <nav>
        <Link href={root}>Yamaha</Link>
        {[
          "r-series",
          "r15",
          "r125",
          "r25",
          "r3",
          "r6",
          "r7",
          "r9",
          "r1",
          "special-editions",
          "racing",
        ].map((k) => (
          <Link
            key={k}
            aria-current={code === k ? "page" : undefined}
            href={root + "/" + k}
          >
            {k.replace("-", " ").toUpperCase()}
          </Link>
        ))}
        <Link href={gp}>MotoGP</Link>
        <Link href={legend}>Rossi 46</Link>
        <Link href="/compare">Compare →</Link>
      </nav>
      {rossi && <History />}
      {code === "r6" && (
        <p>
          <a href="https://www.moto.it/news/nuova-yzf-r6-liscia-ovalentino-rossi-785.html">
            R46 archive · Valencia, October 2004
          </a>{" "}
          — Rossi introduced a yellow and black R6 with Aldo Drudi graphics.
          Exact market specifications remain under review.
        </p>
      )}
      <h2>
        {rossi ? "Selected M1 seasons" : "Evolution"}{" "}
        <small>{total} records</small>
      </h2>
      <p>
        Years identify releases or seasons. Later editions and technical
        references carry separate dates. Production availability requires local
        confirmation.
      </p>
      <div className="mvTools">
        {Object.keys(choices).map((k) => (
          <label key={k}>
            {k}
            <select
              value={params.get(k) || ""}
              onChange={(e) => change(k, e.target.value)}
            >
              <option value="">All</option>
              {choices[k].map((v) => (
                <option value={v} key={v}>
                  {v.replaceAll("-", " ")}
                </option>
              ))}
            </select>
          </label>
        ))}
        <button
          onClick={() => router.push(location.pathname, { scroll: false })}
        >
          Reset
        </button>
      </div>
      {!results.length && (
        <p role="status">No matching releases. Reset the archive filters.</p>
      )}
      {results.map(({ vehicle: v, archive, power }) => {
        const a = archive;
        return (
          <article className="mvRelease" key={v.id}>
            <div>
              <small>
                {a.year} / {a.market} / {a.classification}
              </small>
              <h3>
                <Link href={"/motorcycles/" + v.slug}>
                  <ModelName text={v.name} /> ↗
                </Link>
              </h3>
              <p>{a.story}</p>
              {a.launch && <p>{a.launch}</p>}
              {typeof power === "number" && (
                <div>
                  {power} kW · {v.model_year}
                  <meter
                    aria-label="Maximum power in kilowatts"
                    max="160"
                    value={power}
                  />
                </div>
              )}
              <p>{a.colours?.join(" / ")}</p>
              {a.editions
                .filter(
                  (e) =>
                    !params.get("edition") || params.get("edition") === e.id,
                )
                .map((e) => (
                  <p key={e.id}>
                    <Link href={root + "/special-editions?edition=" + e.id}>
                      {e.year} · {e.name} · {e.colour}
                    </Link>{" "}
                    <a href={e.source}>Evidence ↗</a>
                  </p>
                ))}
              <p>
                <a href={a.source}>
                  {a.secondary ? "Independent" : "Manufacturer"} source ↗
                </a>{" "}
                {a.intro && (
                  <a href={a.intro}>
                    {" "}
                    / Introduction{" "}
                    {v.slug === "yamaha-r15m"
                      ? "₹177,800 at launch"
                      : v.slug === "yamaha-r15-v4"
                        ? "₹167,800–172,800 at launch"
                        : ""}
                  </a>
                )}
              </p>
              <Controls v={v} />
            </div>
            <VehiclePhoto
              view="collection"
              slug={special ? undefined : v.slug}
              localOnly
              fallback={
                (a.photos.length || v.slug === "yamaha-r15m") && !special ? (
                  <Photo id={a.photos[0] || "r15m"} />
                ) : (
                  <div className="mvBlank">
                    {a.family} / {a.year}
                    <small>
                      {special ? "Edition" : "Model"} photography pending
                    </small>
                  </div>
                )
              }
            />
          </article>
        );
      })}
      {total > results.length && (
        <button onClick={() => change("limit", String(results.length + 12))}>
          Load more releases
        </button>
      )}
      <p>
        <a href="/images/heritage/CREDITS.md">
          Image credits, changes and licence terms
        </a>
      </p>
    </div>
  );
}
