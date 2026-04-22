import { describe, expect, it } from "vitest";
import { calculateTotals, calculateUpperProgress, scoreCategory, scoreCategoryWithJoker } from "./scoring";
import { createEmptyScoreSheet } from "./constants";

describe("scoreCategory", () => {
    it("scores full house correctly", () => {
        expect(scoreCategory("fullHouse", [2, 2, 3, 3, 3])).toBe(25);
        expect(scoreCategory("fullHouse", [2, 2, 2, 2, 3])).toBe(0);
    });

    it("scores straights correctly", () => {
        expect(scoreCategory("smallStraight", [1, 2, 3, 4, 6])).toBe(30);
        expect(scoreCategory("largeStraight", [2, 3, 4, 5, 6])).toBe(40);
    });

    it("applies official joker values in lower section boxes", () => {
        const jokerDice = [6, 6, 6, 6, 6] as const;

        expect(scoreCategoryWithJoker("fullHouse", [...jokerDice], true)).toBe(25);
        expect(scoreCategoryWithJoker("smallStraight", [...jokerDice], true)).toBe(30);
        expect(scoreCategoryWithJoker("largeStraight", [...jokerDice], true)).toBe(40);
        expect(scoreCategoryWithJoker("chance", [...jokerDice], true)).toBe(30);
    });
});

describe("calculateTotals", () => {
    it("applies upper bonus at 63+ points", () => {
        const scoreSheet = createEmptyScoreSheet();
        scoreSheet.sixes = 30;
        scoreSheet.fives = 25;
        scoreSheet.fours = 8;

        const totals = calculateTotals({
            id: "human",
            name: "Tester",
            scoreSheet,
            yahtzeeBonusCount: 0
        });

        expect(totals.upperSubtotal).toBe(63);
        expect(totals.upperBonus).toBe(35);
        expect(totals.grandTotal).toBe(98);
    });

    it("adds +100 for each extra Yahtzee bonus", () => {
        const scoreSheet = createEmptyScoreSheet();
        scoreSheet.yahtzee = 50;
        scoreSheet.chance = 18;

        const totals = calculateTotals({
            id: "human",
            name: "Tester",
            scoreSheet,
            yahtzeeBonusCount: 2
        });

        expect(totals.lowerTotal).toBe(68);
        expect(totals.yahtzeeBonus).toBe(200);
        expect(totals.grandTotal).toBe(268);
    });
});

describe("calculateUpperProgress", () => {
    it("tracks progress toward 63-point bonus baseline (3 of each number)", () => {
        const scoreSheet = createEmptyScoreSheet();
        // Score 2 twos (4) and 4 fours (16) = 20 current
        scoreSheet.twos = 4;
        scoreSheet.fours = 16;

        const progress = calculateUpperProgress({
            id: "human",
            name: "Tester",
            scoreSheet,
            yahtzeeBonusCount: 0
        });

        // Ideal: 3 of each = (1*3) + (2*3) + (3*3) + (4*3) + (5*3) + (6*3) = 63
        // For filled: (0) + (6) + (0) + (12) + (0) + (0) = 18
        // Current: 0 + 4 + 0 + 16 + 0 + 0 = 20
        // Difference: 20 - 18 = +2
        expect(progress.current).toBe(20);
        expect(progress.target).toBe(18);
        expect(progress.difference).toBe(2);
    });

    it("shows negative progress when below baseline", () => {
        const scoreSheet = createEmptyScoreSheet();
        scoreSheet.ones = 1; // 1 vs ideal 3
        scoreSheet.twos = 2; // 2 vs ideal 6

        const progress = calculateUpperProgress({
            id: "human",
            name: "Tester",
            scoreSheet,
            yahtzeeBonusCount: 0
        });

        expect(progress.current).toBe(3);
        expect(progress.target).toBe(9);
        expect(progress.difference).toBe(-6);
    });
});
