import { UPPER_CATEGORIES, YAHTZEE_BONUS_POINTS } from "./constants";
import type { CategoryId, DieValue, PlayerState, ScoreTotals } from "./types";

function sumDice(dice: DieValue[]): number {
    return dice.reduce((total, value) => total + value, 0);
}

function getCounts(dice: DieValue[]): Map<DieValue, number> {
    const counts = new Map<DieValue, number>();
    for (const die of dice) {
        counts.set(die, (counts.get(die) ?? 0) + 1);
    }
    return counts;
}

function hasRun(values: number[], runLength: number): boolean {
    let streak = 1;
    for (let i = 1; i < values.length; i += 1) {
        if (values[i] === values[i - 1] + 1) {
            streak += 1;
            if (streak >= runLength) {
                return true;
            }
        } else {
            streak = 1;
        }
    }
    return false;
}

export function scoreCategory(category: CategoryId, dice: DieValue[]): number {
    return scoreCategoryWithJoker(category, dice, false);
}

export function isYahtzeeRoll(dice: DieValue[]): boolean {
    return dice.length > 0 && dice.every((die) => die === dice[0]);
}

export function getYahtzeeDieValue(dice: DieValue[]): DieValue | null {
    return isYahtzeeRoll(dice) ? dice[0] : null;
}

export function isYahtzeeBonusEligible(player: PlayerState, dice: DieValue[]): boolean {
    return player.scoreSheet.yahtzee === 50 && isYahtzeeRoll(dice);
}

export function scoreCategoryWithJoker(category: CategoryId, dice: DieValue[], jokerActive: boolean): number {
    const counts = getCounts(dice);
    const values = [...new Set(dice)].sort((a, b) => a - b);
    const total = sumDice(dice);

    switch (category) {
        case "ones":
        case "twos":
        case "threes":
        case "fours":
        case "fives":
        case "sixes": {
            const target = UPPER_CATEGORIES.indexOf(category) + 1;
            return dice.filter((value) => value === target).length * target;
        }
        case "threeKind": {
            return [...counts.values()].some((count) => count >= 3) ? total : 0;
        }
        case "fourKind": {
            return [...counts.values()].some((count) => count >= 4) ? total : 0;
        }
        case "fullHouse": {
            if (jokerActive) {
                return 25;
            }
            const sorted = [...counts.values()].sort((a, b) => a - b);
            return sorted.length === 2 && sorted[0] === 2 && sorted[1] === 3 ? 25 : 0;
        }
        case "smallStraight": {
            if (jokerActive) {
                return 30;
            }
            return hasRun(values, 4) ? 30 : 0;
        }
        case "largeStraight": {
            if (jokerActive) {
                return 40;
            }
            return hasRun(values, 5) ? 40 : 0;
        }
        case "yahtzee": {
            return [...counts.values()].some((count) => count === 5) ? 50 : 0;
        }
        case "chance": {
            return total;
        }
        default:
            return 0;
    }
}

export function calculateTotals(player: PlayerState): ScoreTotals {
    const upperSubtotal = UPPER_CATEGORIES.reduce((sum, category) => sum + (player.scoreSheet[category] ?? 0), 0);
    const upperBonus = upperSubtotal >= 63 ? 35 : 0;

    const lowerTotal = Object.entries(player.scoreSheet)
        .filter(([category]) => !UPPER_CATEGORIES.includes(category as CategoryId))
        .reduce((sum, [, value]) => sum + (value ?? 0), 0);

    const yahtzeeBonus = player.yahtzeeBonusCount * YAHTZEE_BONUS_POINTS;

    return {
        upperSubtotal,
        upperBonus,
        lowerTotal,
        yahtzeeBonus,
        grandTotal: upperSubtotal + upperBonus + lowerTotal + yahtzeeBonus
    };
}

export function calculateUpperProgress(player: PlayerState): { current: number; target: number; difference: number } {
    let current = 0;
    let target = 0;

    for (const category of UPPER_CATEGORIES) {
        const categoryIndex = UPPER_CATEGORIES.indexOf(category);
        const categoryValue = categoryIndex + 1; // 1, 2, 3, 4, 5, 6

        const scored = player.scoreSheet[category] ?? 0;

        if (scored > 0 || player.scoreSheet[category] !== null) {
            // Only count categories that have been scored
            const idealScore = categoryValue * 3; // 3 of each number
            current += scored;
            target += idealScore;
        }
    }

    return {
        current,
        target,
        difference: current - target
    };
}
