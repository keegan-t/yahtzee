import { calculateUpperProgress } from "../engine/scoring";
import { getPotentialScore } from "../engine/game";
import type { BotStrategy } from "./strategy";
import type { CategoryId, DieValue } from "../engine/types";

const CAT_FIELDS: Record<CategoryId, string> = {
    ones: "Pat1",
    twos: "Pat2",
    threes: "Pat3",
    fours: "Pat4",
    fives: "Pat5",
    sixes: "Pat6",
    threeKind: "PatT",
    fourKind: "PatF",
    fullHouse: "PatH",
    smallStraight: "PatS",
    largeStraight: "PatL",
    yahtzee: "PatY",
    chance: "PatC",
};

// JS variable names in the onclick handlers -> CategoryId
const JS_VAR_TO_CAT: Record<string, CategoryId> = {
    "1": "ones", "2": "twos", "3": "threes", "4": "fours",
    "5": "fives", "6": "sixes",
    "T": "threeKind", "F": "fourKind", "H": "fullHouse",
    "S": "smallStraight", "L": "largeStraight", "Y": "yahtzee", "C": "chance",
};

async function queryOsyp(params: Record<string, string>): Promise<string> {
    const res = await fetch("/api/osyp", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(params).toString(),
    });
    if (!res.ok) throw new Error(`osyp ${res.status}`);
    return res.text();
}

// First KeepEm(...) in the HTML = top hold recommendation
function parseKeepEm(html: string): boolean[] | null {
    const m = html.match(/KeepEm\(([01]),([01]),([01]),([01]),([01])\)/);
    if (!m) return null;
    return [1, 2, 3, 4, 5].map(i => m[i] === "1");
}

// First pat[X].value=N in an onClick = top scoring recommendation
function parseScore(html: string, available: CategoryId[]): CategoryId | null {
    const m = html.match(/pat([1-6TFHSLYC])\.value=(\d+)/i);
    if (!m) return null;
    const cat = JS_VAR_TO_CAT[m[1].toUpperCase()];
    return cat && available.includes(cat) ? cat : null;
}

function greedyScore(state: Parameters<BotStrategy>[0], available: CategoryId[]): CategoryId {
    return [...available].sort(
        (a, b) => getPotentialScore(state, b) - getPotentialScore(state, a)
    )[0];
}

export const maxStrategy: BotStrategy = async (state, available) => {
    const player = state.players[state.activePlayerIndex];
    const sheet = player.scoreSheet;
    const dice = state.dice as DieValue[];
    const { rollsLeft } = state;

    const upperScore = Math.min(63, calculateUpperProgress(player).current);
    const turnNum = 14 - available.length;
    const rollIndex = 3 - rollsLeft;

    const params: Record<string, string> = {
        SID: "0",
        TurnIndex: `Turn #${turnNum}`,
        RollIndex: String(rollIndex),
        Dice1: String(dice[0]), Dice2: String(dice[1]), Dice3: String(dice[2]),
        Dice4: String(dice[3]), Dice5: String(dice[4]),
        Bonus: upperScore >= 63 ? "35" : "",
        UTotal: String(upperScore),
        ExtraYz: String(player.yahtzeeBonusCount * 100),
        Total: "",
        Submit: "Submit",
    };

    for (const [cat, field] of Object.entries(CAT_FIELDS) as [CategoryId, string][]) {
        const v = sheet[cat];
        params[field] = v !== null ? String(v) : "";
    }

    try {
        const html = await queryOsyp(params);

        if (rollsLeft > 0) {
            const hold = parseKeepEm(html);
            if (hold && !hold.every(Boolean)) {
                return { type: "roll", hold }; // Dice are already optimal, score now
            }
        }

        const cat = parseScore(html, available);
        if (cat) {
            return { type: "score", category: cat };
        }

        console.warn("[max] parse failed, falling back to greedy");
    } catch (err) {
        console.error("[max] API error:", err);
    }

    return { type: "score", category: greedyScore(state, available) };
};
