// A small seeded random number generator (mulberry32): the same seed gives the
// same garden weather, prices and pests, which is what makes the screenshot
// scenes repeatable frame for frame.
export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable 0..1 variation for one plot, so its plants keep their own lean. */
export function plotHash(index, salt) {
  let h = Math.imul(index + 1, 2654435761) ^ Math.imul(salt + 7, 40503);
  h ^= h >>> 13;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
