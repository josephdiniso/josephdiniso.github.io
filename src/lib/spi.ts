import { hex, toBits } from "./i2c";

type Level = 0 | 1;
type Line = "sram" | "display" | "dc";

interface Field {
    label: string;
    caption: string;
    sram: Level;
    display: Level;
    dc: Level;
    copi?: number;
    cipo?: number;
}

export interface Transaction {
    title: string;
    fields: Field[];
}

const select = (sram: Level, display: Level, dc: Level, caption: string): Field =>
    ({ label: "CS", caption, sram, display, dc });

const byte = (sram: Level, display: Level, dc: Level, copi: number, cipo: number | undefined, caption: string): Field =>
    ({ label: cipo === undefined ? hex(copi) : `${hex(copi)} out, ${hex(cipo)} in`, caption, sram, display, dc, copi, cipo });

export const legend = [
    { swatch: "controller", text: "ESP32 drives COPI" },
    { swatch: "target", text: "SRAM drives CIPO" },
    { swatch: "idle", text: "Not driven" },
    { swatch: "shaded", text: "SCLK high: bits are read as it rises" },
];

export const transactions: Record<string, Transaction> = {
    command: {
        title: "Send a command to the display",
        fields: [
            select(1, 0, 0, "The ESP32 pulls D/C low to mark the next byte as a command, then pulls the display's CS low. The SRAM's CS stays high, so it ignores everything that follows."),
            byte(1, 0, 0, 0x00, undefined, "The ESP32 sends 0x00, the UC8253's panel setting command, on COPI. Each bit is set while SCLK is low and read when SCLK rises (SPI mode 0)."),
            byte(1, 0, 1, 0xdf, undefined, "The ESP32 raises D/C to mark data and sends 0xDF, the first panel setting byte Adafruit's driver uses for this 3.7-inch display."),
            byte(1, 0, 1, 0x8d, undefined, "Then the second byte, 0x8D. There are no addresses or acknowledgements; the clock just keeps going."),
            select(1, 1, 1, "The ESP32 raises CS, ending the transaction. The display only listens, so nothing ever drove CIPO."),
        ],
    },
    copy: {
        title: "Copy a frame from SRAM to the display",
        fields: [
            select(0, 1, 1, "The ESP32 pulls the Feather Friend SRAM's CS low."),
            byte(0, 1, 1, 0x03, undefined, "It sends 0x03, the 23K256 SRAM's READ instruction. The SRAM isn't sending yet, so nothing drives CIPO."),
            byte(0, 1, 1, 0x00, undefined, "Next comes the 16-bit start address, high byte first: 0x00..."),
            byte(0, 1, 1, 0x00, undefined, "...then 0x00. From now on, the SRAM sends the next stored byte for every 8 clocks."),
            select(0, 0, 0, "Without releasing the SRAM, the ESP32 pulls D/C low and selects the display. Both devices now listen to the same clock."),
            byte(0, 0, 0, 0x10, 0xf0, "Full duplex: the ESP32 sends 0x10 (the display's write RAM command) on COPI while the SRAM sends the frame's first byte (an example 0xF0) on CIPO."),
            byte(0, 0, 1, 0xf0, 0x3c, "The ESP32 raises D/C and passes 0xF0 straight to the display while receiving the next byte, 0x3C. The SRAM ignores COPI while it reads out."),
            select(1, 1, 1, "This repeats for the whole frame, 12,480 bytes for 416x240 pixels. Then the ESP32 raises both CS lines."),
        ],
    },
};

const WIDTH = 800;
const T0 = 84;
const SWING = 22;
const HEIGHT = 276;
const rows = { sram: 20, display: 56, dc: 92, sclk: 128, copi: 164, cipo: 208 };
const names = { sram: "SRAM CS", display: "Display CS", dc: "D/C", sclk: "SCLK", copi: "COPI", cipo: "CIPO" };
const colors = { copi: "var(--accent)", cipo: "var(--chart-highlight)" };
const y = (row: keyof typeof rows, level: number) => rows[row] + (level ? 0 : SWING);
const mid = (row: keyof typeof rows) => rows[row] + SWING / 2;

