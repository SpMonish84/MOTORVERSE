# Studio configuration rules

The two concepts use deterministic UUIDs in their own namespace. They are independent of real inventory, garage vehicle IDs, dealer offers, bookings and manufacturer prices. The server owns the two active model definitions in backend/app/services/concepts.py. Removing a definition revokes that concept. Other IDs still require a published, unarchived configurable catalogue record.

| Concept | Simulated base USD | Dependency |
|---|---:|---|
| R-Sport | 12,500 | Short black exhaust requires Turbine wheels |
| GT | 72,000 | Track wing requires Turbine wheels |

These packages demonstrate compatibility. They make no mechanical or road approval claim. Every component has a default. A group accepts one option at a time. The API rejects duplicate UUIDs, unknown choices, options from other vehicles, forbidden pairs, extra fields and stale revisions. The UI disables conflicts and explains the prerequisite. Change the dependent option back first or use Reset all.

GET /api/v1/configurations/concepts/gt or /r-sport returns the revision, option IDs and amounts. POST /api/v1/configurations/preview takes vehicle_id, revision and option_ids. Send an empty list to restore defaults. The existing quote service fills defaults and sums signed integer cent values from approved entries. The current definitions use only nonnegative adjustments. No tax, fee or registration estimate is applied. The response identifies simulated USD, the base, lines, total and package rules. The client never supplies prices. Unavailable pricing is labelled and visual editing continues.

One example is GT with Turbine wheels and the Track wing. The base of 7,200,000 cents plus 22,500 and 34,000 yields 7,256,500 cents. See backend/tests/test_concepts.py for executable examples.
