# Golden Films visual system

- Foundation: `studio-tokens.css` defines the gold, ivory, wine, dark surfaces and semantic values used by both public pages and Admin.
- Controls and layout: `studio-theme.css` owns button colors and common control rules; `studio-layout.css` owns page composition and responsive sizing; `studio-interaction.css` owns focus, input feedback, selection and progressive effects. Keep legacy styles scoped and avoid reintroducing per-page primary button colors.
- Design standard: keep accessible native controls, clear keyboard focus, consistent gold primary actions, and equivalent hierarchy on small screens. Hover enhancements are optional; reduced motion and forced colors must remain usable.
- Performance: decorative transitions avoid geometry changes. No third-party visual dependencies. The production build enforces a gzip budget for the site stylesheet.
- Verification: `npm run build && npm test`. Check the existing public pages and the Admin workspace at narrow and wide widths. Include keyboard focus and reduced-motion checks on the real controls.

## Editorial upgrade

The production pages, not a separate demo, render these improvements.

- Homepage: an optical viewfinder frame and contrast shading, content-width typography on narrow screens, and preserved aligned section and image widths.
- Portfolio, Services, About, Showreel, Contact and Booking: a shared masthead with an aperture motif, consistent figure framing, adaptive cards and form surfaces, and clear availability states.
- Admin: matching studio surfaces, a stronger current-tab signal, full-width sign-in controls, correct private browser titles, compact mobile records and a container-sized media picker.
- Engineering: cascade-layered foundations, custom properties, container queries, logical sizing, optional subgrid, masked procedural gradients and opt-in scroll animation. Experimental CSS is not required for navigation, layout, or completing an action. No animation changes geometry.
- Accessibility: preserve native controls and visible keyboard focus, honor reduced motion and forced colors, keep active states discernible without animation. This release targets better accessibility; it is not a full WCAG conformance certification.
- Performance: no new font, image, effect library, or runtime network request. The build enforces a 22 KiB gzip CSS limit. No backend, API, routing or persistence code was changed.
