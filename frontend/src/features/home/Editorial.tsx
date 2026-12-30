import { usePrefs } from "@/stores/preferences";
import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { media, discovery } from "./media";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUpRight } from "lucide-react";

export function Split({ browse }: { browse: (kind: string) => void }) {
  return (
    <section className="split" id="discover" aria-label="Choose your universe">
      {[
        [discovery[0], "Four wheels", "Cars", "car"],
        [discovery[1], "Two wheels", "Motorcycles", "bike"],
      ].map(([file, label, action, kind]) => (
        <button key={kind} onClick={() => browse(kind)}>
          <Image src={file} fill sizes="(max-width:700px) 100vw, 60vw" alt="" />
          <span>
            <small>{label}</small>Explore {action}
            <ArrowUpRight />
          </span>
        </button>
      ))}
    </section>
  );
}

const topics = [
  [
    "Engine",
    "Combustion raises pressure in each cylinder, pushing a piston that turns the crankshaft. Torque measures the twisting force at that shaft. Power depends on both torque and rotational speed, measured in RPM. An engine with a broad torque curve can pull strongly without frequent gear changes.",
    "engine",
    "engine",
    "Engine intake and power delivery",
  ],
  [
    "Aerodynamics",
    "Air flowing around the body creates pressure differences. A rear wing can generate downforce, increasing the load on the tyres. It also adds drag. At a fixed aerodynamic setting, doubling speed roughly quadruples both forces. Balancing the load between the axles helps keep the car stable at speed.",
    "aerodynamics",
    "wing",
    "Airflow across a rear wing",
  ],
  [
    "Braking",
    "Hydraulic pressure carries force from the master cylinder to pistons in the caliper. Pads squeeze the disc and friction converts kinetic energy into heat. Doubling speed gives the brakes four times as much energy to dissipate for a stop. Ventilation helps prevent heat from reducing friction and causing brake fade.",
    "braking",
    "brakes",
    "Disc cooling and pad friction",
  ],
  [
    "Suspension",
    "A spring compresses as a wheel rises over a bump. The damper controls how quickly it compresses and rebounds, dissipating energy as heat. Under braking, load transfers towards the front tyres. Well-chosen damping limits oscillation while letting the wheels follow uneven surfaces and maintain tyre contact.",
    "suspension",
    "coilover",
    "Spring and damper assembly",
  ],
  [
    "Lightweight materials",
    "Reducing mass improves the power-to-weight ratio without changing engine output. Carbon fibre composites can provide high stiffness along the fibres, so engineers orient each layer to carry specific loads. The tradeoffs include costly manufacturing and impact damage that can be difficult to detect beneath the surface.",
    "lightweight-materials",
    "carbon",
    "Fibre orientation and stiffness",
  ],
  [
    "Performance electronics",
    "Wheel-speed sensors help ABS detect impending wheel lock and reduce brake pressure. Traction control monitors driven-wheel slip and can reduce torque through the electronic throttle. An inertial measurement unit senses acceleration and rotation, helping a motorcycle controller adapt its intervention as the rider leans into a corner.",
    "electronics",
    "ecu",
    "Electronic control and sensor inputs",
  ],
];
const races = [
  [
    "Formula 1",
    "Open wheels. Single seats. Airflow shapes the car from front wing to diffuser.",
    "motorsport/formula",
    "formula-1",
  ],
  [
    "MotoGP",
    "Prototype motorcycles built for the circuit, with the rider shifting the balance through every corner.",
    "motorsport/rider",
    "motogp",
  ],
  [
    "World Superbike",
    "Production-based racing motorcycles take their road-going roots to the grid.",
    "motorcycles/apex",
    "worldsbk",
  ],
  [
    "Endurance",
    "A shared cockpit, changing conditions and a long race against wear and time.",
    "motorsport/circuit",
    "endurance",
  ],
];
function Photo({ file, slide = false }: { file: string; slide?: boolean }) {
  return (
    <AnimatePresence initial={false}>
      <Frame key={file} file={file} slide={slide} />
    </AnimatePresence>
  );
}
function Frame({ file, slide }: { file: string; slide: boolean }) {
  const low = usePrefs((s) => s.low);
  const reduced = useReducedMotion() || low;
  return (
    <motion.div
      className="photo"
      key={file}
      initial={{ opacity: reduced ? 1 : 0, x: slide && !reduced ? 8 : 0 }}
      exit={{ opacity: 0 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: reduced ? 0 : 0.4 }}
    >
      <Image
        fill
        src={file.startsWith("/") ? file : "/images/" + file + ".webp"}
        alt=""
        sizes="(max-width:760px) 100vw, 65vw"
      />
    </motion.div>
  );
}

export function Engineering() {
  const [active, set] = useState(0);
  return (
    <section className="engineering blockSpace">
      <div className="plate">
        <Photo
          file={media(
            topics[active][2],
            "/images/engineering/" + topics[active][3] + ".webp",
          )}
        />
        <small>
          FIG. 0{active + 1} — {topics[active][4]}
        </small>
      </div>
      <div>
        <p className="eyebrow">Engineering</p>
        <h2>
          Under the skin<em>.</em>
        </h2>
        {topics.map(([name, caption], i) => (
          <div className="topic" key={name}>
            <button
              aria-expanded={active === i}
              aria-controls={"topic-" + i}
              onClick={() => set(i)}
            >
              <small>0{i + 1}</small>
              {name}
            </button>
            <p id={"topic-" + i} hidden={active !== i}>
              {caption}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
export function Studio() {
  const [bike, set] = useState(false);
  return (
    <section className="studio blockSpace">
      <div>
        <p className="eyebrow">Studio preview</p>
        <h2>
          Choose your
          <br />
          silhouette<em>.</em>
        </h2>
        <p>
          Explore vehicle photography and specifications in Studio.{" "}
          <Link
            prefetch={false}
            href={
              "/configurator/" + (bike ? "yamaha-r1m-2015" : "ferrari-296-gtb")
            }
          >
            Open MOTORVERSE Studio →
          </Link>
        </p>
        <div className="tabs">
          {["Sports car", "Superbike"].map((name, i) => (
            <button
              key={name}
              aria-pressed={bike === !!i}
              onClick={() => set(!!i)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="studioFrame">
        <Photo slide file={discovery[Number(bike)]} />
      </div>
    </section>
  );
}
export function Racing({ browse }: { browse: (kind: string) => void }) {
  const [i, set] = useState(0);
  return (
    <section className="racing blockSpace" id="motorsport">
      <Photo file={races[i][2]} />
      <div>
        <p className="eyebrow">Motorsport</p>
        <h2>
          Race division<em>.</em>
        </h2>
        <div className="tabs">
          {races.map(([name], n) => (
            <button key={name} aria-pressed={n === i} onClick={() => set(n)}>
              {name}
            </button>
          ))}
        </div>
        <p>{races[i][1]}</p>
        <button className="textLink" onClick={() => browse(races[i][3])}>
          View machines <ArrowUpRight />
        </button>
      </div>
    </section>
  );
}
