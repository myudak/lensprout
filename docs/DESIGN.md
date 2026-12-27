# Design system

Lensprout is a precision tool for people making product demos. The interface should feel like an editor: quiet, dense, aligned, fast. The user's video is the only colorful thing on screen. This applies to the extension, the web editor and the landing site.

## Foundation

- **Components:** shadcn/ui on Base UI, style **base-nova**, vendored in `src/components/ui/`. Compose these first. Do not hand-roll a button, field, tab bar, menu, dialog, badge or empty state that shadcn already has, and do not restyle a primitive at the call site beyond layout (width, margin, grid placement). A repeated override belongs in the primitive, recorded in `registry.json`.
- **Type:** Geist (UI, headings, marketing) and Geist Mono (timecodes, dimensions, shortcuts). One family, no switcher. Weights 400, 500, 600 only.
  - App scale: 12 px meta, 13 px controls and labels, 14 px body, 16 px section title, 20 px page title. Nothing larger inside the app.
  - Numbers that change use `tabular-nums`.
- **Icons:** Hugeicons through `src/components/app/icons.tsx`, 16 px, stroke 1.75. An icon needs a job; do not decorate headings with icons in tinted boxes.
- **Radius:** `--radius: 0.5rem`. Full pills only for switches, slider tracks, avatars and the record dot.
- **Spacing:** 4 px grid. Panels 12–16 px, control rows 32 px tall with 8 px gaps.
- **Depth:** 1 px borders separate regions. Shadows only on floating layers (popover, menu, dialog, toast).

## Color

Neutral grays plus one brand color. All tokens live in `globals.css` (extension) and `styles.css` (landing) with identical values.

| Token | Light | Dark |
| --- | --- | --- |
| background | `oklch(0.985 0 0)` | `oklch(0.155 0 0)` |
| card | `oklch(1 0 0)` | `oklch(0.19 0 0)` |
| popover | `oklch(1 0 0)` | `oklch(0.215 0 0)` |
| foreground | `oklch(0.19 0 0)` | `oklch(0.96 0 0)` |
| primary / primary-foreground | `oklch(0.22 0 0)` / `oklch(0.985 0 0)` | `oklch(0.94 0 0)` / `oklch(0.19 0 0)` |
| secondary, muted, accent | `oklch(0.96 0 0)` | `oklch(0.255 0 0)` |
| muted-foreground | `oklch(0.49 0 0)` | `oklch(0.72 0 0)` |
| border | `oklch(0.915 0 0)` | `oklch(1 0 0 / 0.1)` |
| input | `oklch(0.88 0 0)` | `oklch(1 0 0 / 0.16)` |
| ring | `oklch(0.62 0 0)` | `oklch(0.6 0 0)` |
| destructive | `oklch(0.55 0.21 27)` | `oklch(0.7 0.18 24)` |
| brand (coral) / brand-foreground | `oklch(0.57 0.18 35)` / white | `oklch(0.7 0.17 38)` / `oklch(0.19 0 0)` |
| stage (behind the preview) | `oklch(0.94 0 0)` | `oklch(0.125 0 0)` |

- **Coral is rationed:** logo, record action and recording state, playhead, and links on the marketing site. Everything else that is "active" uses neutrals. The main action in a view is a neutral `default` button; there is one per view.
- **Timeline kinds** keep one hue each at matching lightness and chroma, as a flat tint with a solid leading edge. No stripes, dashes or gradients except where they carry meaning (a cut may be hatched; a generated zoom needs a non-color marker).
- Text contrast is at least 4.5:1 and control boundaries are discernible in both themes.

## Layout

- App pages are edge to edge: 48 px header, regions divided by borders. No page made of floating rounded cards on a tinted background, and never a card inside a card.
- Property panels are flat lists of rows: label left, control right, a separator between groups. Section titles are sentence case, 13 px, weight 500. No uppercase tracking.
- Secondary actions sit in menus. Show an action once per view.
- Reserve color, borders and weight for the thing the user must notice.

## Copy

Say what a control does in the fewest plain words, in sentence case. No slogans, jokes, exclamation marks, or explanations of the obvious. Helper text exists only where a user would otherwise make a mistake. On marketing pages, claims are specific and checkable against `PRODUCT_SPEC.md`.

## Do not use

Cream, purple or multicolor surfaces; gradient or blurred-blob backgrounds; hard offset "sticker" shadows; Fredoka, Nunito or other rounded faces; two-tone headlines; eyebrow labels above headings; pill badges announcing things; numbered-circle step cards; grids of identical feature cards; icon tiles; bounce, bob, pop-in or scroll-reveal motion; the mascot as decoration (it is the logo, and may appear once on an empty or 404 page).

Motion is limited to 100–200 ms feedback on state changes and respects `prefers-reduced-motion`.

## Accessibility

Accessible names, roles and keyboard behavior are part of the contract: browser tests select by them. Every icon button has a name and a tooltip. axe must report 0 violations in both themes.
