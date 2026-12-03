// Fixed camera presets, one per reference shot (see docs/cook.md).
// Plain data only: scripts/cook-stills.mjs imports this file in Node, so do not import three here.
//
//   ref       reference id in cook/refs/ (R01 -> cook/refs/R01.png or .jpg/.jpeg/.webp)
//   position  camera position [x, y, z]
//   target    point the camera looks at [x, y, z]
//   fov       vertical field of view in degrees
//   t         scene time in seconds (time of day, animation phase)
//   size      render size [width, height]; match the reference's aspect ratio
//   warmup    optional; frames rendered before t so temporal effects settle (overrides --warmup)
//
// The starter shot below frames the starter scene. Replace it with one entry per reference.
export const SHOTS = {
  S01: { ref: 'R01', position: [0, 2, 8], target: [0, 0.6, 0], fov: 35, t: 0, size: [1920, 1080] },
};
