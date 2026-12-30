# MOTORVERSE workbook review

Use a UTF-8 JSON array exported from MOTORVERSE_Vehicle_Specifications.xlsx. The command does not open Excel files or execute formulas. Keep both workbook and export in the ignored project .cache directory. Run from backend with the existing virtual environment and seeded PostgreSQL.

```powershell
.\.venv\Scripts\python.exe -m app.spec_import
.\.venv\Scripts\python.exe -m app.spec_import ..\.cache\MOTORVERSE_Vehicle_Specifications.json
```

The first command writes .cache/spec-identities.json. Match each workbook row by vehicle_id and exact catalogue_variant, then select the exact reference variant, slug, model_year, market and category. Preserve nulls. Copy those seven keys into every source group. Some vehicles have multiple references. Never use a release date to fill a missing model year. Quarantine unmatched variants for manual review. The current template has 108 references for 105 IDs.

Add title, source (HTTPS), accessed (YYYY-MM-DD), optional published date and fields to each group. This example uses the existing Utopia reference. Copy the identity from the local template before validating.

```json
{
  "fields": {
    "dry_kg": {
      "original": 1280,
      "unit": "kg",
      "definition": "Dry mass",
      "status": "verified"
    }
  }
}
```

- Omit blank cells. Preserve inequalities in qualifier. Use verified, supported_estimate, conflicting, unpublished or not_applicable. The last two carry only definition and status. Conflicts require separate sources with conflicting status on each report. Duplicate keys, unknown fields and mismatched units fail validation.
- Use canonical field names from app/spec_import.py and ResearchFields. Use numeric JSON values and original unit labels. Examples include power_kw in kW, PS, bhp or hp (mechanical), displacement_cc in cc, cm³ or L, torque_nm in Nm or lb-ft and length_mm in mm, cm or in. Use count for gears and cylinders, ratio for compression_ratio and year for season. Text fields omit unit.
- Keep dry_kg, wet_kg, kerb_kg, wet_no_fuel_kg and regulation_minimum_kg separate. Preserve power_standard, output_basis and measurement conditions. Use separate msrp, ex_showroom and launch_price fields with uppercase three-letter currency codes. Monetary values are in major currency units. Competition and demo records cannot receive retail prices.
- The second command validates the entire file before writing .cache/spec-review.json. Check exit status before using it. An earlier successful file can remain after a failed run. The review contains original facts and computed decimal strings with normalized_unit. No table, vehicle, image, live sheet or comparison is updated. A reviewer must check source authority, market, units, conflicting evidence and compatibility before any future publication. A valid export alone cannot establish accuracy.
