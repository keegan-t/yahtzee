import { CATEGORIES, UPPER_CATEGORIES, YAHTZEE_BONUS_POINTS } from "../engine/constants";
import { calculateTotals } from "../engine/scoring";
import type { GameState } from "../engine/types";

const W = 620;
const TITLE_MARGIN = 60;
const TITLE_FONT_SIZE = 72;
const HEADER_H = TITLE_MARGIN * 2 + TITLE_FONT_SIZE;
const GAP = 60;
const PANEL_MARGIN = 60;
const ROW_H = 35;
const HDR_ROW_H = 32;
const TOT_ROW_H = 32;
const PANEL_TOP = 10;
const PANEL_BOT = 12;
const FONT_SIZE = 18;

// 13 categories + Joker + Upper Sum + Bonus = 16 data rows
const PANEL_H = PANEL_TOP + HDR_ROW_H + 16 * ROW_H + TOT_ROW_H + PANEL_BOT;
const CANVAS_H = HEADER_H + PANEL_H + GAP;

const PIP_MAP: Record<number, number[]> = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
};

function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

function drawDie(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, rotDeg: number, value: number): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((rotDeg * Math.PI) / 180);

    const half = size / 2;
    const corner = size * 0.16;

    ctx.shadowColor = "rgba(0,0,0,0.28)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    rrect(ctx, -half, -half, size, size, corner);
    ctx.fillStyle = "#fbfbf8";
    ctx.fill();

    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = "#d6d8d0";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const pips = PIP_MAP[value] ?? [];
    const pipR = size * 0.102; // matches CSS: 6.33px pip radius in a 62px face
    const step = size * 0.285; // matches CSS: 17.67px center-to-center step
    ctx.fillStyle = "#101010";
    for (let i = 0; i < 9; i++) {
        if (!pips.includes(i)) continue;
        ctx.beginPath();
        ctx.arc((i % 3 - 1) * step, (Math.floor(i / 3) - 1) * step, pipR, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();
}

// Dice 2-6 scattered near the title
const DICE_CONFIGS = [
    { value: 2, x: 118, y: 42, rot: -26 },
    { value: 3, x: W - 98, y: 48, rot: 19 },
    { value: 4, x: 52, y: HEADER_H - 94, rot: 7 },
    { value: 5, x: W - 58, y: HEADER_H - 48, rot: -14 },
    { value: 6, x: 131, y: HEADER_H - 52, rot: 28 },
];

export function buildShareCanvas(state: GameState): HTMLCanvasElement {
    const human = state.players[0];
    const bot = state.players[1];
    const humanTotals = calculateTotals(human);
    const botTotals = calculateTotals(bot);

    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = CANVAS_H;
    const ctx = canvas.getContext("2d")!;

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    grad.addColorStop(0, "#1b8b56");
    grad.addColorStop(0.55, "#11653e");
    grad.addColorStop(1, "#0b4f31");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, CANVAS_H);

    const hl = ctx.createRadialGradient(W * 0.22, CANVAS_H * 0.08, 0, W * 0.22, CANVAS_H * 0.08, W * 0.5);
    hl.addColorStop(0, "rgba(255,255,255,0.12)");
    hl.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = hl;
    ctx.fillRect(0, 0, W, CANVAS_H);

    // Decorative dice
    for (const d of DICE_CONFIGS) drawDie(ctx, d.x, d.y, 62, d.rot, d.value);

    // YAHTZEE title
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.font = `bold ${TITLE_FONT_SIZE}px "Trebuchet MS", Tahoma, sans-serif`;
    const tm = ctx.measureText("YAHTZEE");
    const titleY = (HEADER_H - tm.actualBoundingBoxAscent - tm.actualBoundingBoxDescent) / 2 + tm.actualBoundingBoxAscent;
    ctx.shadowColor = "rgba(0,0,0,0.4)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = "#ffffff";
    ctx.fillText("YAHTZEE", W / 2, titleY);
    ctx.restore();

    // Scoresheet panel
    const px = PANEL_MARGIN;
    const py = HEADER_H;
    const pw = W - PANEL_MARGIN * 2;

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.22)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    rrect(ctx, px, py, pw, PANEL_H, 14);
    ctx.fillStyle = "rgba(248,250,252,0.97)";
    ctx.fill();
    ctx.restore();

    // Column geometry
    const c0 = px;
    const cw = [pw * 0.52, pw * 0.24, pw * 0.24];
    const c1 = c0 + cw[0];
    const c2 = c1 + cw[1];

    let ry = py + PANEL_TOP;

    // Table header
    const humanWon = state.winner === "human";
    const botWon = state.winner === "bot";
    ctx.save();
    ctx.font = `bold 20px \"Trebuchet MS\", Tahoma, sans-serif`;
    ctx.fillStyle = "#1f2937";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText("Category", c0 + 12, ry + HDR_ROW_H / 2);
    ctx.textAlign = "center";
    ctx.fillText(humanWon ? "You 👑" : "You", c1 + cw[1] / 2, ry + HDR_ROW_H / 2);
    ctx.fillText(botWon ? "Bot 👑" : "Bot", c2 + cw[2] / 2, ry + HDR_ROW_H / 2);
    ctx.restore();
    ry += HDR_ROW_H;

    const humanUpperStarted = UPPER_CATEGORIES.some(cat => human.scoreSheet[cat] !== null);
    const botUpperStarted = UPPER_CATEGORIES.some(cat => bot.scoreSheet[cat] !== null);

    type RowStyle = "normal" | "summary-start" | "summary-end" | "total";

    // Drawing lines after fills
    const lines1px: number[] = [];
    const lines2px: number[] = [];

    lines1px.push(ry);

    function drawRow(label: string, hVal: string, bVal: string, style: RowStyle = "normal"): void {
        const h = style === "total" ? TOT_ROW_H : ROW_H;
        const isSummary = style === "summary-start" || style === "summary-end";
        const isTotal = style === "total";
        const accentBg = "#f3f4f6";
        const labelBg = (isSummary || isTotal) ? accentBg : "#f8fafc";
        const scoreBg = (isSummary || isTotal) ? accentBg : "#ffffff";

        // Per-column backgrounds
        ctx.fillStyle = labelBg;
        ctx.fillRect(c0, ry, cw[0], h);
        ctx.fillStyle = scoreBg;
        ctx.fillRect(c1, ry, cw[1], h);
        ctx.fillRect(c2, ry, cw[2], h);

        // Schedule borders - drawn after all fills
        if (style === "summary-start" || style === "total") lines2px.push(ry);
        if (style === "summary-end") lines2px.push(ry + h);
        lines1px.push(ry + h);

        const cy = ry + h / 2;
        ctx.save();
        ctx.textBaseline = "middle";

        const labelWeight = isTotal ? "800" : isSummary ? "700" : "600";
        ctx.font = `${labelWeight} ${FONT_SIZE}px "Trebuchet MS", Tahoma, sans-serif`;
        ctx.fillStyle = "#475569";
        ctx.textAlign = "left";
        ctx.fillText(label, c0 + 12, cy);

        const scoreWeight = isTotal ? "800" : "700";
        ctx.font = `${scoreWeight} ${FONT_SIZE}px "Trebuchet MS", Tahoma, sans-serif`;
        ctx.textAlign = "center";
        ctx.fillStyle = hVal !== "-" ? "#1f2937" : "#cbd5e1";
        ctx.fillText(hVal, c1 + cw[1] / 2, cy);
        ctx.fillStyle = bVal !== "-" ? "#475569" : "#cbd5e1";
        ctx.fillText(bVal, c2 + cw[2] / 2, cy);

        ctx.restore();
        ry += h;
    }

    for (const cat of CATEGORIES) {
        const hv = human.scoreSheet[cat.id];
        const bv = bot.scoreSheet[cat.id];
        drawRow(cat.label, hv !== null ? String(hv) : "-", bv !== null ? String(bv) : "-");

        if (cat.id === "yahtzee") {
            const hBonus = human.yahtzeeBonusCount * YAHTZEE_BONUS_POINTS;
            const bBonus = bot.yahtzeeBonusCount * YAHTZEE_BONUS_POINTS;
            drawRow(
                "Joker Bonus",
                hBonus > 0 ? `+${hBonus}` : "-",
                bBonus > 0 ? `+${bBonus}` : "-",
            );
        }

        if (cat.id === "sixes") {
            drawRow(
                "Upper Sum",
                humanUpperStarted ? String(humanTotals.upperSubtotal) : "-",
                botUpperStarted ? String(botTotals.upperSubtotal) : "-",
                "summary-start"
            );
            drawRow(
                "Bonus",
                humanUpperStarted ? String(humanTotals.upperBonus) : "0",
                botUpperStarted ? String(botTotals.upperBonus) : "0",
                "summary-end"
            );
        }
    }

    drawRow(
        "Total Score",
        String(humanTotals.grandTotal),
        String(botTotals.grandTotal),
        "total"
    );

    // Paint all lines on top of fills
    ctx.beginPath();
    for (const y of lines1px) {
        ctx.moveTo(px, y);
        ctx.lineTo(px + pw, y);
    }
    ctx.strokeStyle = "#ccd3dd";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    for (const y of lines2px) {
        ctx.moveTo(px, y);
        ctx.lineTo(px + pw, y);
    }
    ctx.strokeStyle = "#ccd3dd";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Vertical column dividers on top of fills
    ctx.beginPath();
    ctx.moveTo(c1, py + 6);
    ctx.lineTo(c1, py + PANEL_H - 6);
    ctx.moveTo(c2, py + 6);
    ctx.lineTo(c2, py + PANEL_H - 6);
    ctx.strokeStyle = "#e3e7ee";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Panel border
    rrect(ctx, px, py, pw, PANEL_H, 14);
    ctx.strokeStyle = "#d5dbe3";
    ctx.lineWidth = 1;
    ctx.stroke();

    return canvas;
}

export async function renderShareImage(state: GameState): Promise<void> {
    const canvas = buildShareCanvas(state);
    await new Promise<void>((resolve, reject) => {
        canvas.toBlob(async (blob) => {
            if (!blob) {
                reject(new Error("toBlob failed"));
                return;
            }
            try {
                await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
                resolve();
            } catch (err) {
                reject(err);
            }
        }, "image/png");
    });
}
