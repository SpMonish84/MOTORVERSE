"use client";
import Image from "next/image";
import { usePrefs } from "@/stores/preferences";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getFacets, label, matches, type Kind } from "@/services/discovery";
import { request } from "@/services/catalog";
import { Card, Failure, Loading } from "./Shared";
const questions = [
  "Which machines?",
  "Set a budget",
  "Where will you go?",
  "What matters most?",
  "Choose a class",
  "Your shortlist",
];
const purposes = {
  daily: "Daily commuting",
  weekend: "Weekend enjoyment",
  touring: "Long-distance touring",
  performance: "Performance driving",
  track: "Track experience",
  luxury: "Luxury",
  adventure: "Adventure",
};
const priorities = [
  "performance",
  "comfort",
  "practicality",
  "efficiency",
  "technology",
  "handling",
];
export default function Finder() {
  const { ready, low } = usePrefs();
  const [step, go] = useState(0),
    [kind, setKind] = useState<Kind | "both">("both"),
    [budget, price] = useState(""),
    [mandatory, requireBudget] = useState(false),
    [road, setRoad] = useState(false),
    [purpose, setPurpose] = useState("weekend"),
    [priority, prefer] = useState("handling"),
    [category, setClass] = useState("");
  const cars = useQuery({
    queryKey: ["facets", "car"],
    enabled: step === 4 && kind !== "bike",
    queryFn: ({ signal }) => getFacets("car", signal),
  });
  const bikes = useQuery({
    queryKey: ["facets", "bike"],
    enabled: step === 4 && kind !== "car",
    queryFn: ({ signal }) => getFacets("bike", signal),
  });
  const classes = [
    ...(kind === "bike" ? [] : (cars.data?.choices.category ?? [])),
    ...(kind === "car" ? [] : (bikes.data?.choices.category ?? [])),
  ];
  const body = {
    kind,
    budget: budget ? Math.round(Number(budget) * 100) : null,
    mandatory: !!budget && mandatory,
    road,
    purpose,
    priority,
    category: category || null,
  };
  const result = useQuery({
    queryKey: ["matches", body],
    enabled: step === 5,
    queryFn: ({ signal }) =>
      request("discovery/recommend", matches, body, signal),
  });
  function restart() {
    go(0);
    setKind("both");
    price("");
    requireBudget(false);
    setRoad(false);
    setPurpose("weekend");
    prefer("handling");
    setClass("");
  }
  return (
    <section className="finder">
      {ready && !low && step < 5 && (
        <div className="findArt">
          <Image
            fill
            alt=""
            src={
              kind === "bike"
                ? "/images/motorcycles/street.webp"
                : "/images/cars/twilight.webp"
            }
            sizes="45vw"
          />
        </div>
      )}
      <p className="eyebrow">
        Find my machine / {step < 5 ? "0" + (step + 1) + " of 05" : "Results"}
      </p>
      <form
        key={step}
        onSubmit={(e) => {
          e.preventDefault();
          if (step < 5) go(step + 1);
        }}
      >
        <h1>
          {questions[step]}
          {!questions[step].endsWith("?") && <em>.</em>}
        </h1>
        {step === 0 && (
          <>
            <div className="answers">
              {(["car", "bike", "both"] as const).map((k, i) => (
                <button
                  type="button"
                  key={k}
                  aria-pressed={kind === k}
                  onClick={() => {
                    setKind(k);
                    setClass("");
                  }}
                >
                  {["Car", "Motorcycle", "Explore both"][i]}
                </button>
              ))}
            </div>
            <label>
              <input
                type="checkbox"
                checked={road}
                onChange={(e) => setRoad(e.target.checked)}
              />{" "}
              Require confirmed road eligibility
            </label>
          </>
        )}
        {step === 1 && (
          <>
            <p>
              Only two machines have demo prices in USD. Leave blank to skip. No
              Indian retail prices are available.
            </p>
            <label>
              Maximum demo USD
              <input
                type="number"
                min={0}
                step="0.01"
                max={1000000000}
                placeholder="Optional"
                value={budget}
                onChange={(e) => price(e.target.value)}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={!!budget && mandatory}
                disabled={!budget}
                onChange={(e) => requireBudget(e.target.checked)}
              />{" "}
              Require this limit and exclude unknown prices
            </label>
          </>
        )}
        {step === 2 && (
          <>
            <div className="answers">
              {Object.entries(purposes).map(([k, name]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={purpose === k}
                  onClick={() => setPurpose(k)}
                >
                  {name}
                </button>
              ))}
            </div>
            <p>
              Competition machines appear only for track experiences without the
              road requirement.
            </p>
          </>
        )}
        {step === 3 && (
          <>
            <div className="answers">
              {priorities.map((x) => (
                <button
                  key={x}
                  type="button"
                  aria-pressed={priority === x}
                  onClick={() => prefer(x)}
                >
                  {label(x)}
                </button>
              ))}
            </div>
            <p>
              These preferences match catalogue classes, not measured comfort or
              handling ratings.
            </p>
          </>
        )}
        {step === 4 && (
          <>
            {(cars.isError || bikes.isError) && (
              <Failure
                retry={() => {
                  if (cars.isError) cars.refetch();
                  if (bikes.isError) bikes.refetch();
                }}
              />
            )}
            <label>
              Preferred category
              <select
                value={category}
                onChange={(e) => setClass(e.target.value)}
              >
                <option value="">Any class</option>
                {classes.map((c) => (
                  <option key={c} value={c}>
                    {label(c)}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        {step === 5 && (
          <>
            <p>
              {label(kind)} · {label(purpose)} · {label(priority)}{" "}
              {road ? "· Road required" : ""}{" "}
              {budget
                ? "· USD " + budget + (mandatory ? " maximum" : " preferred")
                : ""}
            </p>
            {result.error ? (
              <Failure retry={result.refetch} />
            ) : !result.data ? (
              <Loading />
            ) : result.data.length ? (
              <div className="machines">
                {result.data.map((r) => (
                  <Card key={r.vehicle.id} v={r.vehicle} reasons={r.reasons} />
                ))}
              </div>
            ) : (
              <div className="notice" role="status">
                No matches.{" "}
                {body.mandatory
                  ? "Try skipping the budget or increasing your limit."
                  : road
                    ? "Few machines have confirmed eligibility. Try another type."
                    : "Broaden your preferred category or purpose."}
              </div>
            )}
          </>
        )}
        <div className="wizardActions">
          {step > 0 && (
            <button type="button" onClick={() => go(step - 1)}>
              Back
            </button>
          )}
          {step < 5 && (
            <button className="cta">
              {step === 4 ? "Show matches" : "Continue"}
            </button>
          )}
          {step > 0 && (
            <button type="button" onClick={restart}>
              Restart
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
