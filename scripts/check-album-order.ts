// Run: npx tsx scripts/check-album-order.ts
import assert from "node:assert/strict";

import { orderSpreads } from "../lib/album-order";

const img = (id: string, fileName: string) => ({ id, fileName });
const ids = (list: { id: string }[]) => list.map((i) => i.id).join("");
const all = [img("a", "10.jpg"), img("b", "2.jpg"), img("c", "3.jpg"), img("d", "1.jpg")];

assert.equal(ids(orderSpreads(all, [])), "dbca"); // file name order
assert.equal(ids(orderSpreads(all, ["a", "b", "c", "d"])), "abcd"); // saved order wins
assert.equal(ids(orderSpreads([...all, img("e", "0.jpg")], ["a", "b", "c", "d"])), "abcde"); // new upload last
assert.equal(ids(orderSpreads(all, ["zzz", "c", "c", "a"])), "cadb"); // unknown and repeated ids ignored

console.log("album order checks passed");
