import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowUpRight } from "lucide-react";

export function Split({ browse }: { browse: (kind: string) => void }) {
  return (
    <section className="split" id="discover" aria-label="Choose your universe">
      {[
        ["cars/road", "Four wheels", "Cars", "car"],
        ["motorcycles/apex", "Two wheels", "Motorcycles", "bike"],
      ].map(([file, label, action, kind]) => (
        <button key={file} onClick={() => browse(kind)}>
          <Image
            src={"/images/" + file + ".webp"}
            fill
            sizes="(max-width:700px) 100vw, 60vw"
            alt=""
          />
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
    "A turning crankshaft carries combustion energy to the transmission. Gear ratios trade wheel speed for torque.",
    "engineering/engine",
  ],
  [
    "Aerodynamics",
    "Air pressure above and below a wing can push the tyres into the road. More downforce often brings more drag.",
    "hero/tunnel",
  ],
  [
    "Braking",
    "Pads squeeze a spinning disc, converting motion to heat. Air flowing across the disc carries heat away.",
    "engineering/brakes",
  ],
  [
    "Suspension",
    "Springs support the chassis. Dampers control how quickly it settles after a bump.",
    "motorcycles/street",
  ],
  [
    "Lightweight materials",
    "Reducing wheel mass gives the suspension less weight to move as the road rises and falls.",
    "cars/twilight",
  ],
  [
    "Performance electronics",
    "Traction control uses sensor signals to detect wheel slip and adjust drive torque.",
    "cars/electric",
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
function Photo({ file }: { file: string }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className="photo"
      key={file}
      initial={{ opacity: reduced ? 1 : 0.45 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
    >
      <Image
        fill
        src={"/images/" + file + ".webp"}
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
        <Photo file={topics[active][2]} />
        <small>
          FIG. 0{active + 1} — {topics[active][0]}
        </small>
      </div>
      <div>
        <p className="eyebrow">Engineering</p>
        <h2>
          Under the skin<em>.</em>
        </h2>
        {topics.map(([name, caption], i) => (
          <div className="topic" key={name}>
            <button aria-pressed={active === i} onClick={() => set(i)}>
              <small>0{i + 1}</small>
              {name}
            </button>
            {active === i && <p>{caption}</p>}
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
          Explore two original concepts with custom paint, wheels and 3D
          controls.{" "}
          <Link href={"/configurator/" + (bike ? "r-sport" : "gt")}>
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
      <Photo file={bike ? "hero/rider" : "hero/scarlet"} />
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
