# Decisions

The request answered most of the intake. What was decided where it did not:

- Kind and mode: a single page tool, mode "operate". One action: pick a shape, then copy or download it.
- Style: MODERN SWISS on coal. Tokens from BrandIt dark (`#0e0e10`, `#17171a`, `#1d1d21`), lime `#b8ee43` as the only accent.
- Type: Host Grotesk throughout, 600 for display, 400/500 for the interface (owner's choice, 2026-12-09). OFL, self-hosted woff2.
- Shapes: 1300 original shapes made by `tools/generate.js` from a fixed seed, centred and scaled by `tools/bake.py`. Nothing copied or traced from other libraries; the reference pages were used for mood only.
- Licence: shapes CC0, code MIT.
- Effects: level 1. Lenis smooth wheel scroll (mouse only), hero lines rise on load, tiles rise in reading order, skeleton tiles while a batch loads, the colour menu grows smoothly between Solid and Gradient, the sheet slides in. All off with reduced motion.
- Sound: none. Tracking: none, so no cookie banner.
- Grid: 13 per row from 1400 px, then 11, 9, 7, 4 and 3 on the smallest phones.
- Settings are remembered per browser in localStorage, validated on read.
- Contrast: `proui/contrast.json`, all pairs pass WCAG 2.2 AA.
- Security: strict CSP with Trusted Types, no third-party requests, validated localStorage, security.txt. See SECURITY.md.
