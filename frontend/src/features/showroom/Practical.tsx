import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { machine, request, title } from "@/services/catalog";
import { href } from "@/services/discovery";
import { Source, field, display } from "./Specifications";
import type { Sheet } from "./server";
function LowerSeat({ height }: { height: number }) {
  const q = useQuery({
    queryKey: ["standard-seat"],
    queryFn: ({ signal }) =>
      request(
        "showrooms/bike/bmw-s-1000-rr",
        z.object({
          vehicle: machine,
          sheets: z.array(
            z.object({
              fields: z.object({ seat_height_mm: z.number().optional() }),
            }),
          ),
        }),
        undefined,
        signal,
      ),
  });
  const seat = q.data?.sheets.find((s) => s.fields.seat_height_mm)?.fields
    .seat_height_mm;
  return q.data && seat && seat < height ? (
    <Link href={href(q.data.vehicle)}>
      Lower standard seat · {title(q.data.vehicle)} ({seat} mm, Italy · year
      unconfirmed) →
    </Link>
  ) : null;
}
export default function Practical({
  bike,
  sheets,
}: {
  bike: boolean;
  sheets: Sheet[];
}) {
  const [a, setA] = useState(""),
    [b, setB] = useState(""),
    [inch, change] = useState(false);
  const basis = sheets.find(
      (s) => s.fields[bike ? "seat_height_mm" : "length_mm"],
    ),
    f = basis?.fields || {};
  const unit = inch ? "in" : "mm",
    factor = inch ? 25.4 : 1,
    first = Number(a) * factor,
    second = Number(b) * factor;
  const invalid = !!(
    (a && (first <= 0 || first > (bike ? 3000 : 50000))) ||
    (b && (second <= 0 || second > (bike ? 2000 : 50000))) ||
    (bike && a && b && first <= second)
  );
  const seat = Number(f.seat_height_mm);
  const delta = (v: number) => (v / factor).toFixed(1) + " " + unit;
  return (
    <section id="fit">
      <small>04 / Everyday use</small>
      <h2>{bike ? "Rider fit assistant" : "Dimensions & parking"}</h2>
      <button
        onClick={() => {
          setA("");
          setB("");
          change(!inch);
        }}
      >
        Use {inch ? "millimetres" : "inches"}
      </button>
      {!basis && (
        <p>
          Verified {bike ? "seat height" : "dimensions"} unavailable. A
          comparison needs manufacturer data.
        </p>
      )}
      {!bike && (
        <svg
          className="plan"
          viewBox="0 0 600 215"
          role="img"
          aria-label="Schematic car plan showing length and width"
        >
          <g fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M100 62 Q56 70 56 116 Q56 164 100 172 H445 Q506 170 506 116 Q506 64 445 62 Z M160 68 Q190 116 160 166 L335 166 Q304 116 335 68 Z M160 68 L117 79 V155 L160 166 M335 68 L390 80 V154 L335 166 M56 25H506 M56 17V33 M506 17V33 M536 62V172 M529 62H543 M529 172H543" />
          </g>
          <g fill="currentColor" fontSize="17" textAnchor="middle">
            <text x="280" y="50">
              {f.length_mm ? display("length_mm", f.length_mm, inch) : "Length"}
            </text>
            <text transform="translate(562 117) rotate(90)">
              {f.width_mm ? display("width_mm", f.width_mm, inch) : "Width"}
            </text>
          </g>
        </svg>
      )}
      <p>
        {bike
          ? "Compare your inseam with the standard seat. Height provides context only."
          : "Illustrative plan · not to scale. Enter your available parking space. Width uses mirrors where documented."}{" "}
        Inputs stay on this page.
      </p>
      <dl>
        {(bike
          ? ["seat_height_mm", "kerb_kg", "wet_no_fuel_kg"]
          : [
              "length_mm",
              "width_mm",
              "mirror_width_mm",
              "height_mm",
              "wheelbase_mm",
              "clearance_mm",
              "seats",
              "boot_l",
              "turning_circle_m",
            ]
        ).map((k) => (
          <div key={k}>
            <dt>{field(k)}</dt>
            <dd>{f[k] ? display(k, f[k], inch) : "Unavailable"}</dd>
          </div>
        ))}
      </dl>
      {basis && <Source s={basis} />}
      <div className="mvFields">
        <label>
          {bike ? "Rider height" : "Parking length"} ({unit})
          <input
            autoComplete="off"
            type="number"
            min="0"
            step="any"
            value={a}
            onChange={(e) => setA(e.target.value)}
          />
        </label>
        <label>
          {bike ? "Inseam" : "Parking width"} ({unit})
          <input
            autoComplete="off"
            type="number"
            min="0"
            step="any"
            value={b}
            onChange={(e) => setB(e.target.value)}
          />
        </label>
      </div>
      <div aria-live="polite">
        {invalid ? (
          <p role="alert">Check the measurements and units.</p>
        ) : bike ? (
          seat > 0 &&
          b && (
            <>
              <p>Inseam minus seat height · {delta(second - seat)}</p>
              {[
                ["Inseam", second],
                ["Seat", seat],
              ].map(([name, value]) => (
                <div key={name}>
                  {name} · {delta(+value)}
                  <span
                    className="measure"
                    style={{
                      width:
                        (100 * Number(value)) / Math.max(second, seat) + "%",
                    }}
                  />
                </div>
              ))}
            </>
          )
        ) : (
          a &&
          b &&
          f.length_mm &&
          f.width_mm && (
            <p>
              Remaining length {delta(first - Number(f.length_mm))} · Remaining
              width {delta(second - Number(f.mirror_width_mm || f.width_mm))}
            </p>
          )
        )}
      </div>
      <p>
        {bike
          ? "Seat width, suspension sag, footwear, technique and body proportions affect reach. Check fit in person before riding."
          : "Allow for mirrors, doors, obstructions and manoeuvring space. Positive clearance alone cannot guarantee a fit."}
      </p>
      {bike && seat > 832 && <LowerSeat height={seat} />}
    </section>
  );
}
