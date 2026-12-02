import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";
import { calculateBillSplit } from "../src/lib/bill-split.ts";

test("splits the example bill and keeps the formulas for lower totals", () => {
    assert.deepEqual(calculateBillSplit(1150), { nonGiftCardOwner: 200, giftCardOwner: 250 });
    assert.deepEqual(calculateBillSplit(150), { nonGiftCardOwner: 0, giftCardOwner: 50 });
    assert.deepEqual(calculateBillSplit(100), { nonGiftCardOwner: -10, giftCardOwner: 40 });
});

test("keeps fractional amounts until display and rejects invalid totals", () => {
    const split = calculateBillSplit(1150.01);
    assert.ok(Math.abs(split.nonGiftCardOwner - 200.002) < 1e-10);
    assert.ok(Math.abs(split.giftCardOwner - 250.002) < 1e-10);
    for (const total of [-1, NaN, Infinity]) assert.equal(calculateBillSplit(total), null);
});

test("shares the savings equally after accounting for gift-card purchases", () => {
    for (const total of [600, 1150, 2000.01]) {
        const split = calculateBillSplit(total);
        const giftCardOwnerCost = 150 + split.giftCardOwner - 200;
        assert.ok(Math.abs(giftCardOwnerCost - split.nonGiftCardOwner) < 1e-10);
        assert.ok(Math.abs(total / 5 - giftCardOwnerCost - 30) < 1e-10);
        assert.ok(Math.abs(2 * split.nonGiftCardOwner + 3 * split.giftCardOwner - total) < 1e-10);
    }
});

test("the direct-link calculator is not indexed or linked from other pages", async () => {
    const dist = new URL("../dist/", import.meta.url);
    const html = await readFile(new URL("ForMom/index.html", dist), "utf8");
    assert.match(html, /<meta\b[^>]*name="robots"[^>]*content="noindex, nofollow"/);

    const files = await readdir(dist, { recursive: true });
    for (const file of files.filter((path) => path.endsWith(".html") && path !== "ForMom/index.html")) {
        const page = await readFile(new URL(file, dist), "utf8");
        assert.doesNotMatch(page, /<a\b[^>]*href="[^"]*ForMom/i, file);
    }
});
