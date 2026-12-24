# Website

Astro builds every page, compiles SCSS, and copies static assets from `public/`.

```bash
npm ci
npm run dev
```

Open `http://localhost:4321/blog/`. Existing pages remain at `/`, `/projects.html`, and `/resume.html`.

## Editing the website

| What | Where |
| --- | --- |
| Home page | `src/pages/index.astro` |
| Projects | `src/pages/projects.astro` |
| Resume | `src/pages/resume.astro` |
| Site-wide navigation | `src/components/Header.astro` |
| Social footer links and styling | `src/components/Footer.astro` |
| Shared HTML shell, fonts, and metadata | `src/layouts/SiteLayout.astro` |
| Blog layout and styling | `src/layouts/BlogLayout.astro` |
| Shared and page-specific styles | `src/styles/` |
| Images and other unchanged assets | `public/` |

Astro compiles imported styles automatically; edit SCSS sources rather than generated CSS.
The `preserve` build format keeps existing `.html` page URLs and directory-style blog URLs.

## Writing posts

Create a folder `src/content/blog/<post-name>/` with an `index.md` or `index.mdx`.
Put the post's images and other files in `<post-name>/assets/` and reference them
relatively (e.g. `./assets/diagram.png`).
A pre-commit hook (installed by `npm install`) compresses images over 200 KB; run `npm run compress-images` to do it manually. `npm test` (and CI) fails if any post image is larger. The folder name is the old-style URL id.

```yaml
---
title: "Post title"
description: "A short summary."
date: 2026-11-08
draft: true
---
```

The frontmatter date and title determine the URL:
`title: "Post title"` with `date: 2026-11-08` becomes `/blog/2026/11/08/post-title/`.
Dates use UTC; titles become lowercase, hyphenated slugs with accents normalized
and punctuation removed. Posts must have distinct URLs.
The `/blog/` listing links to these dated URLs. Old folder-name URLs such as
`/blog/my-post/` redirect to the dated post while that folder name is retained.
Static hosting uses an HTML redirect page rather than an HTTP 301 response.
Changing a published title or date also changes its dated URL; previous dated
URLs are not automatically retained.
Set `draft: false` or omit it to publish. Drafts are excluded from both the listing and generated pages.

MDX posts can import Astro components from `src/components/`. See `interactive-diagrams.mdx` and `InteractiveVector.astro` for a working JavaScript/SVG example. Only trusted authors should supply executable components.

## Deployment

```bash
npm run check
npm run build
npm test
npm run preview
```

Pushing to `master` deploys the Astro site to both GitHub Pages and Azure. Both workflows install locked dependencies, check, build, and test the site before publishing `dist/`.
GitHub Pages uses GitHub Actions rather than branch-based Jekyll publishing. Azure uploads the existing build without running Oryx a second time.
Do not edit generated files in `dist/`.

Footer SVGs are from [Bootstrap Icons 1.13.1](https://github.com/twbs/icons/tree/v1.13.1), under the [MIT license](public/licenses/bootstrap-icons.txt).
