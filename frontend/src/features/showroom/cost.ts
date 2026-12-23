export const inputs = {
  price: "Purchase price (₹)",
  down: "Down payment (₹)",
  apr: "Annual interest (%)",
  months: "Loan term (months)",
  distance: "Monthly distance (km)",
  rate: "Energy price",
  usage: "Consumption",
  insurance: "Annual insurance (₹)",
  maintenance: "Annual maintenance (₹)",
  other: "Other annual costs (₹)",
  resale3: "Resale after 3 years (₹)",
  resale5: "Resale after 5 years (₹)",
};
export type Key = keyof typeof inputs;
export type Values = Partial<Record<Key, number>>;
export const keys = Object.keys(inputs) as Key[];
export const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
export function estimate(x: Values, unit: string) {
  if (unit !== "km/L" && unit !== "kWh/100 km")
    throw Error("Choose compatible energy units.");
  const caps: Values = {
    months: 600,
    apr: 100,
    distance: 100000,
    rate: 100000,
    usage: 1000,
  };
  function num(k: Key, optional = false) {
    const n = x[k];
    if (optional && n === undefined) return 0;
    if (
      n === undefined ||
      !Number.isFinite(n) ||
      n < 0 ||
      n > (caps[k] ?? 1e10)
    )
      throw Error(
        "Check " +
          inputs[k] +
          ". Use a value between 0 and " +
          (caps[k] ?? 1e10) +
          ".",
      );
    return n;
  }
  const price = num("price"),
    down = num("down"),
    p = price - down;
  if (!price || p < 0)
    throw Error(
      "Enter a positive price and a down payment no greater than the price.",
    );
  const r = num("apr", !p) / 1200,
    n = num("months", !p);
  if (!Number.isInteger(n) || (p > 0 && !n))
    throw Error("Enter a whole number of months, at least one for a loan.");
  const usage = num("usage");
  if (usage < 0.01)
    throw Error("Consumption or efficiency must be at least 0.01.");
  const energy =
    num("distance") * num("rate") * (unit === "km/L" ? 1 / usage : usage / 100);
  const annual =
    energy * 12 + num("insurance") + num("maintenance") + num("other");
  const factor = (m: number) => -Math.expm1(-m * Math.log1p(r));
  const emi = !p ? 0 : !r ? p / n : (p * r) / factor(n);
  function horizon(years: 3 | 5) {
    const paid = Math.min(n, years * 12);
    const outstanding =
      paid === n ? 0 : r ? (emi * factor(n - paid)) / r : emi * (n - paid);
    const cash = down + emi * paid + annual * years;
    const resale = num(years === 3 ? "resale3" : "resale5", true);
    return { cash, outstanding, resale, cost: cash + outstanding - resale };
  }
  const result = {
    energy,
    annual,
    monthly: emi + annual / 12,
    emi,
    repayment: emi * n,
    interest: Math.max(0, emi * n - p),
    three: horizon(3),
    five: horizon(5),
  };
  if (
    !Object.values({ ...result, ...result.three, ...result.five })
      .filter((v) => typeof v === "number")
      .every(Number.isFinite)
  )
    throw Error("Values exceed calculation limits.");
  return result;
}
