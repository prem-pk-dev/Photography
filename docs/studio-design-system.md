# Golden Films visual system

- Foundation: `studio-tokens.css` defines the gold, ivory, wine, dark surfaces and semantic values used by both public pages and Admin.
- Controls and layout: `studio-theme.css` owns button colors and common control rules; `studio-layout.css` owns page composition and responsive sizing; `studio-interaction.css` owns focus, input feedback, selection and progressive effects. Keep legacy styles scoped and avoid reintroducing per-page primary button colors.
- Design standard: keep accessible native controls, clear keyboard focus, consistent gold primary actions, and equivalent hierarchy on small screens. Hover enhancements are optional; reduced motion and forced colors must remain usable.
- Performance: decorative transitions avoid geometry changes. No third-party visual dependencies. The production build enforces a gzip budget for the site stylesheet.
- Verification: `npm run build && npm test`. Check the existing public pages and the Admin workspace at narrow and wide widths. Include keyboard focus and reduced-motion checks on the real controls.
