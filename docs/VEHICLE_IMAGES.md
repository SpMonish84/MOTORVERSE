# Vehicle images and pending rights

A clean checkout uses the existing credited references, editorial fallbacks and labelled placeholders. The catalogue IDs and database stay unchanged.

## Local preview

1. Start the seeded API at `http://127.0.0.1:8000`. Keep the local frontend bound to loopback.
2. Place originals under `vehicle-images/cars`, `vehicle-images/motorcycles` or `vehicle-images/yamaha`. Subdirectories are supported. Use the exact slug as the filename and append `-02`, `-03` for further views. Supported extensions include WebP, JPEG, JPG, PNG and AVIF. The script checks decoded content.
3. From `frontend`, run `npm run images` and restart development or rebuild. Sharp makes oriented, fitted masters up to 1600 pixels without enlargement. Next Image serves responsive sizes. Inspect `.cache/review/phase-11c/index.html` and the adjacent `inventory.json`. Missing includes invalid-only records in the viewer.
4. Review individual models before use. A filename match alone cannot verify model year, trim or photographer. The optional car notes and `frontend/scripts/review-holds.json` flag doubtful sources. Hash-based holds apply only to those files. Recheck car notes when replacing a file. Rerun after changes.

## Pending-rights register ? 29 December 2026

The private import covers 105 distinct WebP replacements. All 20 cars, 20 regular motorcycles and 65 Yamaha archive records have a local reference. The masters are 1600 ? 900 and total 9,445,932 bytes from 17,303,622 source bytes. All 105 source digests changed since the first inventory. No invalid files, format mismatches, duplicate mappings or missing slugs were detected.

The previous 16 review flags describe specific source bytes. The importer checks the digest before applying an old review. For a new local review in car-photos.json include the matching SHA-256 digest in the digest field. Exact filename matches remain provisional, including trim, region and year. Supplied media has no recorded redistribution clearance.

The private inventory retains file names, digests, rights status and dimensions. Keep original attribution records with the sources. Keep preview servers on loopback and use a clean checkout for public builds. MOTORVERSE_PUBLIC_BUILD=1 disables references. Files in public remain directly accessible when present.

Before publishing any approved image, record creator, source URL, permission evidence, attribution and scope against its digest. Verify identity and add only the approved asset through the credited public media collection. Keep the private directories ignored.
