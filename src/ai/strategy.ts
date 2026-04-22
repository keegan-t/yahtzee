import { MAX_ROLLS_PER_TURN } from "../engine/constants";
import { getPotentialScore } from "../engine/game";
import { isYahtzeeRoll } from "../engine/scoring";
import type { CategoryId, DieValue, Difficulty, GameState } from "../engine/types";

import { keeganStrategy } from "./keegan";
import { maxStrategy } from "./max";

export type BotAction =
    | { type: "roll"; hold: boolean[] }
    | { type: "score"; category: CategoryId }

export type BotStrategy = (state: GameState, available: CategoryId[]) => BotAction | Promise<BotAction>

// === Helpers ===

function countValues(dice: DieValue[]): Map<DieValue, number> {
    const counts = new Map<DieValue, number>();
    for (const die of dice) {
        counts.set(die, (counts.get(die) ?? 0) + 1);
    }
    return counts;
}

// Tiebreakers
const CAT_PRIORITY: Record<CategoryId, number> = {
    yahtzee: 13, largeStraight: 12, smallStraight: 11, fourKind: 10,
    fullHouse: 9, threeKind: 8, sixes: 7, fives: 6, fours: 5,
    threes: 4, twos: 3, ones: 2, chance: 1,
};

function bestCategory(state: GameState, available: CategoryId[]): CategoryId {
    return [...available].sort((a, b) => {
        const diff = getPotentialScore(state, b) - getPotentialScore(state, a);
        return diff !== 0 ? diff : (CAT_PRIORITY[b] ?? 0) - (CAT_PRIORITY[a] ?? 0);
    })[0];
}

// === Built-in Strategies ===

const beginnerStrategy: BotStrategy = (state, available) => {
    // Roll once (mandatory roll handled by chooseBotAction), then greedily score
    return { type: "score", category: bestCategory(state, available) };
};

const advancedStrategy: BotStrategy = (state, available) => {
    const dice = state.dice as DieValue[];
    const { rollsLeft } = state;

    if (isYahtzeeRoll(dice) || rollsLeft === 0) {
        return { type: "score", category: bestCategory(state, available) };
    }

    const counts = countValues(dice);
    const topCount = Math.max(...counts.values());

    // Score immediately on excellent hands
    const uniqueSorted = [...new Set(dice)].sort((a, b) => a - b);
    const hasLargeStraight = uniqueSorted.join("") === "12345" || uniqueSorted.join("") === "23456";
    if (hasLargeStraight || topCount >= 4) {
        return { type: "score", category: bestCategory(state, available) };
    }

    // Triple + pair = full house - score it now
    const hasPair = [...counts.values()].some(c => c === 2);
    const hasTriple = [...counts.values()].some(c => c === 3);
    if (hasTriple && hasPair && available.includes("fullHouse")) {
        return { type: "score", category: "fullHouse" };
    }

    // Hold a triple and fish for four of a kind / yahtzee
    if (hasTriple) {
        const triple = ([...counts.entries()].find(([, c]) => c >= 3)!)[0];
        return { type: "roll", hold: dice.map(d => d === triple) };
    }

    // Hold 4 consecutive unique values and fish for the large straight
    const needsStraight = available.includes("largeStraight") || available.includes("smallStraight");
    if (needsStraight) {
        for (let i = 0; i <= uniqueSorted.length - 4; i++) {
            const run = uniqueSorted.slice(i, i + 4);
            if (run[3] - run[0] === 3) {
                const runSet = new Set(run);
                const hold = Array(5).fill(false);
                const used = new Set<number>();
                for (let j = 0; j < 5; j++) {
                    if (runSet.has(dice[j]) && !used.has(dice[j])) {
                        hold[j] = true;
                        used.add(dice[j]);
                    }
                }
                return { type: "roll", hold };
            }
        }
    }

    // Hold the highest value pair (better upper section coverage)
    if (hasPair) {
        const target = Math.max(
            ...([...counts.entries()].filter(([, c]) => c >= 2).map(([v]) => v))
        ) as DieValue;
        return { type: "roll", hold: dice.map(d => d === target) };
    }

    // No pattern: hold the highest die (maximizes upper section scoring)
    const maxVal = Math.max(...dice) as DieValue;
    return { type: "roll", hold: dice.map(d => d === maxVal) };
};

export const STRATEGIES: Record<Difficulty, BotStrategy> = {
    beginner: beginnerStrategy,
    advanced: advancedStrategy,
    keegan: keeganStrategy,
    max: maxStrategy,
};

// === Public API ===

export async function chooseBotAction(state: GameState, available: CategoryId[], difficulty: Difficulty): Promise<BotAction> {
    if (state.rollsLeft === MAX_ROLLS_PER_TURN) {
        return { type: "roll", hold: Array<boolean>(state.dice.length).fill(false) };
    }
    return STRATEGIES[difficulty](state, available);
}
