# Motion specification
Use CSS and IntersectionObserver first. Default visible without JS. Standard ease cubic-bezier(.2,.7,.2,1). Never lock scroll or delay LCP.
- Hero text opacity and 12px rise 380ms once. Below-fold image mask 480ms, section reveal 300ms at 15% intersection. Desktop engineering image parallax max 20px.
- Split expands 50 to 56% over 260ms on fine hover or focus. Rail images scale 1.025 over 200ms. Touch uses direct links.
- Spec counters 600ms once, comparison bars scale from origin 280ms. Accessible values always final. No bar for incompatible or missing metrics.
- Builder drag orbit, bounded zoom, 350ms reset camera, 160ms material transition. Stop on input. No automatic spin. Render on demand.
- Reduced motion removes transforms, masks, parallax, interpolation and smooth scroll. Disable costly effects on slow frames, disconnect observers on unmount. Add GSAP or Motion only for proven unmet sequencing needs.

_MOTORVERSE / Foundation_
