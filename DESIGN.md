# Design

Scene: projected in a bright BINUS classroom, then opened on phones on a hazy afternoon in Tangerang.
Light, high-contrast, large type; the pollution layers must be the strongest colour on screen.

## Colour (OKLCH-defined, hex for reference)
- `--bg` #ffffff: pure white surface. No tinted paper.
- `--ink` #14161c: body text and Jakarta-agnostic UI ink.
- `--ink-2` #4a4f5c: secondary text (7.9:1 on white).
- `--rule` #e3e5ea: hairlines, grid.
- `--haze` #f2f3f5: quiet panels.
- `--alam` #d9480f: Alam Sutera, the study area. The only saturated UI colour; used for focus, active state, highlights.
- `--jakarta` #2a64c7: Jakarta series.
- `--rural` #0b9b8a: clean rural reference (derived from the brand seed hue).
- Other areas: #9aa0ab neutral lines, named on hover/labels.
Strategy: restrained UI so the data scales (magma for NO2, cividis for AOD, YlOrBr for CO, RdBu for change) are the colour.

## Type
- Display: Bricolage Grotesque (variable), tight but ≥ -0.03em, weights 600–800. Headlines, numbers.
- Body: Literata (variable), 17–19px, line-height 1.6, max 68ch.
- Numbers use tabular figures. No monospace.

## Layout
1. Hero: full-bleed "pollution stripes" (84 monthly stripes of Alam Sutera NO2) under the title.
2. Story: sticky full-height map on the right (desktop) / background (mobile), step cards scroll over it.
3. Explorer: full-screen map with a left control rail, bottom/right chart drawer, swipe compare mode.
4. Method & limitations, credits.

## Motion
Map flies between story steps (ease-out-expo ~1.6s); raster cross-fades between years; stripes reveal left to right
once. All replaced by instant changes under prefers-reduced-motion.
