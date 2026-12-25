/** Threshold of an ordered (Bayer) 8 by 8 screen, between 0 and 1: the screen scripts/dither.mjs prints with. */
export function bayer(x: number, y: number) {
  let value = 0;
  for (let bit = 0; bit < 3; bit++) {
    const [a, b] = [(x >> bit) & 1, (y >> bit) & 1];
    value = value * 4 + ((a ^ b) * 2 + b);
  }
  return (value + 0.5) / 64;
}
