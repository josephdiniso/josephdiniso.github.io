import type { CollectionEntry } from "astro:content";

export function getBlogPostPath(post: Pick<CollectionEntry<"blog">, "data">) {
    const slug = post.data.title.normalize("NFKD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
    if (!slug) throw new Error(`Blog title needs a URL slug: "${post.data.title}"`);

    const date = post.data.date.toISOString().slice(0, 10).replaceAll("-", "/");
    return `/blog/${date}/${slug}/`;
}

export function getReadingMinutes(body = "") {
    const text = body
        .replace(/^---[\s\S]*?---/, "")
        .replace(/```[\s\S]*?```/g, " ")
        .replace(/\$\$[\s\S]*?\$\$/g, " ")
        .replace(/^(import|export)\s.*$/gm, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/\[\^[^\]]+\]/g, " ");
    const words = text.match(/[\p{L}\p{N}'’-]+/gu)?.length ?? 0;
    return Math.max(1, Math.ceil(words / 220));
}
