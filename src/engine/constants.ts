import type { Category, CategoryId, ScoreSheet } from "./types";

export const CATEGORIES: Category[] = [
    { id: "ones", label: "Ones" },
    { id: "twos", label: "Twos" },
    { id: "threes", label: "Threes" },
    { id: "fours", label: "Fours" },
    { id: "fives", label: "Fives" },
    { id: "sixes", label: "Sixes" },
    { id: "threeKind", label: "Three of a Kind" },
    { id: "fourKind", label: "Four of a Kind" },
    { id: "fullHouse", label: "Full House" },
    { id: "smallStraight", label: "Small Straight" },
    { id: "largeStraight", label: "Large Straight" },
    { id: "chance", label: "Chance" },
    { id: "yahtzee", label: "Yahtzee" }
];

export const UPPER_CATEGORIES: CategoryId[] = ["ones", "twos", "threes", "fours", "fives", "sixes"];
export const LOWER_CATEGORIES: CategoryId[] = [
    "threeKind",
    "fourKind",
    "fullHouse",
    "smallStraight",
    "largeStraight",
    "chance",
    "yahtzee"
];

export const DICE_COUNT = 5;
export const MAX_ROLLS_PER_TURN = 3;
export const YAHTZEE_BONUS_POINTS = 100;

export function createEmptyScoreSheet(): ScoreSheet {
    return {
        ones: null,
        twos: null,
        threes: null,
        fours: null,
        fives: null,
        sixes: null,
        threeKind: null,
        fourKind: null,
        fullHouse: null,
        smallStraight: null,
        largeStraight: null,
        chance: null,
        yahtzee: null
    };
}
