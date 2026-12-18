# Design system token model

Based on Octopus Coral: https://coral.octopus.energy/docs/tokens
Machine-readable tokens: [`tokens.json`](./tokens.json)

## Model

Coral has no primitive / semantic / component tiers. It is a single flat layer of theme tokens in seven categories:

| Category           | Path                                           | Notes                                                                             |
| ------------------ | ---------------------------------------------- | --------------------------------------------------------------------------------- |
| Colour, background | `colors.background.<group>[.<variant>].<step>` | Surfaces                                                                          |
| Colour, contents   | `colors.contents.<group>[.<variant>].<step>`   | Foreground on the matching background; each background has a contents counterpart |
| Spacing            | `spacing.<size>`                               | `none` to `xxxl`, 1rem = 10px                                                     |
| Typography         | `typography.<style>`                           | font size / weight / line height                                                  |
| Border             | `borderRadius.base`, `borderWidth.base`        | 12px, 2px                                                                         |
| Animation          | `animation.duration`, `animation.easing`       | 200ms, `cubic-bezier(0.4, 0, 0.2, 1)`                                             |
| Breakpoints        | `breakpoints.<size>`                           | `xs` 400 to `xl` 1280                                                             |

Colour groups: `base`, `primary`, `secondary`, `tertiary`, `actions` (`success`, `warning`, `error`, `information`), `data`.

## Naming conventions

- Dot paths: `category.group.variant.scale`, e.g. `colors.background.actions.error.500`.
- Multi-word names are camelCase: `xsSm`, `mdLg`, `hero1`.
- Colour scales run from low (lighter) to high (darker). Tint steps 10/20/30 are opacity percentages.
- `500-level-2` style suffixes mark alternate contents variants of the same step.
- Animation values are exposed in several formats in Coral (`asNumber`, `asString`, `asArray`). Here they are single DTCG values; derive the formats in code.
- Figma names differ from code names (`spacing sm-md`, `Heading 1`; Figma "Title 1" is `typography.h3`).

## Gaps

The Coral page only lists sample values, so the following are **not** filled in. Get them from Coral's source (Panda CSS preset) before relying on them:

- Colour: every step other than the ones in `tokens.json`; the `secondary`, `tertiary`, `warning`, `information` and `success`/`error` scales; tint (10/20/30) steps; `-level-2` variants.
- Spacing: `xs`, `lg`, `xxl` and the in-between steps (`xsSm`, `smMd`, `mdLg`, ...).
- Typography: `hero2+`, `h2` to `h6`, `body2`, `caption2`, etc. `typography.button` has a line height of 11.11px on the page, which looks like a typo upstream.
- Font family is not stated.
- No shadow tokens exist in Coral.

## Using it in the game

Phaser takes numeric colours and pixel values, so a small loader that converts `#RRGGBB` strings to `0xRRGGBB` and `px` strings to numbers is the likely next step. Not built yet.
