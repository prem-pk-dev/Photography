# Golden Films visual system

- Foundation: `studio-tokens.css` defines the gold, ivory, wine, dark surfaces and semantic values used by both public pages and Admin.
- Controls and layout: `studio-theme.css` owns button colors and common control rules; `studio-layout.css` owns page composition and responsive sizing; `studio-interaction.css` owns focus, input feedback, selection and progressive effects. Keep legacy styles scoped and avoid reintroducing per-page primary button colors.
- Design standard: keep accessible native controls, clear keyboard focus, consistent gold primary actions, and equivalent hierarchy on small screens. Hover enhancements are optional; reduced motion and forced colors must remain usable.
- Performance: effects transition opacity/transform rather than geometry. No third-party visual dependencies. The independently built Design Lab has no product JavaScript, service calls or business data. CSS/JS gzip budgets are enforced during the production build.
- Verification: `npm run build && npm test`. Open `/design-lab/` and switch surface, width and effects; type a sample caption and reset. Compare portfolio cards at narrow/wide widths and verify disabled/reduced-motion modes are functional.
