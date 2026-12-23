"use client";
import { useState } from "react";
import { estimate, inputs, keys, money, type Values } from "./cost";
export default function Ownership({
  onCost,
}: { onCost?: (n?: number) => void } = {}) {
  const [electric, set] = useState(false),
    [error, fail] = useState(""),
    [result, show] = useState<ReturnType<typeof estimate>>();
  const unit = electric ? "kWh/100 km" : "km/L";
  function clear() {
    show(undefined);
    onCost?.();
    fail("");
  }
  return (
    <section id={onCost ? undefined : "ownership"}>
      <small>05 / India · Personal estimate</small>
      <h2>Cost of ownership</h2>
      <p>
        Use your own INR assumptions. Enter zero for costs you want to exclude.
        For cash purchases enter the full price as the down payment. No demo
        prices are applied.
      </p>
      <form
        onReset={() => {
          set(false);
          clear();
        }}
        onChange={clear}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget),
            x: Values = {};
          for (const key of keys) {
            const value = f.get(key);
            if (value !== null && value !== "") x[key] = Number(value);
          }
          try {
            const result = estimate(x, unit);
            show(result);
            onCost?.(result.annual);
          } catch (err) {
            fail((err as Error).message);
          }
        }}
      >
        <label>
          Energy source
          <select
            value={electric ? "Electric" : "Fuel"}
            onChange={(e) => set(e.target.value === "Electric")}
          >
            <option>Fuel</option>
            <option>Electric</option>
          </select>
        </label>
        <div className="mvFields">
          {keys.map((k) => (
            <label key={k + (["rate", "usage"].includes(k) ? unit : "")}>
              {k === "rate"
                ? electric
                  ? "Tariff (₹/kWh)"
                  : "Fuel price (₹/L)"
                : k === "usage"
                  ? electric
                    ? "Consumption (kWh/100 km)"
                    : "Efficiency (km/L)"
                  : inputs[k]}
              {k.startsWith("resale") ? " · optional" : ""}
              <input
                name={k}
                type="number"
                step={k === "months" ? 1 : "any"}
                min="0"
                required={!["resale3", "resale5", "months", "apr"].includes(k)}
              />
            </label>
          ))}
        </div>
        <button className="primary">Calculate costs</button>{" "}
        <button type="reset">Reset</button>
        {error && <p role="alert">{error}</p>}
      </form>
      <div aria-live="polite">
        {result && (
          <div className="mvResults">
            <h3>Monthly cash flow · {money(result.monthly)}</h3>
            <p>
              Average during repayment including {money(result.energy)} for
              energy. Excludes the initial down payment.
            </p>
            <dl>
              {Object.entries({
                "Annual running expenses": result.annual,
                "Monthly EMI": result.emi,
                "Loan repayment": result.repayment,
                "Total interest": result.interest,
              }).map(([k, n]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{money(n)}</dd>
                </div>
              ))}
            </dl>
            {[result.three, result.five].map((h, i) => (
              <div key={i}>
                <h3>
                  {i ? 5 : 3}-year economic cost · {money(h.cost)}
                </h3>
                <p>
                  Cash spent {money(h.cash)} + principal outstanding{" "}
                  {money(h.outstanding)} − resale {money(h.resale)}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
      <p>
        Fixed reducing-balance EMI. Blank resale means no resale credit. Assumes
        constant costs, no separate fees, taxes or inflation. This estimate does
        not indicate loan approval or provide financial advice.
      </p>
    </section>
  );
}
