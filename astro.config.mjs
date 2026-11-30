import { defineConfig } from "astro/config";
import mdx from "@astrojs/mdx";

export default defineConfig({
    site: "https://josephdiniso.github.io",
    build: { format: "preserve" },
    devToolbar: { enabled: false },
    integrations: [mdx()],
});