export function renderWaveform(id: string, active: number) {
    const transaction = transactions[id];
    const { fields } = transaction;
    const W = (WIDTH - T0) / fields.reduce((units, { copi }) => units + (copi === undefined ? 1.5 : 8), 0.5);
    const SHORT = 1.5 * W;
    const lines: Record<Line, string> = { sram: "", display: "", dc: "" };
    const levels: Record<Line, Level> = { sram: 1, display: 1, dc: 1 };
    const last: Record<"copi" | "cipo", number | undefined> = { copi: undefined, cipo: undefined };
    const shades: string[] = [];
    const bands: string[] = [];
    const data: string[] = [];
    const labels: string[] = [];
    let sclk = `M${T0} ${y("sclk", 0)}`;
    let x = T0;

    for (const line of Object.keys(lines) as Line[]) lines[line] = `M${T0} ${y(line, 1)}`;

    fields.forEach((field, index) => {
        const short = field.copi === undefined;
        const end = x + (short ? SHORT : 8 * W);
        for (const line of Object.keys(lines) as Line[]) {
            if (field[line] === levels[line]) continue;
            const at = x + (short ? (line === "dc" ? 0.4 : 0.9) : 0.05) * W;
            lines[line] += `H${at}V${y(line, field[line])}`;
            levels[line] = field[line];
        }
        if (!short) {
            for (let i = 0; i < 8; i++) {
                const bit = x + i * W;
                sclk += `H${bit + W / 2}V${y("sclk", 1)}H${bit + W}V${y("sclk", 0)}`;
                shades.push(`<rect x="${bit + W / 2}" y="${rows.sclk - 4}" width="${W / 2}" height="${rows.cipo + SWING - rows.sclk + 8}" fill="var(--accent)" opacity="0.07" />`);
            }
        }
        for (const row of ["copi", "cipo"] as const) {
            const value = field[row];
            const from = last[row] === undefined ? mid(row) : y(row, last[row]!);
            if (value === undefined) {
                data.push(`<path d="M${x} ${from}V${mid(row)}H${end}" fill="none" stroke="var(--text-secondary)" stroke-width="1.5" stroke-dasharray="3 3" />`);
                last[row] = undefined;
                continue;
            }
            let d = `M${x} ${from}`;
            toBits(value, 8).forEach((bit, i) => {
                d += `H${x + i * W + 0.15 * W}V${y(row, bit)}`;
                labels.push(`<text x="${x + i * W + 0.75 * W}" y="${rows[row] + SWING + 12}" font-size="10" text-anchor="middle" fill="var(--text-secondary)">${bit}</text>`);
                last[row] = bit;
            });
            data.push(`<path d="${d}H${end}" fill="none" stroke="${colors[row]}" stroke-width="2" />`);
        }
        const isActive = index === active;
        bands.push(`<rect class="${isActive ? "active" : ""}" x="${x}" y="12" width="${end - x}" height="${HEIGHT - 16}" fill="var(--accent)" opacity="${isActive ? 0.16 : 0}" />`);
        labels.push(`<path d="M${x + 2} 246V250H${end - 2}V246" fill="none" stroke="var(--border)" />`);
        labels.push(`<text x="${(x + end) / 2}" y="264" font-size="11" text-anchor="middle" fill="var(--text-primary)" font-weight="${isActive ? 700 : 400}">${field.label}</text>`);
        x = end;
    });

    const rowLabels = (Object.keys(rows) as (keyof typeof rows)[])
        .map((row) => `<text x="8" y="${mid(row) + 4}" font-size="12" fill="var(--text-primary)">${names[row]}</text>`);
    const control = [...Object.values(lines), sclk]
        .map((d) => `<path d="${d}H${WIDTH}" fill="none" stroke="var(--text-secondary)" stroke-width="2" />`);
    const label = `SPI waveform for this transaction: ${transaction.title}. Step ${active + 1} of ${fields.length}: ${fields[active].label}.`;
    return `<svg width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${label}">`
        + bands.join("") + shades.join("") + rowLabels.join("") + control.join("") + data.join("") + labels.join("")
        + "</svg>";
}
