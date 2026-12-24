import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import test from "node:test";
import { findImages, MAX_BYTES } from "../scripts/images.mjs";
import { getBlogPostPath, getReadingMinutes } from "../src/lib/blog.ts";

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

test("the listing links to the dated title URL and the post renders there", async () => {
    const listing = await readFile(new URL("../dist/blog/index.html", import.meta.url), "utf8");
    assert.match(listing, /href="\/blog\/2026\/11\/08\/test-blog-entry\/"/);
    assert.doesNotMatch(listing, /href="\/blog\/interactive-diagrams\/"/);
    const post = await readFile(new URL("../dist/blog/2026/11/08/test-blog-entry/index.html", import.meta.url), "utf8");
    assert.match(post, /<h1>Test Blog Entry<\/h1>/);
    assert.match(post, /This sample post combines Markdown/);
    assert.match(post, /href="\/blog\/"/);
});

test("the previous filename-based URL redirects to the dated post", async () => {
    const html = await readFile(new URL("../dist/blog/interactive-diagrams/index.html", import.meta.url), "utf8");
    assert.match(html, /http-equiv="refresh"/i);
    assert.match(html, /url=\/blog\/2026\/11\/08\/test-blog-entry\//);
});

test("reading time ignores frontmatter, code, math, and markup", () => {
    const words = (n) => Array(n).fill("word").join(" ");
    assert.equal(getReadingMinutes(), 1);
    assert.equal(getReadingMinutes(`---\ntitle: "x"\n---\n${words(220)}`), 1);
    assert.equal(getReadingMinutes(words(221)), 2);
    assert.equal(getReadingMinutes(`${words(10)}\n\`\`\`\n${words(1000)}\n\`\`\`\n$$\n${words(1000)}\n$$`), 1);
    assert.equal(getReadingMinutes(`[${words(221)}](https://example.com/${words(500)})`), 2);
});

test("blog images are within the size limit (run npm run compress-images)", async () => {
    for (const path of await findImages()) {
        assert.ok((await stat(path)).size <= MAX_BYTES, `${path} exceeds ${MAX_BYTES} bytes`);
    }
});
