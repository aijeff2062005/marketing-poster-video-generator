# Graphic Design Knowledge

Make a visual system from the message, audience, purpose, and available facts. Do not start from a named template and fill its slots.

## Hierarchy and composition

- Establish one dominant message, one supporting explanation, and a clear next action. Use the available content to decide what deserves visual weight.
- Use alignment, scale, spacing, contrast, repetition, and image placement to guide the eye. Use asymmetry when it gives the message direction; use symmetry when it improves focus or calm.
- Choose a composition per section. A single artifact may combine a strong title area, an editorial text area, a fact sequence, an image led panel, or open space. Do not force every section into a card.
- Change rhythm between sections while keeping the artifact coherent through shared type roles, color roles, spacing logic, and a small number of recurring graphic cues.
- Let content density decide how much space to use. Sparse content should feel intentional; dense content should be grouped without shrinking type excessively.

## Typography

- Select a safe font pairing by character: restrained sans, humanist sans, editorial serif, or a small mono accent. Keep body copy highly legible in Vietnamese and at the final physical size.
- Use a visible scale between display, heading, body, label, and metadata. Limit the number of simultaneous font families and emphases.
- Keep line length and line height comfortable. Do not use all caps for long labels or body copy.

## Color and shape

- Build a campaign palette from semantic roles and check text contrast on every actual background. Use the full set of colors needed by the campaign; no fixed maximum or fixed topic mapping.
- Prefer color areas with a purpose: focus, section distinction, image support, or reading surface. Avoid assigning unrelated colors independently to each panel.
- Treat corners, borders, shadows, rules, and decorative shapes as choices. Cards, checklists, rounded corners, shadows, and diagonal strokes are optional tools, not defaults.
- Decorative graphics should support the message and stay behind content. Use the selected motif and palette rather than introducing unapproved factual imagery.

## Images

- Ask for a distinct image for each chosen placement. Describe the real subject and composition needed in that region, not only the general campaign topic.
- Match orientation and crop to the available image frame. Keep the important subject visible and avoid accidental head, hand, or object crops.
- A stock image is never evidence of a real institution, person, facility, or event. Keep attribution visible.
- If suitable photography is unavailable, use an abstract, palette driven illustration or graphic treatment that cannot be mistaken for a photograph.

## Image-First Composition & Prompt-Driven Background

- When `generated_images` and `art_direction_brief` are present in the input, those images have **already been created** for the listed slots. Do not invent unrelated image styles.
- Harmonize `palette.tokens` with `generated_images[].dominant_colors` and `design_notes` while keeping WCAG text/background contrast at least `4.5`.
- Arrange `image_placement`, `image_shape`, `image_focus_x/y`, and `block_order` intentionally around each generated image and its copy. Respect `generated_images[].brightness`: pair `"dark"` photos with light foreground text (`on_primary`) and strong scrims; pair `"light"` photos with dark text or clean color-blocked panels.
- If a slot image has `intended_role: "background"` or `preferred_background_mode` is `"photo_background"` on the hero/cover/front slot, set `image_placement: "background"` on that slot.
- Otherwise render a purposeful `background_style` / `spread_style` matching `design_notes` (for example, warm/formal/youthful university campaigns → `editorial_gradient`, `wave_bottom`, or `ribbon_header` with a warm accent and deep academic primary).
- Keep `image_queries` aligned with the `generated_images` slots so pre-generated images are reused without extra generation calls.
