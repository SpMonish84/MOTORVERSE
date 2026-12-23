import { test, expect } from "@playwright/test";
import { estimate, money, type Values } from "../src/features/showroom/cost";
const sample = {
  price: 100000,
  down: 0,
  months: 12,
  apr: 12,
  distance: 1000,
  usage: 20,
  rate: 100,
  insurance: 6000,
  maintenance: 3000,
  other: 3000,
};
const run = (x: Values = {}, unit = "km/L") =>
  estimate({ ...sample, ...x }, unit);
test("standard EMI and interest", () => {
  expect(run().emi).toBeCloseTo(8884.88, 2);
  expect(run().interest).toBeCloseTo(6618.55, 2);
});
test("zero interest", () =>
  expect(run({ apr: 0 }).repayment).toBeCloseTo(100000));
test("cash", () =>
  expect(run({ down: 100000, months: 0, apr: undefined }).emi).toBe(0));
test("fuel", () => expect(run().energy).toBe(5000));
test("electric", () =>
  expect(run({ rate: 8 }, "kWh/100 km").energy).toBe(1600));
test("three years", () =>
  expect(run({ apr: 0, resale3: 50000 }).three.cost).toBe(266000));
test("five years", () => expect(run({ apr: 0 }).five.cost).toBe(460000));
test("outstanding principal", () => {
  const h = run({ months: 100, apr: 0 }).three;
  expect(h.outstanding).toBe(64000);
  expect(h.cash).toBe(252000);
  expect(h.cost).toBe(316000);
});
test("amortisation at horizon", () => {
  const h = run({ months: 37 });
  expect(h.three.outstanding).toBeCloseTo(h.emi / 1.01);
});
test("round only for display", () =>
  expect(money(123456.789)).toContain("1,23,456.79"));
test("units", () => expect(() => run({}, "mpg")).toThrow());
for (const x of [
  { down: 100001 },
  { usage: 0 },
  { distance: -1 },
  { price: Infinity },
  { price: NaN },
  { months: 0 },
  { months: 1.2 },
  { months: 601 },
  { insurance: undefined },
  { rate: 1e14 },
])
  test("reject " + Object.keys(x)[0] + Object.values(x)[0], () =>
    expect(() => run(x)).toThrow(),
  );
