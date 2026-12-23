# Release boundary

One week targets a local demonstrator with a conditional public release. The current development catalogue uses 40 demonstration entries with field-level evidence still pending for most machines. It includes cars, motorcycles and four racing disciplines. Provide galleries, technical data, category and brand filters, search, sorting, pagination and four-way comparison. Two road models get complete builders and bookings. Include all ten home sections, four series summaries, account sessions, saved builds, garage removal, history and cancellation. Admin scope covers audited create/edit/archive for vehicles, categories and dealers, user disable/role changes, booking list/cancel and counts. No payments, live timings, uploads or actual dealer contact. Expand luxury, electric, performance and motorcycle subcategories after validating data. Missing either licensed model blocks full P0 signoff even if image mode works.

## Sitemap
```mermaid
flowchart LR
 H["/"] --> C["/cars"] & B["/motorcycles"] & S["/search"] & M["/motorsport"]
 C & B & S --> V["/vehicles/[slug]"]
 V --> X["/compare"] & F["/configure/[slug]"] & T["/book/[slug]"]
 H --> L["/login"] & R["/register"] & G["/garage"] & P["/profile"] & A["/admin"]
 H --> P1["P1"] & P2["P2"]
 P1 --> I["/brands • /ownership • /about • /privacy • /terms"]
 M --> J["P1 /motorsport/formula-1 • /motorsport/motogp"]
 P2 --> K["/engineering • /assistant • /virtual-showroom"]
 P2 --> N["/motorsport/circuits • /motorsport/telemetry"]
```
Browse and preview publicly. Guard garage, profile and booking with login, admin with role checks. Hide unavailable navigation. Use local return paths after login.

## Journey
```mermaid
flowchart LR
 Discover --> Filter --> Detail --> Compare --> Detail
 Detail --> Build --> Login --> Save --> Garage --> Restore --> Build
 Detail --> Road{Road legal?}
 Road -->|yes| Login
 Login --> Slot --> Confirm --> Garage --> Cancel
 Road -->|no| Motorsport
```

_MOTORVERSE / Foundation_
