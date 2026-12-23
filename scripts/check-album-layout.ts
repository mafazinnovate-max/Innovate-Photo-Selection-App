// Run: npx tsx scripts/check-album-layout.ts
import assert from "node:assert/strict";

import { clampLayout, normalizeLayout } from "../lib/album-layout";

// Missing or broken values fall back to the plain image
assert.deepEqual(normalizeLayout(null), {
  zoom: 1,
  x: 0,
  y: 0,
  fit: "fill",
  texts: [],
});

assert.deepEqual(normalizeLayout({ zoom: "big", x: NaN }), {
  zoom: 1,
  x: 0,
  y: 0,
  fit: "fill",
  texts: [],
});

// Zoom stays between 1 and 3
assert.equal(clampLayout({ zoom: 9, x: 0, y: 0, fit: "fill", texts: [] }).zoom, 3);
assert.equal(clampLayout({ zoom: 0.2, x: 0, y: 0, fit: "fill", texts: [] }).zoom, 1);

// At 100% there is no room to slide, at 200% half a frame each way
assert.equal(clampLayout({ zoom: 1, x: 0.4, y: -0.4, fit: "fill", texts: [] }).x, 0);
assert.equal(clampLayout({ zoom: 2, x: 0.9, y: -0.9, fit: "fit", texts: [] }).x, 0.5);
assert.equal(clampLayout({ zoom: 2, x: 0.9, y: -0.9, fit: "fit", texts: [] }).y, -0.5);

console.log("album layout checks passed");