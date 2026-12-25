FONT_IMPORT_CSS = (
    "@import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800"
    "&family=Merriweather:wght@700;900"
    "&family=Montserrat:wght@600;700;800;900"
    "&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');"
)

BASE_CSS = """
* { box-sizing: border-box; }
html { color-scheme: light; -webkit-font-smoothing: antialiased; }
body {
  --font-body: 'Be Vietnam Pro', 'Segoe UI', system-ui, -apple-system, sans-serif;
  --font-heading: 'Plus Jakarta Sans', 'Be Vietnam Pro', 'Segoe UI', system-ui, sans-serif;
  margin: 0;
  font-family: var(--font-body);
  color: var(--palette-text);
  background: var(--palette-background);
}

/* Preview shell & toolbar (screen only) */
.preview-shell {
  min-height: 100vh;
  padding: 24px 20px 40px;
  background: var(--palette-background);
  color: var(--palette-text);
}
.preview-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  max-width: 1180px;
  margin: 0 auto 20px;
}
.preview-toolbar a,
.preview-toolbar button {
  border: 1px solid var(--palette-primary);
  border-radius: 6px;
  padding: 9px 14px;
  color: var(--palette-on_primary);
  background: var(--palette-primary);
  font: 700 13px/1 var(--font-body);
  text-decoration: none;
  cursor: pointer;
}
.preview-toolbar .hint {
  color: var(--palette-muted_text);
  font-size: 12px;
}

/* Brand anchor */
.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font: 700 11px/1.15 var(--font-heading);
  letter-spacing: .06em;
  text-transform: uppercase;
}
.brand-mark {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  border: 2px solid var(--slot-accent, var(--palette-accent));
  border-radius: var(--surface-radius, 6px);
  color: var(--slot-accent, var(--palette-accent));
  font-weight: 800;
  font-size: 14px;
}
.brand-name { color: var(--slot-text, var(--palette-text)); }
.brand-logo-wrap { display: inline-flex; align-items: center; overflow: visible; padding-right: 4px; }
.brand-logo {
  display: block;
  height: 36px !important;
  width: auto !important;
  max-width: 185px !important;
  object-fit: contain !important;
  border-radius: 0 !important;
  clip-path: none !important;
}

/* Typography tokens */
.type-scale-compact {
  --type-scale-factor: 0.9;
  --type-display: clamp(24px, 3.2vw, 34px);
  --type-heading: clamp(18px, 2.3vw, 24px);
  --type-quiet: clamp(15px, 1.9vw, 20px);
  --type-body: 13.5px;
  --type-caption: 12px;
}
.type-scale-standard {
  --type-scale-factor: 1;
  --type-display: clamp(28px, 4vw, 42px);
  --type-heading: clamp(20px, 2.8vw, 30px);
  --type-quiet: clamp(16px, 2.1vw, 22px);
  --type-body: 14.5px;
  --type-caption: 12.5px;
}
.type-scale-expressive {
  --type-scale-factor: 1.12;
  --type-display: clamp(32px, 4.8vw, 50px);
  --type-heading: clamp(22px, 3.2vw, 34px);
  --type-quiet: clamp(17px, 2.3vw, 24px);
  --type-body: 15px;
  --type-caption: 13px;
}
.heading-weight-semibold { --heading-weight: 600; }
.heading-weight-bold { --heading-weight: 700; }
.heading-weight-black { --heading-weight: 800; }
.letter-style-normal { --heading-tracking: -.01em; }
.letter-style-tight { --heading-tracking: -.03em; }
.letter-style-wide { --heading-tracking: .02em; }

.font-heading-neutral { --font-heading: 'Be Vietnam Pro', 'Segoe UI', system-ui, sans-serif; }
.font-heading-humanist { --font-heading: 'Plus Jakarta Sans', 'Be Vietnam Pro', 'Segoe UI', sans-serif; }
.font-heading-editorial { --font-heading: 'Merriweather', Georgia, 'Times New Roman', serif; }
.font-heading-geometric { --font-heading: 'Montserrat', 'Be Vietnam Pro', 'Segoe UI', sans-serif; }
.font-body-neutral { --font-body: 'Be Vietnam Pro', 'Segoe UI', system-ui, sans-serif; }
.font-body-humanist { --font-body: 'Plus Jakarta Sans', 'Be Vietnam Pro', 'Segoe UI', sans-serif; }
.font-body-editorial { --font-body: 'Be Vietnam Pro', Georgia, serif; }
.font-body-geometric { --font-body: 'Plus Jakarta Sans', 'Be Vietnam Pro', sans-serif; }

/* Shape & spacing tokens */
.shape-angular { --surface-radius: 0px; }
.shape-soft { --surface-radius: 10px; }
.shape-organic { --surface-radius: 16px 4px 16px 4px; }
.shape-editorial { --surface-radius: 3px; }
.shape-minimal { --surface-radius: 0px; }

.spacing-compact { --section-gap: 0px; --slot-gap: 10px; }
.spacing-balanced { --section-gap: 0px; --slot-gap: 14px; }
.spacing-generous { --section-gap: 0px; --slot-gap: 18px; }

/* Core slot primitive */
.design-slot {
  position: relative;
  min-width: 0;
  overflow: hidden;
  padding: var(--slot-pad-y, 24px) var(--slot-pad-x, 24px);
  color: var(--slot-text);
  background: var(--slot-bg);
}
.design-slot > .slot-flow {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: var(--slot-gap, 14px);
  min-width: 0;
}
.design-slot.density-compact { --slot-pad-y: 16px; --slot-pad-x: 18px; --slot-gap: 9px; }
.design-slot.density-balanced { --slot-pad-y: 22px; --slot-pad-x: 22px; --slot-gap: 13px; }
.design-slot.density-airy { --slot-pad-y: 28px; --slot-pad-x: 26px; --slot-gap: 17px; }

.design-slot.align-center > .slot-flow { align-items: center; text-align: center; }
.design-slot.align-center .design-block-brand { align-self: flex-start; text-align: left; }
.design-slot.align-center .design-block-heading {
  width: 100%;
  text-align: center;
  text-wrap: balance;
}
.design-slot.align-center .design-block-body {
  width: 100%;
  max-width: 92%;
  margin-left: auto;
  margin-right: auto;
  text-align: center;
}
.design-slot.align-right > .slot-flow { align-items: flex-end; text-align: right; }
.design-slot.valign-center > .slot-flow { justify-content: center; }
.design-slot.valign-bottom > .slot-flow { justify-content: flex-end; }
/* Avoid awkward space-between voids; anchor only trailing CTA/closing cleanly */
.design-slot.valign-distributed > .slot-flow { justify-content: flex-start; }
.design-slot.valign-distributed .design-block-cta,
.design-slot.valign-distributed .design-block-closing { margin-top: auto; }

.design-slot.width-narrow > .slot-flow { max-width: 80%; }
.design-slot.width-standard > .slot-flow { max-width: 100%; }
.design-slot.width-wide > .slot-flow,
.design-slot.width-full > .slot-flow { max-width: 100%; }

/* Surface treatments (cohesive, never floating disconnected cards) */
.design-slot.surface-open { border: 0; box-shadow: none; }
.design-slot.surface-rule { border-top: 3px solid var(--slot-accent); }
.design-slot.surface-tint {
  background: color-mix(in srgb, var(--slot-bg) 92%, var(--slot-accent));
}
.design-slot.surface-frame {
  border-top: 3px solid var(--slot-accent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--slot-text) 12%, transparent);
}
.design-slot.surface-panel {
  background: color-mix(in srgb, var(--slot-bg) 96%, var(--slot-text));
}

/* Dynamic panel background styles (multi-layer SVG vector backdrops) */
.slot-backdrop-svg {
  position: absolute;
  inset: 0;
  z-index: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.brochure-spread > .spread-master-svg {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.design-slot.bg-framed_band {
  background: color-mix(in srgb, var(--slot-bg) 94%, var(--slot-accent));
  box-shadow: inset 0 0 0 2px color-mix(in srgb, var(--slot-accent) 45%, transparent);
}
.design-slot.bg-bento_modular .design-block-body,
.design-slot.bg-bento_modular .key-points.info-tiles li {
  padding: 12px 14px;
  border-radius: 14px;
  background: color-mix(in srgb, var(--slot-text) 5%, var(--slot-bg));
  border: 1px solid color-mix(in srgb, var(--slot-text) 10%, transparent);
}
.design-slot.bg-neo_pop .design-block-cta,
.design-slot.bg-neo_pop .key-points.info-tiles li {
  border: 2px solid var(--slot-text);
  box-shadow: 4px 4px 0 var(--slot-text);
}
.design-slot.bg-neo_pop .design-block-eyebrow {
  padding: 4px 10px;
  border: 1.5px solid var(--slot-text);
  background: var(--slot-accent);
  color: var(--palette-on_accent);
  box-shadow: 3px 3px 0 var(--slot-text);
}
.design-slot.bg-neo_pop .design-block-eyebrow::before { display: none; }

/* Flexible bottom & center image placements */
.design-slot.image-placement-bottom .design-block-image {
  margin-top: 12px;
}
.design-slot.composition-hero.image-placement-bottom .design-block-image,
.design-slot.composition-poster.image-placement-bottom .design-block-image,
.design-slot.composition-split.image-placement-bottom .design-block-image {
  margin: 12px 0 0;
  width: 100%;
  max-width: 100%;
  border-radius: 12px;
  border: 1.5px solid color-mix(in srgb, var(--palette-primary) 22%, transparent);
  box-shadow: 0 10px 24px rgba(15, 23, 42, .12);
  overflow: hidden;
}
.design-slot.composition-hero.image-placement-bottom .design-block-image .photo-frame,
.design-slot.composition-poster.image-placement-bottom .design-block-image .photo-frame,
.design-slot.composition-split.image-placement-bottom .design-block-image .photo-frame,
.design-slot.composition-hero.image-placement-bottom .design-block-image img,
.design-slot.composition-poster.image-placement-bottom .design-block-image img,
.design-slot.composition-split.image-placement-bottom .design-block-image img {
  border-radius: 10px;
}

/* Composition primitives */
.design-slot.composition-editorial {
  border-left: 3px solid var(--slot-accent);
}
.design-slot.composition-cards {
  border-top: 4px solid var(--slot-accent);
}
.design-slot.composition-timeline,
.design-slot.composition-sequence {
  border-left: 3px solid var(--slot-accent);
}
.design-slot.composition-poster .design-block-heading,
.design-slot.composition-manifesto .design-block-heading {
  font-size: var(--type-display);
  line-height: 1.06;
}
.design-slot.composition-manifesto .design-block-heading {
  max-width: 18ch;
}
.design-slot.composition-grid > .slot-flow,
.design-slot.composition-mosaic > .slot-flow {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
}
.design-slot.composition-grid .design-block-brand,
.design-slot.composition-grid .design-block-eyebrow,
.design-slot.composition-grid .design-block-heading,
.design-slot.composition-grid .design-block-body,
.design-slot.composition-grid .design-block-cta,
.design-slot.composition-mosaic .design-block-brand,
.design-slot.composition-mosaic .design-block-eyebrow,
.design-slot.composition-mosaic .design-block-heading,
.design-slot.composition-mosaic .design-block-body {
  grid-column: 1 / -1;
}
.design-slot.composition-split.image-placement-side > .slot-flow {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  gap: 18px;
}
.design-slot.composition-split.image-placement-side .design-block-image {
  grid-row: 1 / span 8;
  height: 100%;
  min-height: 140px;
}

/* Full-bleed top image band for hero / poster / split */
.design-slot.composition-hero.image-placement-top > .slot-flow,
.design-slot.composition-poster.image-placement-top > .slot-flow,
.design-slot.composition-split.image-placement-top > .slot-flow {
  max-width: 100%;
}
.design-slot.composition-hero.image-placement-top .design-block-image,
.design-slot.composition-poster.image-placement-top .design-block-image,
.design-slot.composition-split.image-placement-top .design-block-image {
  margin-left: calc(-1 * var(--slot-pad-x, 22px));
  margin-right: calc(-1 * var(--slot-pad-x, 22px));
  width: calc(100% + 2 * var(--slot-pad-x, 22px));
  max-width: none;
  border-radius: 0;
}
.design-slot.composition-hero.image-placement-top .design-block-image:first-child,
.design-slot.composition-poster.image-placement-top .design-block-image:first-child,
.design-slot.composition-split.image-placement-top .design-block-image:first-child {
  margin-top: calc(-1 * var(--slot-pad-y, 22px));
}
.design-slot.composition-hero.image-placement-top .photo-frame,
.design-slot.composition-poster.image-placement-top .photo-frame,
.design-slot.composition-split.image-placement-top .photo-frame,
.design-slot.composition-hero.image-placement-top img,
.design-slot.composition-poster.image-placement-top img,
.design-slot.composition-split.image-placement-top img {
  border-radius: 0;
}

/* Full-bleed background image with high-contrast scrim overlay */
.image-placement-background {
  isolation: isolate;
}
.image-placement-background > .slot-bg-image {
  position: absolute;
  inset: 0;
  z-index: 0;
  width: 100%;
  height: 100%;
  max-height: none !important;
  aspect-ratio: auto !important;
  margin: 0 !important;
}
.image-placement-background > .slot-bg-image .photo-frame,
.image-placement-background > .slot-bg-image .photo-frame img {
  border-radius: 0 !important;
}
.image-placement-background::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 1;
  background: linear-gradient(
    180deg,
    color-mix(in srgb, var(--slot-bg) 82%, transparent) 0%,
    color-mix(in srgb, var(--slot-bg) 56%, transparent) 42%,
    color-mix(in srgb, var(--slot-bg) 92%, transparent) 84%,
    var(--slot-bg) 100%
  );
  pointer-events: none;
}

/* Subtle architectural decorations (never cut awkwardly across text) */
.decoration-geometric::after {
  content: '';
  position: absolute;
  z-index: 1;
  top: 0;
  right: 0;
  width: 44px;
  height: 44px;
  background: var(--slot-accent);
  clip-path: polygon(0 0, 100% 0, 100% 100%);
  opacity: .85;
  pointer-events: none;
}
.decoration-organic::after {
  content: '';
  position: absolute;
  z-index: 1;
  right: -28px;
  bottom: -28px;
  width: 110px;
  height: 110px;
  border-radius: 50%;
  background: var(--slot-accent);
  opacity: .14;
  pointer-events: none;
}
.decoration-linework::after {
  content: '';
  position: absolute;
  z-index: 1;
  left: var(--slot-pad-x, 22px);
  right: var(--slot-pad-x, 22px);
  bottom: 0;
  height: 3px;
  background: var(--slot-accent);
  opacity: .75;
  pointer-events: none;
}
.decoration-editorial {
  border-top: 2px solid var(--slot-accent);
}
.decoration-none::after { content: none; }

/* Blocks */
.design-block { min-width: 0; max-width: 100%; }
.design-block-brand { margin-bottom: 2px; }
.design-block-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--slot-accent);
  font: 800 10px/1.3 var(--font-heading);
  letter-spacing: .12em;
  text-transform: uppercase;
}
.design-block-eyebrow::before {
  content: '';
  display: inline-block;
  width: 14px;
  height: 2px;
  background: var(--slot-accent);
}
.design-block-heading {
  margin: 0;
  color: var(--slot-text);
  font: var(--heading-weight, 700) var(--type-heading)/1.12 var(--font-heading);
  letter-spacing: var(--heading-tracking, -.015em);
  text-wrap: balance;
}
.emphasis-primary .design-block-heading { font-size: var(--type-display); line-height: 1.08; }
.emphasis-quiet .design-block-heading { font-size: var(--type-quiet); }
.design-block-body {
  color: var(--slot-text);
  font: 400 var(--type-body)/1.58 var(--font-body);
  white-space: pre-line;
  opacity: .94;
}
.design-block-preheader {
  color: color-mix(in srgb, var(--slot-text) 72%, transparent);
  font: 500 var(--type-caption)/1.45 var(--font-body);
}
.design-block-closing {
  color: color-mix(in srgb, var(--slot-text) 82%, transparent);
  font: 500 var(--type-caption)/1.5 var(--font-body);
  white-space: pre-line;
}

/* Image block & framing */
.design-block-image {
  width: 100%;
  min-width: 0;
  overflow: hidden;
  aspect-ratio: var(--image-ratio, 16 / 10);
  background: var(--palette-primary);
}
.design-block-image img,
.photo-frame svg {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: var(--image-fit, cover);
  object-position: var(--image-focus, 50% 25%);
}
.photo-frame {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: linear-gradient(135deg, var(--palette-primary), var(--palette-secondary));
}
.photo-credit {
  position: absolute;
  right: 6px;
  bottom: 5px;
  z-index: 3;
  padding: 2px 5px;
  border-radius: 3px;
  background: rgba(15, 23, 42, .68);
  color: #fff;
  font: 500 8.5px/1.2 var(--font-body);
}
.photo-credit a { color: inherit; text-decoration: none; }

.image-shape-square .photo-frame, .image-shape-square .design-block-image img { border-radius: 0; }
.image-shape-soft .photo-frame, .image-shape-soft .design-block-image img { border-radius: 8px; }
.image-shape-circle .design-block-image {
  width: 72%;
  max-width: 220px;
  aspect-ratio: 1 / 1 !important;
  margin-left: auto;
  margin-right: auto;
  background: transparent;
}
.image-shape-circle .photo-frame, .image-shape-circle .design-block-image img { border-radius: 50%; }
.image-shape-circle_dashed .design-block-image {
  width: 72%;
  max-width: 220px;
  aspect-ratio: 1 / 1 !important;
  margin-left: auto;
  margin-right: auto;
  padding: 5px;
  border-radius: 50%;
  border: 2.5px dashed var(--slot-accent);
  background: transparent;
}
.image-shape-circle_dashed .photo-frame, .image-shape-circle_dashed .design-block-image img { border-radius: 50%; }
.image-shape-arch .photo-frame, .image-shape-arch .design-block-image img { border-radius: 50% 50% 6px 6px; }
.image-shape-pill .photo-frame, .image-shape-pill .design-block-image img { border-radius: 999px; }
.image-shape-hexagon .design-block-image {
  width: 76%;
  max-width: 240px;
  aspect-ratio: 1 / 1 !important;
  margin-left: auto;
  margin-right: auto;
  background: transparent;
}
.image-shape-hexagon .photo-frame,
.image-shape-hexagon .design-block-image img {
  clip-path: polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%);
  border-radius: 0;
}
.image-shape-cut .photo-frame, .image-shape-cut .design-block-image img {
  clip-path: polygon(0 0, 92% 0, 100% 14%, 100% 100%, 0 100%);
}
.image-ratio-auto .design-block-image { aspect-ratio: 16 / 10; }
.image-ratio-wide .design-block-image { aspect-ratio: 16 / 9; }
.image-ratio-landscape .design-block-image { aspect-ratio: 4 / 3; }
.image-ratio-square .design-block-image { aspect-ratio: 1 / 1; }
.image-ratio-portrait .design-block-image { aspect-ratio: 4 / 5; }
.image-ratio-tall .design-block-image { aspect-ratio: 2 / 3; }

/* Structured key points (adapts cleanly to both dark and light slots) */
.key-points {
  margin: 2px 0;
  padding: 0;
  list-style: none;
  color: var(--slot-text);
  font: 500 var(--type-caption)/1.48 var(--font-body);
}
.key-points.info-plain {
  display: grid;
  gap: 11px;
}
.key-points.info-plain li {
  display: grid;
  grid-template-columns: 32px 1fr;
  gap: 11px;
  align-items: start;
  padding: 2px 0;
}
.kp-icon {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: color-mix(in srgb, var(--slot-accent) 16%, var(--slot-bg));
  color: var(--slot-accent);
  box-shadow: 0 3px 10px rgba(15, 23, 42, .08);
  flex: 0 0 32px;
}
.kp-icon svg {
  width: 16px;
  height: 16px;
  stroke: currentColor;
  fill: none;
  stroke-width: 2.1;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.kp-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.kp-title {
  font: 700 var(--type-caption)/1.28 var(--font-heading);
  color: var(--slot-text);
}
.kp-desc {
  font: 400 calc(var(--type-caption) - 0.5px)/1.45 var(--font-body);
  color: color-mix(in srgb, var(--slot-text) 82%, transparent);
}
.key-points.info-bullets {
  display: grid;
  gap: 7px;
  padding-left: 1.2em;
  list-style: disc;
}
.key-points.info-bullets li::marker { color: var(--slot-accent); }
.key-points.info-tiles {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 8px;
}
.key-points.info-tiles li {
  min-width: 0;
  padding: 10px 12px;
  border-radius: var(--surface-radius, 6px);
  background: color-mix(in srgb, var(--slot-text) 6%, transparent);
  border: 1px solid color-mix(in srgb, var(--slot-text) 14%, transparent);
  border-top: 2px solid var(--slot-accent);
  overflow-wrap: anywhere;
  word-break: break-word;
}
.key-points.info-timeline {
  display: grid;
  gap: 10px;
  padding-left: 16px;
  border-left: 2px solid var(--slot-accent);
}
.key-points.info-timeline li {
  position: relative;
  padding: 2px 0;
}
.key-points.info-timeline li::before {
  content: '';
  position: absolute;
  left: -21px;
  top: 6px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--slot-accent);
}
.key-points.info-numbered {
  display: grid;
  gap: 9px;
  counter-reset: design-step;
}
.key-points.info-numbered li {
  counter-increment: design-step;
  display: grid;
  grid-template-columns: 26px 1fr;
  align-items: start;
  gap: 8px;
}
.key-points.info-numbered li::before {
  content: counter(design-step, decimal-leading-zero);
  color: var(--slot-accent);
  font: 800 13px/1.4 var(--font-heading);
}
.key-points.info-inline {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}
.key-points.info-inline li {
  padding: 6px 10px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--slot-text) 7%, transparent);
  border: 1px solid color-mix(in srgb, var(--slot-text) 16%, transparent);
}

/* CTA */
.design-block-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  align-self: flex-start;
  max-width: 100%;
  padding: 11px 20px;
  border-radius: var(--surface-radius, 6px);
  color: var(--palette-on_primary);
  background: var(--palette-primary);
  font: 700 var(--type-caption)/1.2 var(--font-heading);
  letter-spacing: .02em;
  text-decoration: none;
}
.align-center .design-block-cta { align-self: center; }
.align-right .design-block-cta { align-self: flex-end; }
.cta-solid .design-block-cta {
  background: var(--palette-accent);
  color: var(--palette-on_accent);
}
.cta-outline .design-block-cta {
  color: var(--slot-text);
  background: transparent;
  border: 2px solid var(--slot-accent);
}
.cta-text .design-block-cta {
  color: var(--slot-accent);
  background: transparent;
  padding: 6px 0;
  border-radius: 0;
  border-bottom: 2px solid var(--slot-accent);
}
.cta-banner .design-block-cta {
  align-self: stretch;
  color: var(--palette-on_accent);
  background: var(--palette-accent);
  text-align: center;
}

/* =========================================================
   FORMAT 2: BROCHURE (A4 Landscape 297x210mm, 3 panels/side)
   ========================================================= */
.brochure-preview {
  display: grid;
  gap: 20px;
  width: max-content;
  max-width: 100%;
  margin: 0 auto;
}
.brochure-spread {
  position: relative;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  width: 297mm;
  height: 210mm;
  overflow: hidden;
  background: var(--palette-surface);
  box-shadow: 0 12px 36px rgba(15, 23, 42, .12);
}
.brochure-spread:not(:last-child) {
  page-break-after: always;
  break-after: page;
}
.brochure-spread:last-child {
  page-break-after: auto;
  break-after: auto;
}
.brochure-panel {
  position: relative;
  min-width: 0;
  height: 210mm;
  padding: 0;
  overflow: hidden;
  border-right: 1px dashed color-mix(in srgb, var(--palette-border) 75%, transparent);
  color: var(--slot-text);
  background: var(--slot-bg);
}
.brochure-panel:last-child { border-right: 0; }
.brochure-panel .design-slot {
  height: 100%;
  min-height: 100%;
  --slot-pad-y: 12mm;
  --slot-pad-x: 9.5mm;
}
.brochure-panel .design-slot > .slot-flow {
  min-height: 100%;
}
.brochure-panel .design-block-heading {
  font-size: calc(20px * var(--type-scale-factor, 1));
}
.brochure-panel .emphasis-primary .design-block-heading {
  font-size: calc(24px * var(--type-scale-factor, 1));
}
.brochure-panel .design-block-body {
  font-size: calc(11px * var(--type-scale-factor, 1));
  line-height: 1.55;
}
.brochure-panel .key-points {
  font-size: calc(10.5px * var(--type-scale-factor, 1));
}
.brochure-panel .key-points.info-tiles {
  grid-template-columns: minmax(0, 1fr);
}
.brochure-panel .design-block-image {
  min-height: 54mm;
  max-height: 82mm;
}
.brochure-panel .design-slot.composition-hero.image-placement-top .design-block-image,
.brochure-panel .design-slot.composition-poster.image-placement-top .design-block-image,
.brochure-panel .design-slot.composition-split.image-placement-top .design-block-image {
  width: 100%;
  max-width: 100%;
  margin: 0 !important;
  border-radius: 6px;
}
.brochure-panel .design-slot.composition-hero.image-placement-top .photo-frame,
.brochure-panel .design-slot.composition-poster.image-placement-top .photo-frame,
.brochure-panel .design-slot.composition-split.image-placement-top .photo-frame,
.brochure-panel .design-slot.composition-hero.image-placement-top img,
.brochure-panel .design-slot.composition-poster.image-placement-top img,
.brochure-panel .design-slot.composition-split.image-placement-top img {
  border-radius: 6px;
}
.brochure-panel .composition-split.image-placement-side > .slot-flow {
  display: flex;
  flex-direction: column;
}

/* =========================================================
   FORMAT 3: LEAFLET (Unified 2-Panel A4 Landscape Spread)
   ========================================================= */
.leaflet-preview {
  display: block;
  width: max-content;
  max-width: 100%;
  margin: 0 auto;
}
.leaflet-spread {
  position: relative;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  width: 296mm;
  height: 210mm;
  overflow: hidden;
  background: var(--palette-background);
  box-shadow: 0 16px 44px rgba(15, 23, 42, .16);
  border-radius: 4px;
}
.leaflet-spread:not(:last-child) {
  page-break-after: always;
  break-after: page;
}
.leaflet-spread:last-child {
  page-break-after: auto;
  break-after: auto;
}
.leaflet-spread > .spread-master-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 0;
  pointer-events: none;
}
.leaflet-page {
  position: relative;
  z-index: 1;
  width: 148mm;
  height: 210mm;
  padding: 0;
  overflow: hidden;
  color: var(--slot-text);
  background: color-mix(in srgb, var(--slot-bg) 90%, transparent);
  box-shadow: none;
  border-right: 1px dashed color-mix(in srgb, var(--palette-primary) 22%, transparent);
  page-break-after: auto;
}
.leaflet-page:last-child { border-right: 0; }
.leaflet-page[data-slot="front"] { grid-column: 1; grid-row: 1; }
.leaflet-page[data-slot="back"] { grid-column: 2; grid-row: 1; }
.leaflet-spread .leaflet-page .design-slot {
  height: 100%;
  min-height: 100%;
  background: transparent;
  color: var(--slot-text);
  --slot-pad-y: 13mm;
  --slot-pad-x: 12mm;
}
.leaflet-page .design-slot > .slot-flow {
  min-height: 100%;
}
.leaflet-page .design-block-image {
  min-height: 52mm;
  max-height: 68mm;
}
.leaflet-spread .leaflet-page .design-slot.composition-hero.image-placement-top .design-block-image,
.leaflet-spread .leaflet-page .design-slot.composition-poster.image-placement-top .design-block-image,
.leaflet-spread .leaflet-page .design-slot.composition-split.image-placement-top .design-block-image {
  width: 82%;
  max-width: 112mm;
  min-height: 0;
  max-height: 62mm;
  aspect-ratio: 16 / 10;
  margin: 4px auto 6px;
  padding: 5px;
  background: var(--palette-surface);
  border: 1.5px solid color-mix(in srgb, var(--palette-primary) 28%, transparent);
  border-radius: 18px;
  box-shadow: 8px 8px 0 color-mix(in srgb, var(--palette-primary) 88%, transparent), 0 14px 28px rgba(15, 23, 42, .16);
  overflow: visible;
}
.leaflet-spread .leaflet-page .design-slot.composition-hero.image-placement-top .photo-frame,
.leaflet-spread .leaflet-page .design-slot.composition-poster.image-placement-top .photo-frame,
.leaflet-spread .leaflet-page .design-slot.composition-split.image-placement-top .photo-frame,
.leaflet-spread .leaflet-page .design-slot.composition-hero.image-placement-top .design-block-image img,
.leaflet-spread .leaflet-page .design-slot.composition-poster.image-placement-top .design-block-image img,
.leaflet-spread .leaflet-page .design-slot.composition-split.image-placement-top .design-block-image img {
  border-radius: 13px;
  overflow: hidden;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: var(--image-focus, 50% 22%);
}
.leaflet-spread .leaflet-page .design-slot.align-center > .slot-flow {
  justify-content: center;
}
.leaflet-spread .leaflet-page .design-slot.align-center .design-block-brand {
  margin-bottom: auto;
}
.leaflet-spread .leaflet-page .design-slot.align-center .design-block-body:last-child,
.leaflet-spread .leaflet-page .design-slot.align-center .design-block-cta:last-child {
  margin-bottom: auto;
}
.leaflet-page .design-block-heading {
  font-size: calc(24px * var(--type-scale-factor, 1));
}
.leaflet-page .emphasis-primary .design-block-heading {
  font-size: calc(28px * var(--type-scale-factor, 1));
}
.leaflet-page .design-block-body {
  font-size: calc(12.5px * var(--type-scale-factor, 1));
  line-height: 1.58;
}
.leaflet-page .key-points {
  font-size: calc(11.5px * var(--type-scale-factor, 1));
}
.leaflet-page .key-points.info-tiles {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.leaflet-page .key-points.info-tiles li:last-child:nth-child(odd) {
  grid-column: 1 / -1;
}
.kp-tile-label {
  display: block;
  font: 800 9.5px/1.25 var(--font-heading);
  letter-spacing: .04em;
  text-transform: uppercase;
  color: var(--slot-accent);
  margin-bottom: 3px;
}
.kp-tile-value {
  display: block;
  line-height: 1.45;
  color: var(--slot-text);
}
.leaflet-page .density-compact {
  --slot-pad-y: 9mm;
  --slot-pad-x: 10mm;
}
.leaflet-page .density-compact > .slot-flow {
  gap: 8px;
}
.leaflet-page .density-compact .design-block-image {
  min-height: 44mm;
  max-height: 60mm;
}
.leaflet-page .density-compact .design-block-heading {
  font-size: calc(20px * var(--type-scale-factor, 1));
}
.leaflet-page .density-compact .design-block-body {
  font-size: calc(11px * var(--type-scale-factor, 1));
  line-height: 1.42;
}
.leaflet-page .density-compact .key-points {
  font-size: calc(10.5px * var(--type-scale-factor, 1));
  gap: 5px;
}
.structured-facts-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px 8px;
  white-space: normal;
}
.structured-facts-grid .fact-card {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 7px 9px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--palette-surface) 92%, transparent);
  border: 1px solid color-mix(in srgb, var(--palette-primary) 16%, transparent);
  box-shadow: 0 2px 6px rgba(15, 23, 42, .05);
  min-width: 0;
}
.structured-facts-grid .fact-card.fact-wide {
  grid-column: 1 / -1;
}
.structured-facts-grid .fact-icon {
  flex: 0 0 24px;
  width: 24px;
  height: 24px;
  border-radius: 7px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: color-mix(in srgb, var(--slot-accent) 16%, transparent);
  border: 1px solid color-mix(in srgb, var(--slot-accent) 28%, transparent);
  margin-top: 1px;
  color: var(--slot-accent);
}
.structured-facts-grid .fact-icon svg {
  width: 14px;
  height: 14px;
  stroke: currentColor;
  fill: none;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.heading-with-icon {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.heading-icon-badge {
  flex: 0 0 28px;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: color-mix(in srgb, var(--slot-accent) 16%, transparent);
  border: 1px solid color-mix(in srgb, var(--slot-accent) 30%, transparent);
  color: var(--slot-accent);
}
.heading-icon-badge svg {
  width: 16px;
  height: 16px;
  stroke: currentColor;
  fill: none;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.cta-arrow {
  display: inline-flex;
  align-items: center;
  margin-left: 6px;
  vertical-align: middle;
}
.cta-arrow svg {
  width: 14px;
  height: 14px;
  stroke: currentColor;
  fill: none;
  stroke-width: 2.2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.structured-facts-grid .fact-copy {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.structured-facts-grid .fact-label {
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: .02em;
  text-transform: uppercase;
  color: var(--slot-accent);
  line-height: 1.25;
}
.structured-facts-grid .fact-value {
  font-size: 10.5px;
  line-height: 1.38;
  color: var(--slot-text);
  overflow-wrap: anywhere;
}

/* Style-library visual skins */
.preview-shell.style-eco-double-wave .leaflet-spread,
.preview-shell.style-eco-double-wave .leaflet-page .design-slot {
  background: transparent;
}
.preview-shell.style-eco-double-wave .structured-facts-grid .fact-card {
  border: 0;
  border-left: 3px solid var(--palette-primary);
  border-radius: 6px;
  background: color-mix(in srgb, var(--palette-surface) 92%, var(--palette-primary) 8%);
  box-shadow: none;
}
.preview-shell.style-eco-double-wave .key-points li {
  border-radius: 8px;
  border: 0;
  border-bottom: 1px solid color-mix(in srgb, var(--palette-primary) 16%, transparent);
  background: transparent;
}
.preview-shell.style-eco-double-wave .leaflet-page .design-slot.composition-hero.image-placement-top .design-block-image,
.preview-shell.style-eco-double-wave .leaflet-page .design-slot.composition-poster.image-placement-top .design-block-image,
.preview-shell.style-eco-double-wave .leaflet-page .design-slot.composition-split.image-placement-top .design-block-image {
  border-radius: 40px 8px 40px 8px;
  border: 3px solid #FFFFFF;
  box-shadow: 0 10px 24px color-mix(in srgb, var(--palette-primary) 24%, transparent);
}
.preview-shell.style-eco-double-wave .leaflet-page .design-slot.composition-hero.image-placement-top img,
.preview-shell.style-eco-double-wave .leaflet-page .design-slot.composition-poster.image-placement-top img,
.preview-shell.style-eco-double-wave .leaflet-page .design-slot.composition-split.image-placement-top img {
  border-radius: 36px 4px 36px 4px;
}

.preview-shell.style-nature-concentric-arc .leaflet-page .design-block-eyebrow {
  display: inline-block;
  align-self: flex-start;
  padding: 5px 14px;
  border-radius: 999px;
  background: var(--palette-primary);
  color: var(--palette-on_primary);
  letter-spacing: 0.08em;
}
.preview-shell.style-nature-concentric-arc .leaflet-page .design-slot.composition-hero.image-placement-top .design-block-image,
.preview-shell.style-nature-concentric-arc .leaflet-page .design-slot.composition-poster.image-placement-top .design-block-image,
.preview-shell.style-nature-concentric-arc .leaflet-page .design-slot.composition-split.image-placement-top .design-block-image {
  width: 66mm;
  height: 66mm;
  max-width: 66mm;
  max-height: 66mm;
  aspect-ratio: 1 / 1;
  border-radius: 50%;
  padding: 5px;
  border: 2.5px dashed var(--palette-accent);
  box-shadow: 0 12px 26px color-mix(in srgb, var(--palette-primary) 20%, transparent);
}
.preview-shell.style-nature-concentric-arc .leaflet-page .design-slot.composition-hero.image-placement-top img,
.preview-shell.style-nature-concentric-arc .leaflet-page .design-slot.composition-poster.image-placement-top img,
.preview-shell.style-nature-concentric-arc .leaflet-page .design-slot.composition-split.image-placement-top img {
  border-radius: 50%;
}
.preview-shell.style-nature-concentric-arc .structured-facts-grid .fact-card {
  border-radius: 14px;
  border: 1px solid color-mix(in srgb, var(--palette-primary) 18%, transparent);
  background: color-mix(in srgb, var(--palette-surface) 95%, transparent);
  box-shadow: none;
}
.preview-shell.style-nature-concentric-arc .fact-icon {
  border-radius: 999px;
  background: var(--palette-primary);
  color: var(--palette-on_primary);
}

.preview-shell.style-nature-minimal-curve .leaflet-spread {
  background: var(--palette-background);
}
.preview-shell.style-nature-minimal-curve .leaflet-page .design-slot.composition-hero.image-placement-top .design-block-image,
.preview-shell.style-nature-minimal-curve .leaflet-page .design-slot.composition-poster.image-placement-top .design-block-image,
.preview-shell.style-nature-minimal-curve .leaflet-page .design-slot.composition-split.image-placement-top .design-block-image {
  border-radius: 8px 8px 8px 84px;
  border: 2px solid color-mix(in srgb, var(--palette-accent) 55%, transparent);
  box-shadow: none;
}
.preview-shell.style-nature-minimal-curve .leaflet-page .design-slot.composition-hero.image-placement-top img,
.preview-shell.style-nature-minimal-curve .leaflet-page .design-slot.composition-poster.image-placement-top img,
.preview-shell.style-nature-minimal-curve .leaflet-page .design-slot.composition-split.image-placement-top img {
  border-radius: 6px 6px 6px 80px;
}
.preview-shell.style-nature-minimal-curve .structured-facts-grid .fact-card {
  background: transparent;
  border: 0;
  border-bottom: 1px solid color-mix(in srgb, var(--palette-primary) 16%, transparent);
  border-radius: 0;
  box-shadow: none;
  padding: 7px 2px;
}
.preview-shell.style-nature-minimal-curve .design-block-cta,
.preview-shell.style-nature-concentric-arc .design-block-cta,
.preview-shell.style-eco-double-wave .design-block-cta {
  background: var(--palette-primary);
  color: var(--palette-on_primary);
  border: 1.5px solid rgba(255, 255, 255, 0.55);
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.14);
}
.preview-shell.style-eco-double-wave .heading-icon-badge,
.preview-shell.style-nature-concentric-arc .heading-icon-badge,
.preview-shell.style-nature-minimal-curve .heading-icon-badge {
  background: color-mix(in srgb, var(--palette-primary) 12%, var(--palette-surface));
  color: var(--palette-primary);
  border-radius: 10px;
}

.preview-shell.style-swiss-promo-grid .leaflet-spread,
.preview-shell.style-swiss-grid-corporate .brochure-spread {
  background: var(--palette-background);
  border: 2px solid var(--palette-text);
  border-radius: 0;
}
.preview-shell.style-swiss-promo-grid .leaflet-page,
.preview-shell.style-swiss-grid-corporate .brochure-panel {
  border-right: 2px solid var(--palette-text);
}
.preview-shell.style-swiss-promo-grid .leaflet-page:last-child,
.preview-shell.style-swiss-grid-corporate .brochure-panel:last-child { border-right: 0; }
.preview-shell.style-swiss-promo-grid .structured-facts-grid .fact-card,
.preview-shell.style-swiss-promo-grid .key-points li,
.preview-shell.style-swiss-promo-grid .design-block-cta,
.preview-shell.style-swiss-grid-corporate .structured-facts-grid .fact-card,
.preview-shell.style-swiss-grid-corporate .key-points li {
  border-radius: 0 !important;
  border: 1.5px solid var(--palette-text);
  box-shadow: none;
}
.preview-shell.style-swiss-promo-grid .leaflet-page .design-slot.composition-hero.image-placement-top .design-block-image,
.preview-shell.style-swiss-promo-grid .leaflet-page .design-slot.composition-hero.image-placement-top img {
  border-radius: 0;
  box-shadow: none;
  border: 2px solid var(--palette-text);
}
.preview-shell.style-swiss-promo-grid .design-block-eyebrow {
  border-radius: 0;
  background: var(--palette-accent);
  color: var(--palette-on_accent);
  padding: 4px 10px;
  align-self: flex-start;
  font-weight: 800;
}

.preview-shell.style-minimalist-bento-card .leaflet-spread {
  background: color-mix(in srgb, var(--palette-primary) 7%, var(--palette-background));
}
.preview-shell.style-minimalist-bento-card .leaflet-page {
  width: 148mm;
  height: 210mm;
  background: transparent;
  backdrop-filter: none;
  border: 0;
  border-top: 0;
  border-right: 1px dashed color-mix(in srgb, var(--palette-primary) 22%, transparent);
  border-radius: 0;
  box-shadow: none;
}
.preview-shell.style-minimalist-bento-card .leaflet-page:last-child {
  border-right: 0;
}
.preview-shell.style-minimalist-bento-card .leaflet-page .design-slot {
  --slot-pad-y: 9mm;
  --slot-pad-x: 10mm;
}
.preview-shell.style-minimalist-bento-card .leaflet-page .design-slot > .slot-flow {
  gap: 10px;
}
.preview-shell.style-minimalist-bento-card .leaflet-page .design-block-image {
  max-height: 58mm;
}
.preview-shell.style-minimalist-bento-card .leaflet-page .design-block-body {
  background: color-mix(in srgb, var(--palette-primary) 5%, var(--palette-surface));
  border: 1px solid color-mix(in srgb, var(--palette-primary) 14%, transparent);
  border-radius: 12px;
  padding: 11px 14px;
}
.preview-shell.style-minimalist-bento-card .leaflet-page .design-block-cta {
  background: var(--palette-primary);
  color: var(--palette-on_primary);
  border-radius: 12px;
  box-shadow: 0 6px 16px color-mix(in srgb, var(--palette-primary) 26%, transparent);
}
.preview-shell.style-minimalist-bento-card .structured-facts-grid .fact-card {
  border-radius: 14px;
  border: 1px solid var(--palette-border);
  background: color-mix(in srgb, var(--palette-surface) 92%, var(--palette-text) 8%);
  box-shadow: none;
}

.preview-shell.style-editorial-storytelling .leaflet-spread,
.preview-shell.style-editorial-luxury-magazine .brochure-spread {
  background: var(--palette-background);
  --font-heading: 'Merriweather', Georgia, serif;
}
.preview-shell.style-editorial-storytelling .design-block-cta,
.preview-shell.style-crafted-organic-tactile .design-block-cta {
  background: var(--palette-primary);
  color: var(--palette-on_primary);
  border: 1.5px solid rgba(255, 255, 255, 0.55);
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.14);
}
.preview-shell.style-editorial-storytelling .structured-facts-grid .fact-card,
.preview-shell.style-editorial-luxury-magazine .structured-facts-grid .fact-card {
  border: 0;
  border-bottom: 1px solid var(--palette-border);
  border-radius: 0;
  background: transparent;
  box-shadow: none;
}
.preview-shell.style-editorial-storytelling .leaflet-page .design-slot.composition-hero.image-placement-top .design-block-image,
.preview-shell.style-editorial-storytelling .leaflet-page .design-slot.composition-hero.image-placement-top img {
  border-radius: 0;
  box-shadow: none;
  border: 1px solid var(--palette-border);
}

.preview-shell.style-crafted-organic-tactile .leaflet-spread {
  background: var(--palette-background);
  --font-heading: 'Merriweather', Georgia, serif;
}
.preview-shell.style-crafted-organic-tactile .leaflet-page .design-slot.composition-hero.image-placement-top .design-block-image,
.preview-shell.style-crafted-organic-tactile .leaflet-page .design-slot.composition-hero.image-placement-top img {
  border-radius: 120px 120px 10px 10px;
  border: 2px solid color-mix(in srgb, var(--palette-accent) 55%, transparent);
  box-shadow: none;
}
.preview-shell.style-crafted-organic-tactile .structured-facts-grid .fact-card {
  background: color-mix(in srgb, var(--palette-surface) 88%, var(--palette-background) 12%);
  border: 1px dashed color-mix(in srgb, var(--palette-primary) 30%, transparent);
  border-radius: 10px;
  box-shadow: none;
}

.preview-shell.style-trifold-fnb-geometric .brochure-panel .design-block-image,
.preview-shell.style-trifold-fnb-geometric .brochure-panel .design-block-image img {
  border-radius: 50%;
  border: 4px solid #FFFFFF;
}
.preview-shell.style-trifold-eco-botanical .structured-facts-grid .fact-card {
  border: 0;
  border-left: 3px solid var(--palette-accent);
  border-radius: 6px;
}
.preview-shell.style-trifold-corporate-ribbon .brochure-spread {
  background: var(--palette-background);
}
.preview-shell.style-modern-tech-gradient .brochure-spread {
  background: radial-gradient(circle at 85% 15%, color-mix(in srgb, var(--palette-accent) 24%, transparent), transparent 45%), var(--palette-background);
}

/* Responsive screen preview */
@media screen and (max-width: 860px) {
  .preview-shell { padding: 12px; }
  .brochure-preview, .leaflet-preview { width: 100%; display: block; }
  .brochure-spread { width: 100%; height: auto; }
  .brochure-panel { height: auto; min-height: 420px; }
  .leaflet-spread { width: 100%; height: auto; grid-template-columns: minmax(0, 1fr); }
  .leaflet-page { width: 100%; height: auto; min-height: 640px; border-right: 0; border-bottom: 1px dashed color-mix(in srgb, var(--palette-primary) 22%, transparent); }
  .leaflet-page:last-child { border-bottom: 0; }
  .composition-split.image-placement-side > .slot-flow { grid-template-columns: minmax(0, 1fr); }
  .composition-split.image-placement-side .design-block-image { grid-row: auto; }
}

/* Print & Gotenberg PDF export */
@media print {
  .preview-shell { min-height: 0; padding: 0; background: var(--palette-surface); }
  .preview-toolbar { display: none !important; }
  .brochure-preview, .leaflet-preview { display: block; width: auto; max-width: none; margin: 0; }
  .brochure-spread, .leaflet-spread {
    height: 209.5mm;
    box-shadow: none;
    margin: 0;
    border-radius: 0;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .leaflet-spread {
    display: grid;
    grid-template-columns: repeat(2, 148mm);
    width: 296mm;
  }
  .brochure-panel, .leaflet-page { height: 209.5mm; border-right: 0; }
  .leaflet-page { width: 148mm; }
  .brochure-spread:not(:last-child), .leaflet-spread:not(:last-child) { page-break-after: always; break-after: page; }
  .brochure-spread:last-child, .leaflet-spread:last-child { page-break-after: auto; break-after: auto; }
  .photo-credit { font-size: 7.5px; }
}
"""
