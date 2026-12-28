export type Driver = "controller" | "target";

export interface Field {
    label: string;
    bits: number[];
    driver: Driver;
    caption: string;
}

export interface Transaction {
    title: string;
    fields: Field[];
}

export const hex = (value: number) => `0x${value.toString(16).toUpperCase().padStart(2, "0")}`;

export const toBits = (value: number, width: number) =>
    Array.from({ length: width }, (_, i) => (value >> (width - 1 - i)) & 1);

const field = (label: string, bits: number[], driver: Driver, caption: string): Field =>
    ({ label, bits, driver, caption });

const byte = (value: number, driver: Driver, caption: string) =>
    field(hex(value), toBits(value, 8), driver, caption);

const start = field("START", [], "controller",
    "START: while SCL is high, the controller pulls SDA low. Every target on the bus starts listening for an address.");

const stop = field("STOP", [], "controller",
    "STOP: while SCL is high, the controller releases SDA high. The bus is free again.");

const header = (name: string, other: string, address: number, read: boolean) => [
    field(`Address ${hex(address)}`, toBits(address, 7), "controller",
        `The controller sends the 7-bit address ${hex(address)} (${address.toString(2).padStart(7, "0")}), most significant bit first. SDA only changes while SCL is low; every target reads each bit while SCL is high (shaded).`),
    field(read ? "R" : "W", [read ? 1 : 0], "controller", read
        ? "Read bit (1): the target will send data back while the controller keeps driving the clock."
        : "Write bit (0): the controller will send data to the target."),
    field("ACK", [0], "target",
        `The ${name} recognizes its address and pulls SDA low to acknowledge. The ${other} ignores the rest of this transaction.`),
];

export const legend = [
    { swatch: "controller", text: "Controller drives SDA" },
    { swatch: "target", text: "Target drives SDA" },
    { swatch: "shaded", text: "SCL high: targets read SDA" },
];

export const transactions: Record<string, Transaction> = {
    scd41: {
        title: "Send a command to the SCD-41",
        fields: [
            start,
            ...header("SCD-41", "PMSA003I", 0x62, false),
            byte(0x21, "controller", "The controller sends 0x21, the first byte of the SCD-41's measure_single_shot command (0x219D)."),
            field("ACK", [0], "target", "The SCD-41 pulls SDA low to acknowledge the byte."),
            byte(0x9d, "controller", "The controller sends 0x9D, the command's second byte."),
            field("ACK", [0], "target", "The SCD-41 acknowledges again and starts a measurement, which is ready about 5 seconds later."),
            stop,
        ],
    },
    pmsa003i: {
        title: "Read from the PMSA003I",
        fields: [
            start,
            ...header("PMSA003I", "SCD-41", 0x12, true),
            byte(0x42, "target", "The PMSA003I sends 0x42, the first fixed start character of its 32-byte data frame. The target drives SDA, but the controller still drives SCL."),
            field("ACK", [0], "controller", "The controller pulls SDA low to acknowledge the byte and ask for another."),
            byte(0x4d, "target", "The PMSA003I sends 0x4D, the second start character."),
            field("NACK", [1], "controller", "The controller leaves SDA high (NACK) to say it's done reading. A real read continues through all 32 bytes."),
            stop,
        ],
    },
};

const W = 26;
const T0 = 44;
const SCL_HIGH = 30;
const SCL_LOW = 56;
const SDA_HIGH = 84;
const SDA_LOW = 110;
const HEIGHT = 162;
const colors: Record<Driver, string> = { controller: "var(--accent)", target: "var(--chart-highlight)" };
const sdaY = (bit: number) => (bit ? SDA_HIGH : SDA_LOW);

export function renderWaveform(id: string, active: number) {
    const transaction = transactions[id];
    const { fields } = transaction;
    const bitCount = fields.reduce((count, { bits }) => count + bits.length, 0);
    const width = T0 + (bitCount + 2.5) * W;
    const shades: string[] = [];
    const bands: string[] = [];
    const segments: string[] = [];
    const labels: string[] = [];
    let scl = `M${T0} ${SCL_HIGH}`;
    let x = T0;
    let level = 1;

    const shade = (from: number, to: number) =>
        shades.push(`<rect x="${from}" y="22" width="${to - from}" height="96" fill="var(--accent)" opacity="0.07" />`);

    fields.forEach((item, index) => {
        const x1 = x;
        let sda = `M${x} ${sdaY(level)}`;
        if (item.bits.length === 0 && index === 0) {
            shade(x, x + W);
            sda += `H${x + W / 2}V${SDA_LOW}H${x + W}`;
            scl += `H${x + W}V${SCL_LOW}`;
            level = 0;
            x += W;
        } else if (item.bits.length === 0) {
            shade(x + W / 2, x + 1.5 * W);
            sda += `H${x + 0.15 * W}V${SDA_LOW}H${x + 0.75 * W}V${SDA_HIGH}H${x + 1.5 * W}`;
            scl += `H${x + W / 2}V${SCL_HIGH}H${x + 1.5 * W}`;
            level = 1;
            x += 1.5 * W;
        } else {
            for (const bit of item.bits) {
                shade(x + W / 2, x + W);
                sda += `H${x + 0.15 * W}V${sdaY(bit)}H${x + W}`;
                scl += `H${x + W / 2}V${SCL_HIGH}H${x + W}V${SCL_LOW}`;
                labels.push(`<text x="${x + 0.75 * W}" y="128" font-size="11" text-anchor="middle" fill="var(--text-secondary)">${bit}</text>`);
                level = bit;
                x += W;
            }
        }
        const isActive = index === active;
        bands.push(`<rect class="${isActive ? "active" : ""}" x="${x1}" y="16" width="${x - x1}" height="${HEIGHT - 20}" fill="var(--accent)" opacity="${isActive ? 0.16 : 0}" />`);
        segments.push(`<path d="${sda}" fill="none" stroke="${colors[item.driver]}" stroke-width="2" />`);
        labels.push(`<path d="M${x1 + 2} 136V140H${x - 2}V136" fill="none" stroke="var(--border)" />`);
        labels.push(`<text x="${(x1 + x) / 2}" y="154" font-size="11" text-anchor="middle" fill="var(--text-primary)" font-weight="${isActive ? 700 : 400}">${item.label}</text>`);
    });

    const label = `I2C waveform for this transaction: ${transaction.title}. Step ${active + 1} of ${fields.length}: ${fields[active].label}.`;
    return `<svg width="${width}" height="${HEIGHT}" viewBox="0 0 ${width} ${HEIGHT}" role="img" aria-label="${label}">`
        + bands.join("") + shades.join("")
        + `<text x="8" y="${(SCL_HIGH + SCL_LOW) / 2 + 4}" font-size="12" fill="var(--text-primary)">SCL</text>`
        + `<text x="8" y="${(SDA_HIGH + SDA_LOW) / 2 + 4}" font-size="12" fill="var(--text-primary)">SDA</text>`
        + `<path d="${scl}" fill="none" stroke="var(--text-secondary)" stroke-width="2" />`
        + segments.join("") + labels.join("")
        + "</svg>";
}
