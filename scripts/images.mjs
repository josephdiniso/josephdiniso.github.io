import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import sharp from "sharp";

export const MAX_BYTES = 200 * 1024;
const MAX_DIMENSION = 1600;
const ROOT = new URL("../src/content/blog/", import.meta.url).pathname;

export async function findImages(dir = ROOT) {
    const found = [];
    for (const entry of await readdir(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) found.push(...await findImages(path));
        else if (/\.(png|jpe?g)$/i.test(entry.name)) found.push(path);
    }
    return found;
}

async function compress(path) {
    const image = sharp(await readFile(path)).rotate()
        .resize(MAX_DIMENSION, MAX_DIMENSION, { fit: "inside", withoutEnlargement: true });
    if (extname(path).toLowerCase() === ".png") {
        return image.clone().png({ palette: true, quality: 80, effort: 10 }).toBuffer();
    }
    let output;
    for (const quality of [80, 70, 60, 50]) {
        output = await image.clone().jpeg({ quality, mozjpeg: true }).toBuffer();
        if (output.length <= MAX_BYTES) break;
    }
    return output;
}

if (import.meta.url === `file://${process.argv[1]}`) {
    for (const path of await findImages()) {
        const before = (await stat(path)).size;
        if (before <= MAX_BYTES) continue;
        const output = await compress(path);
        if (output.length < before) {
            await writeFile(path, output);
            console.log(`${path}: ${before} -> ${output.length} bytes`);
        }
    }
}
