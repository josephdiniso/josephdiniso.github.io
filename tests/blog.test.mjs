import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import test from "node:test";
import { findImages, MAX_BYTES } from "../scripts/images.mjs";
import { getBlogPostPath, getReadingMinutes } from "../src/lib/blog.ts";
import { transactions } from "../src/lib/i2c.ts";
import { rehypeToc } from "../src/lib/rehype-toc.mjs";

test("post URLs use padded UTC dates and normalized title slugs", () => {
    assert.equal(getBlogPostPath({
        data: { title: "  Café: Notes & Experiments!  ", date: new Date("2026-01-02") },
    }), "/blog/2026/01/02/cafe-notes-experiments/");
    assert.equal(getBlogPostPath({
        data: { title: "Midnight", date: new Date("2026-12-31T23:30:00-08:00") },
    }), "/blog/2027/01/01/midnight/");
    assert.throws(() => getBlogPostPath({
        data: { title: "!!!", date: new Date("2026-01-02") },
    }), /needs a URL slug/);
});

const source = await readFile(new URL("../src/content/blog/sensor-buddy/index.mdx", import.meta.url), "utf8");
const title = JSON.parse(source.match(/^title: (".*")$/m)[1]);
const postPath = getBlogPostPath({ data: { title, date: new Date(source.match(/^date: (.*)$/m)[1]) } });

test("the listing links to the dated title URL and the post renders there", async () => {
    const listing = await readFile(new URL("../dist/blog/index.html", import.meta.url), "utf8");
    assert.match(listing, new RegExp(`href="${postPath}"`));
    assert.doesNotMatch(listing, /href="\/blog\/sensor-buddy\/"/);
    const post = await readFile(new URL(`../dist${postPath}index.html`, import.meta.url), "utf8");
    assert.ok(post.includes(`<h1>${title}</h1>`));
    assert.match(post, /href="\/blog\/"/);
});

test("the previous filename-based URL redirects to the dated post", async () => {
    const html = await readFile(new URL("../dist/blog/sensor-buddy/index.html", import.meta.url), "utf8");
    assert.match(html, /http-equiv="refresh"/i);
    assert.ok(html.includes(`url=${postPath}`));
});

test("reading time ignores frontmatter, code, math, and markup", () => {
    const words = (n) => Array(n).fill("word").join(" ");
    assert.equal(getReadingMinutes(), 1);
    assert.equal(getReadingMinutes(`---\ntitle: "x"\n---\n${words(220)}`), 1);
    assert.equal(getReadingMinutes(words(221)), 2);
    assert.equal(getReadingMinutes(`${words(10)}\n\`\`\`\n${words(1000)}\n\`\`\`\n$$\n${words(1000)}\n$$`), 1);
    assert.equal(getReadingMinutes(`[${words(221)}](https://example.com/${words(500)})`), 2);
});

test("I2C transactions encode address, direction, and bytes MSB first", () => {
    const bits = ({ fields }) => fields.map(({ label, bits }) => `${label}:${bits.join("")}`);
    assert.deepEqual(bits(transactions.scd41), [
        "START:", "Address 0x62:1100010", "W:0", "ACK:0",
        "0x21:00100001", "ACK:0", "0x9D:10011101", "ACK:0", "STOP:",
    ]);
    assert.deepEqual(bits(transactions.pmsa003i), [
        "START:", "Address 0x12:0010010", "R:1", "ACK:0",
        "0x42:01000010", "ACK:0", "0x4D:01001101", "NACK:1", "STOP:",
    ]);
});

test("table of contents uses math source for heading ids and renders math labels", () => {
    const heading = (tagName, children, properties = {}) => ({ type: "element", tagName, properties, children });
    const text = (value) => ({ type: "text", value });
    const math = heading("code", [text("CO_2")], { className: ["language-math", "math-inline"] });
    const tree = { type: "root", children: [
        heading("h2", [text("Carbon Dioxide ("), math, text(")")]),
        heading("h2", [text("Summary")]),
        heading("h2", [text("Summary")]),
        heading("h2", [text("References")], { id: "footnote-label" }),
    ] };
    const file = { data: {} };
    rehypeToc()(tree, file);
    const { toc } = file.data.astro.frontmatter;
    assert.deepEqual(toc.map(({ depth, id }) => [depth, id]), [
        [2, "carbon-dioxide-co_2"], [2, "summary"], [2, "summary-1"], [2, "footnote-label"],
    ]);
    assert.match(toc[0].html, /^Carbon Dioxide \(<span class="katex">.*<\/span>\)$/s);
});

test("blog images are within the size limit (run npm run compress-images)", async () => {
    for (const path of await findImages()) {
        assert.ok((await stat(path)).size <= MAX_BYTES, `${path} exceeds ${MAX_BYTES} bytes`);
    }
});
