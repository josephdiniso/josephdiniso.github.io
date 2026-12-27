import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";
import { unified } from "@astrojs/markdown-remark";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { rehypeToc } from "./src/lib/rehype-toc.mjs";

export default defineConfig({
    site: "https://josephdiniso.github.io",
    build: { format: "preserve" },
    devToolbar: { enabled: false },
    markdown: {
        processor: unified({
            remarkPlugins: [remarkMath],
            rehypePlugins: [rehypeToc, rehypeKatex],
            remarkRehype: { footnoteLabel: "References", footnoteLabelProperties: {} },
        }),
    },
    integrations: [mdx()],
});
