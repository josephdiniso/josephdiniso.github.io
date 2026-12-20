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
