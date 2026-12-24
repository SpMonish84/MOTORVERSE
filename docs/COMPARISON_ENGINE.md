# Comparison studio

Open [/compare](http://127.0.0.1:3105/compare). Search by model or manufacturer. The picker requests 24 results at a time. Add two to four machines, move a column left or replace it. Choose Pair 1 + 2, Pair 2 + 3 or Pair 3 + 4 to focus on adjacent vehicles. All columns restores the full selection. Changing the visible lineup resets the matrix filters and local estimates. On smaller screens scroll horizontally to see the other columns. The specification label stays pinned. Use the reference selector to change the baseline, search row labels and collapse groups.

## Contracts and persistence

The quick pair view remains available. Support for four IDs uses the same mv-selected preference. A shared ?ids=UUID,UUID URL overrides the current display without writing to storage on arrival. Editing stores the new list and adds browser history. Invalid or duplicate URLs show a warning. The API checks publication, membership and cardinality independently. POST /api/v1/compare/studio reads one bounded join and restores input order. The existing /compare API remains compatible.

## Interpretation

The studio uses the first sheet per record and keeps other source contexts on the canonical detail page. A dash is unknown. View the source for market, testing cycle and trim. A linked edition is contextual and does not inherit a different year's specification. Historical launch prices and simulated USD are separate from local INR estimates. No exchange rates are applied.

Canonical magnitudes use kW, Nm, kg, mm and cm³. One PS contributes 0.73549875 kW when kW is absent. The US display converts kW to mechanical hp with factor 1.34102209, Nm to lb-ft with 0.73756215 and kg to lb with 2.20462262. Derived metric ratios retain their label units. Power or torque per tonne is output times 1,000 divided by positive mass. Specific power uses the same formula with displacement in cm³. Dry, wet without fuel, DIN and kerb values remain distinct.

Bars show a row's magnitude relative to the largest available positive number. Percentages use 100 times (value / reference − 1) with a positive denominator. Missing values have no ranking. Range and charging rows have no comparative bar. Different markets and protocols still require judgement. The priority panel uses one disclosed proxy per supported goal, demands compatible data and declines ties. For example track performance uses kerb kW/t. Budget, luxury and technology have no sufficiently comparable numeric measure yet. Check road status and fit independently. These are exploratory observations.

## Costs and output

Expand each eligible annual estimate and supply personal assumptions. The comparison uses annual energy, insurance, maintenance and other running costs. Financing and resale remain in the individual calculators. Changing an input invalidates its result. Changing the lineup clears the calculators. Values stay in memory.

The link includes only vehicle IDs. CSV downloads use canonical units, quote all cells, double embedded quotes, and prefix formula-like strings. The file excludes private costs and media. Browser Print can save PDF of visible rows and may include the annual estimate. Review it before sharing. Photographs and individual calculator forms are hidden in print.
