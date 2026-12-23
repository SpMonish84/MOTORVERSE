import { useState } from "react";
import type { Sheet } from "./server";
import { Source, display, field } from "./Specifications";
import { Finishes, Recording } from "./InteractiveMedia";
const notes: Record<string, string> = {
  front_disc_mm:
    "The front brake discs rotate with the wheel. The calipers clamp them to slow rotation. Diameter alone cannot predict stopping distance.",
  rear_disc_mm:
    "The rear disc transfers braking torque to the rear wheel. Its diameter is measured across the rotor.",
  wheelbase_mm:
    "Wheelbase measures the distance between the front and rear axle centres. It is distinct from overall length.",
  displacement_cc:
    "Displacement is the total swept volume of the combustion cylinders. Electric motor output does not contribute to this volume.",
  torque_nm:
    "Torque describes twisting force. The value here is the manufacturer’s peak figure.",
  power_kw:
    "Power measures the rate of work. A peak output figure alone cannot describe acceleration.",
  battery_kwh:
    "Capacity describes stored energy. Usable energy and driving range depend on additional measurements.",
};
export default function Engineering({ sheets }: { sheets: Sheet[] }) {
  const [active, set] = useState(0),
    s = sheets.at(-1);
  const keys = Object.keys(notes).filter((k) => s?.fields[k] != null);
  const illustrated =
    keys.slice(0, 3).join() === "front_disc_mm,rear_disc_mm,wheelbase_mm";
  return (
    <section id="engineering">
      <small>02 / Anatomy</small>
      <h2>Engineering</h2>
      {illustrated && (
        <>
          <div className="cutaway">
            <svg
              viewBox="0 0 600 200"
              aria-label="Brake rotor centres and distance between axles, front to the left"
              role="img"
            >
              <g stroke="currentColor" fill="none">
                {[100, 500].map((x) => (
                  <g key={x}>
                    {[82, 74, 46, 33, 13].map((r) => (
                      <circle
                        key={r}
                        cx={x}
                        cy="100"
                        r={r}
                        strokeWidth={r === 46 ? 5 : 1}
                      />
                    ))}
                    <circle
                      cx={x}
                      cy="100"
                      r="40"
                      strokeDasharray="2 7"
                      strokeWidth="4"
                    />
                  </g>
                ))}
                <path d="M100 100H500M192 93V107M408 93V107" />
              </g>
            </svg>
            {[1 / 6, 5 / 6, 0.5].map((x, i) => (
              <button
                key={x}
                aria-label={i + 1 + " Inspect " + field(keys[i])}
                aria-pressed={active === i}
                style={{ left: x * 100 + "%" }}
                onClick={() => set(i)}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <p>Brake and axle schematic · front at left · not to scale</p>
        </>
      )}
      {s && keys.length ? (
        keys.map((k, i) => (
          <div key={k} className="part">
            <button
              aria-expanded={i === active}
              onClick={() => set(i === active ? -1 : i)}
            >
              {i + 1} / {field(k)} {active === i ? "−" : "+"}
            </button>
            {active === i && (
              <div>
                <strong>{display(k, s.fields[k])}</strong>
                <p>{notes[k]}</p>
                <Source s={s} />
              </div>
            )}
          </div>
        ))
      ) : (
        <p>Component information awaits a matching technical source.</p>
      )}
      <Finishes />
      <Recording />
    </section>
  );
}
