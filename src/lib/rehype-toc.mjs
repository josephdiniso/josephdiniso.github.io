import GithubSlugger from "github-slugger";
import katex from "katex";

const escape = (text) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);
const isMath = (node) => node.tagName === "code" && String(node.properties?.className).includes("math-");
const textOf = (node) => node.type === "text" ? node.value : (node.children ?? []).map(textOf).join("");

function label(node, out = { text: "", html: "" }) {
    for (const child of node.children) {
        if (child.type === "text") {
            out.text += child.value;
            out.html += escape(child.value);
        } else if (child.type === "element" && isMath(child)) {
            const tex = textOf(child);
            out.text += tex;
            out.html += katex.renderToString(tex, { throwOnError: false });
        } else if (child.type === "element") {
            label(child, out);
        }
    }
    return out;
}

// Runs before rehype-katex so heading ids and table of contents labels use the math source.
export function rehypeToc() {
    return (tree, file) => {
        const slugger = new GithubSlugger();
        const toc = [];
        const visit = (node) => {
            if (node.type === "element" && /^h[1-6]$/.test(node.tagName)) {
                const { text, html } = label(node);
                node.properties.id ??= slugger.slug(text);
                toc.push({ depth: Number(node.tagName[1]), id: node.properties.id, html });
                return;
            }
            node.children?.forEach(visit);
        };
        visit(tree);
        file.data.astro ??= {};
        file.data.astro.frontmatter ??= {};
        file.data.astro.frontmatter.toc = toc;
    };
}
