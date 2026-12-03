import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";

test("generated pages preserve URLs and share navigation and an accessible social footer", async () => {
    const blogFiles = await readdir(new URL("../dist/blog/", import.meta.url), { recursive: true });
    const pages = [
        ["index.html", "/"],
        ["projects.html", "/projects.html"],
        ["resume.html", "/resume.html"],
        ...blogFiles.filter((file) => file.endsWith(".html"))
            .map((file) => [`blog/${file}`, "/blog/"]),
    ];
    let sharedHeader;
    let sharedFooter;

    for (const [file, currentLink] of pages) {
        const html = await readFile(new URL(`../dist/${file}`, import.meta.url), "utf8");
        const headers = [...html.matchAll(/<header\b[^>]*\bid="header"[^>]*>[\s\S]*?<\/header>/g)];
        assert.equal(headers.length, 1, file);
        const header = headers[0][0];
        assert.match(header, /<a\b[^>]*href="\/"[^>]*id="header-text"/, file);
        assert.doesNotMatch(header, /href="\/index\.html"/, file);
        const activeLinks = [...header.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*aria-current="page"/g)]
            .map((match) => match[1]);
        assert.deepEqual(activeLinks, [currentLink], file);

        const normalized = header.replace(/\saria-current="page"/g, "");
        sharedHeader ??= normalized;
        assert.equal(normalized, sharedHeader, file);

        const footers = [...html.matchAll(/<footer\b[^>]*>[\s\S]*?<\/footer>/g)];
        assert.equal(footers.length, 1, file);
        const footer = footers[0][0];
        sharedFooter ??= footer;
        assert.equal(footer, sharedFooter, file);

        const links = [...footer.matchAll(/<a\b[^>]*>/g)].map(([link]) => ({
            href: link.match(/href="([^"]+)"/)?.[1],
            label: link.match(/aria-label="([^"]+)"/)?.[1],
        }));
        assert.deepEqual(links, [
            { href: "https://www.linkedin.com/in/josephdiniso/", label: "LinkedIn" },
            { href: "https://github.com/josephdiniso", label: "GitHub" },
            { href: "mailto:josephdiniso@gmail.com", label: "Email" },
        ], file);
        const icons = [...footer.matchAll(/<svg\b[^>]*>/g)];
        assert.equal(icons.length, 3, file);
        for (const [icon] of icons) {
            assert.match(icon, /aria-hidden="true"/, file);
        }
        if (file === "index.html") {
            assert.doesNotMatch(html, /Contact Me|third-info-box|resume-button|VIEW MY RESUME/);
            const sections = [...html.matchAll(/<div\b[^>]*class="info-box"[^>]*>[\s\S]*?<h1>([\s\S]*?)<\/h1>/g)]
                .map((match) => match[1].trim());
            assert.deepEqual(sections, ["My Resume", "My Projects"]);
        }
    }
});
