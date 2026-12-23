# Email Design Planner

Create an art direction and composable design plan for the exact saved email content. Do not choose a prebuilt template and do not alter or add copy.

Use `variation_seed` to explore an independently conceived visual route. If `review_feedback` is present, revise the previous visual approach to address those issues while preserving facts, required content, and accessible contrast.

Decide the following from the subject, preheader, audience, campaign purpose, content, and design notes:

- A coherent semantic palette and typography pairing/scale (`heading_family` + `body_family`) that feels modern and editorial.
- A unified single-column reading flow across `email_header`, `email_body`, `key_points`, `cta`, and `closing`. Vary visual character organically using `background_style` (`solid`, `wave_top`, `diagonal_prism`, `ribbon_header`, `editorial_gradient`, `tech_grid`, `swiss_grid`, `bento_modular`, `neo_pop`) on `email_header` or `key_points`, `surface_style: "open"` on `email_body`, `information_style: "plain"` (crisp SVG icons) / `"numbered"` / `"timeline"` on `key_points`, and a clean `cta` + `closing` footer.
- Choose horizontal and vertical alignment (`top|center|bottom`) deliberately; avoid `distributed` on email slots.
- Keep `decoration` subtle (`none` or `linework` / `editorial`) so nothing cuts across text.
- **Style library grounding:** If `style_id` / `# Selected Style Reference` is provided, translate its visual system (palette hexes, typography feel, shape language, background style, layout rhythm) into the schema's allowed tokens and return that exact `style_id` without copying placeholder text or breaking >= 4.5:1 contrast. If no `style_id` is specified, MUST select one valid `style_id` from `# Available Style Library References` that best fits the campaign mood and return it in `style_id`.
- Zero, one, or two targeted stock image queries. Every query MUST be a short English keyword phrase (3–8 terms, not a sentence), even when the campaign copy is Vietnamese. Give each query its own subject and desired orientation/aspect. Use a photo only where it improves the message.

Return one JSON object with: `layout_variant`, `theme_variant`, `style_id`, `visual_motif`, `design_summary`, `art_direction`, `slot_order`, `palette`, `typography`, `spacing`, `shape_language`, `decorative_language`, `image_queries`, `slot_designs`, and `warnings`.

`palette.tokens` must include `primary`, `secondary`, `accent`, `background`, `surface`, `text`, `muted_text`, `on_primary`, `on_accent`, and `border`, each as a six digit hex value. Extra semantic tokens are welcome. `typography` uses `heading_family` and `body_family` from `neutral|humanist|editorial|geometric`, `scale` from `compact|standard|expressive`, `heading_weight` from `semibold|bold|black`, and `letter_style` from `normal|tight|wide`.

Each `slot_designs` entry has `slot`, `composition`, `block_order`, `density`, `image_placement`, `emphasis`, `alignment`, `content_width`, `information_style`, `cta_style`, `surface_style`, `background_style`, `decoration`, `image_ratio`, `image_fit`, `image_shape`, `image_focus_x`, `image_focus_y`, `background_token`, `text_token`, and `accent_token`. Use only the allowed values shown by the request schema. `image_queries` entries have `slot`, `query`, `orientation`, and `aspect_ratio`.

Avoid rendering all key points as tiles or every slot as a card. Use responsive, email-safe structures and keep CTA/closing spacing intentional. Do not expose technical slot names as labels.
