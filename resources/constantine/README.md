# Constantine (Octopus Coral mascot)

Source: https://coral.octopus.energy/docs/coral-media/Constantine
Originals: `https://static.octopuscdn.com/constantine/animations/<folder>/<name>.lottie`

- `lottie/`: the 30 original `.lottie` files (zipped Lottie JSON, pure vector, no raster assets). Coral's 31 variants map to 30 files because `BobLarge` and `BobLargeStare` use different files but `Sneak*`/`Run*` etc. come in square and rectangle pairs.
- `svg/`: one static SVG per animation, rendered at the same still frame Coral uses for its preview (`stillFrame` in Coral's source). Generated with lottie-web's SVG renderer, so ids are `__lottie_element_N` and some files carry hidden `display: none` groups. Canvas is the animation's native size (mostly 1920x1920, 1.77:1 for the `*-rectangle` ones).

The SVGs are single frames. For animation, play the `.lottie` files with a Lottie/dotLottie player; Phaser has no built-in support.

Coral's media is Octopus Energy's property: keep this as internal inspiration unless you have the right to ship it.
