# MarketHub UI/UX upgrade plan

## Scope
Preserve the existing React, REST API, Prisma and routing architecture. Improve the buyer-facing experience with a cohesive visual system, stronger marketplace discovery, richer home-page merchandising, refined navigation, and subtle motion. No database or API contract changes are required.

## Design direction
- **Option A — Night market editorial (chosen, 0.06):** deep ink backgrounds, citrus-lime ownership color, warm paper surfaces, editorial type scale, product-first compositions.
- **Option B — Coastal utility (0.04):** sea-glass blues, airy cards, compact utility labels.
- **Option C — Playful bazaar (0.08):** saturated coral and violet, sticker-like badges, expressive rounded geometry.

### Design movement
Editorial commerce inspired by independent market flyers and modern local marketplaces: confident contrast, tactile surfaces, and useful density.

### Core principles
1. Make discovery feel alive without compromising scanability.
2. Use color to distinguish actions, trust, stock, and social proof.
3. Keep product imagery dominant and controls quiet until needed.
4. Motion should explain interaction, not decorate every pixel.

### Color philosophy
Ink anchors the interface and makes product photography pop. Warm paper and citrus-lime add a human, optimistic local-market character; muted sage and amber carry status and trust without looking like generic SaaS.

### Layout paradigm
Use wide editorial bands and offset content blocks rather than a centered dashboard grid. Home content alternates between full-bleed moments and dense product rails.

### Signature elements
- Citrus-lime accent used for primary actions and availability.
- Fine grain / radial glow background texture in hero and CTA bands.
- Product cards with tactile hover lift, image zoom, and contextual metadata.

### Interaction and animation
Use 150–220ms ease-out transitions for controls, 350–600ms image zoom/lift for cards, and staggered fade-up reveals on hero merchandising. Disable or minimize motion under `prefers-reduced-motion`.

### Typography
Keep the existing Satoshi / General Sans pairing, but use tighter display headings, eyebrow labels, and tabular prices for a more editorial hierarchy.

### Brand essence
The local marketplace where good finds move quickly between real people. Personality: **warm, assured, curious**.

### Brand voice
Headlines are direct and human; CTAs are active and specific.
- “Good finds, closer to home.”
- “List it. Meet your next buyer.”

### Wordmark and signature color
Retain the existing logo component, with the ownable brand color shifting to citrus-lime `#D7F36B` against ink `#101512`.

## Implementation
- Update global design tokens, body texture, focus treatment, motion utilities, and selection colors in `src/index.css`.
- Refine shared button affordances and product-card feedback.
- Improve navbar active states and compact utility presentation.
- Upgrade the home hero with stronger copy, trust metrics, a featured visual collage, quick category browsing, and a personalized discovery signal while keeping existing API data.
- Add the required static route manifest at `public/manus-routes.json`.

## Project structure
Existing structure remains: `src/pages` for route pages, `src/components` for reusable UI, `src/services` for API access, `shared` for DTOs, and `server`/`prisma` unchanged.
