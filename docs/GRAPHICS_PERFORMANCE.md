# Studio rendering measurements

Local production build on Windows, 24 December 2026. Chrome reported ANGLE with Intel UHD Graphics 0x00009A60 through D3D11. The renderer string identifies the integrated adapter. Chrome was launched with software fallback permitted. No NVIDIA or physical handset profile was measured.

## Transfer and rendering

| Profile | Total observed bytes | Priced controls ms | First render ms | Scene triangles | Draw calls | Geometry / textures | Orbit FPS | Median / p95 callback ms |
|---|---:|---:|---:|---:|---:|---|---:|---:|
| Static R-Sport | 380311 | 382 | — | — | — | — | — | — |
| GT desktop | 641619 | 518 | 1988 | 78860 | 21 | 20 / 3 | 60.02 | 16.7 / 16.8 |
| R-Sport desktop | 641767 | 548 | 1055 | 64420 | 23 | 22 / 3 | 60.03 | 16.7 / 16.9 |
| R-Sport narrow | 623110 | 535 | 1008 | 23300 | 23 | 22 / 3 | 59.98 | 16.7 / 16.9 |

Each case used a clean Chrome context. Desktop was 1440 × 960. Narrow was a 390 × 844 viewport on the same adapter. Resource Timing transferSize was summed over the navigation and early resource entries, including API replies. The static profile estimates the shell cost. Additional JavaScript chunks observed for rendering were 2,480 and 258,977 bytes. No external vehicle model, HDRI or texture requests were necessary. The two additional rendering chunks were absent from the subsequent homepage request.

Times start at navigation. A priced control is the first observed simulated dollar total. First render is the first DOM diagnostic emitted after a completed renderer call. It does not measure display hardware presentation. Orbit rate uses changes in renderer frame counters and matching diagnostics timestamps over approximately four seconds. Frame intervals use requestAnimationFrame and may differ from GPU execution time. These single-run results cannot establish mobile device FPS.

## Geometry optimisation

| Vehicle | Full / low source pieces | Merged groups | Full / low default vehicle triangles | Reduction |
|---|---:|---:|---:|---:|
| R-Sport | 300 / 268 | 20 | 62592 / 22816 | 63.5% |
| GT | 339 / 275 | 16 | 75300 / 26964 | 64.2% |

The geometry validation test counts visible vehicle triangles before the floor and room are added. Material batching keeps the two wheel patterns and optional equipment separately addressable. Buffers are generated on-device. Original and compressed GLB byte sizes do not apply. No model binary was downloaded or repackaged. The full and reduced profiles both use small procedural maps and image-based room lighting.

## Quality and lifetime

Auto uses the reduced model on narrow initial windows. Sustained slow orbit frames can reduce DPR once per mount. Low limits DPR to 1, uses a smaller environment and disables anti-aliasing. Medium and High retain the full profile and cap DPR at 1.35 and 2. Static uses the SVG path. Changing tiers remounts the renderer. An invisible tab stops scheduling orbit redraws. The idle counter stayed at 55 over 800 ms on all three rendered profiles after settling.

Six route switches alternated R-Sport and GT. Each had one mounted canvas. Geometry counts returned to 22 and 20 respectively. Post-GC JavaScript heap ranged from 10,836,940 to 11,490,836 bytes. This small upward drift warrants a longer soak. No GPU memory measurement or leak-free guarantee follows from those counters.

The standard browser suite covers a no-WebGL path. A separate Chrome context checks actual mesh visibility, material colour, camera orbit, PNG capture and context loss plus retry. Review files stay under .cache/review/prompt-08 and are excluded from Git.

## Existing-route mobile checks

Single production Lighthouse runs returned 99 performance on Yamaha (1,963 ms LCP, .001 CLS), 99 on a shared comparison (949 ms, .000), and 96 on the BMW S 1000 RR detail page (2,509 ms, .001). All three scored 100 for accessibility, best practices and SEO. The BMW LCP was 9 ms over the 2.5 second target. Repeat on a quiet machine to assess variation.
