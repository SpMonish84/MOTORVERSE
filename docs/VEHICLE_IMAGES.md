# Vehicle images and pending rights

A clean checkout uses the existing credited references, editorial fallbacks and labelled placeholders. The catalogue IDs and database stay unchanged.

## Local preview

1. Start the seeded API at `http://127.0.0.1:8000`. Keep the local frontend bound to loopback.
2. Place originals under `vehicle-images/cars`, `vehicle-images/motorcycles` or `vehicle-images/yamaha`. Subdirectories are supported. Use the exact slug as the filename and append `-02`, `-03` for further views. Supported extensions include WebP, JPEG, JPG, PNG and AVIF. The script checks decoded content.
3. From `frontend`, run `npm run images` and restart development or rebuild. Sharp makes oriented, fitted masters up to 1600 pixels without enlargement. Next Image serves responsive sizes. Inspect `.cache/review/phase-11c/index.html` and the adjacent `inventory.json`. Missing includes invalid-only records in the viewer.
4. Review individual models before use. A filename match alone cannot verify model year, trim or photographer. The optional car notes and `frontend/scripts/review-holds.json` flag doubtful sources. Hash-based holds apply only to those files. Recheck car notes when replacing a file. Rerun after changes.

## Pending-rights register · 24 December 2026

All 105 supplied files are pending. The local inventory lists each filename, digest, review reason, format, sizes and rights status. No supplied file has clearance for redistribution. Keep raw files, local previews, build caches and review output private. Use a clean checkout for public builds. Setting `MOTORVERSE_PUBLIC_BUILD=1` disables preview references but files in the public directory remain directly accessible, including old derivatives.

| Group | Local previews | Held for review | Invalid |
| --- | ---: | ---: | ---: |
| Cars | 12 | 8 | 0 |
| Regular motorcycles | 19 | 0 | 1 |
| Yamaha archive | 57 | 8 | 0 |

- Check M5 and GT-R Nismo racing variants, 911 Turbo S trim, modified Taycan and AMG GT, open-top 750S, watermarked 296 GTB and Utopia identity.
- Check Yamaha M1 2026 livery, R125 2008 and Japan 2023, R15 V1, R15S 2015 and R6S 2009 identity. R1 1998 and R1 SP 2006 are very small.
- Replace the BMW S 1000 RR HTML response with a valid photograph. The optional 13 editions are outside this inventory.

Before publishing any approved image, record creator, source URL, permission evidence, attribution and scope against its digest. Verify identity and add only the approved asset through the credited public media collection. Keep the private directories ignored.
