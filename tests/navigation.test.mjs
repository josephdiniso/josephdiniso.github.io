import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";

test("the removed ForMom page is not generated", async () => {
    const files = await readdir(new URL("../dist/", import.meta.url), { recursive: true });
    assert.ok(!files.some((file) => file === "ForMom" || file.startsWith("ForMom/")));
});

test("projects form one newest-first list", async () => {
    const html = await readFile(new URL("../dist/projects.html", import.meta.url), "utf8");
    assert.doesNotMatch(html, /Favorites|Other Projects/);
    assert.equal([...html.matchAll(/class="project-section"/g)].length, 1);
    const projects = [...html.matchAll(/class="project-title"[^>]*>([^<]+)<\/a>\s*<h4>([^<]+)<\/h4>/g)]
        .map(([, title, date]) => [title, date]);
    assert.deepEqual(projects, [
        ["Book Cover Ornament Generator", "December 2026"],
        ["DailyUpdate", "Spring 2022"],
        ["Drumz", "Fall 2021"],
        ["YouQR", "Spring 2021"],
        ["PySnake", "Fall 2020"],
        ["Maze Solver", "Fall 2020"],
        ["TicTacToe AI", "Fall 2020"],
        ["RayTracer", "Fall 2020"],
        ["Snowfall", "Fall 2020"],
        ["Route Finder", "Fall 2020"],
        ["PyTetris", "Summer 2020"],
        ["PyPong", "Summer 2020"],
        ["Anagram Solver", "Spring 2020"],
    ]);
});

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
        if (/<meta\b[^>]*http-equiv="refresh"/i.test(html)) continue;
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
