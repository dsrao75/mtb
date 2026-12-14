# Design and code provenance

- All source code, copy, icons, logo and diagrams in this repository were written originally for MaterialToolbox.
- Reference sites listed in the design guide (Ramp, Linear, Stripe, Jobber, Omni Calculator, Inch Calculator, Homewyse, Buildermuse, Blocklayer, Trimble) were treated as usability references only; no layouts, copy, algorithms, illustrations or assets were copied.
- Formulas are the elementary arithmetic stated in the V1.2 package; no proprietary or patented optimization (cutting-stock, roll nesting, mixed-package optimization) is implemented. Patent leads in V1.2 §20 remain to be reviewed by counsel before any advanced feature.
- Fonts: system font stack (Inter only if locally installed); no font files are bundled or fetched.
- Third-party runtime dependencies (record in license inventory/SBOM): astro (MIT), react / react-dom (MIT), zod (MIT), decimal.js (MIT), tailwindcss (MIT), @astrojs/react, @astrojs/sitemap (MIT). Generate the SBOM with `npm sbom --sbom-format cyclonedx`.
- Wireframe/mood-board images in `../Wireframes` are third-party inspiration and are not used as assets.
