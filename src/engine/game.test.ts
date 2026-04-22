import { describe, expect, it } from "vitest";
import { LOWER_CATEGORIES, MAX_ROLLS_PER_TURN, createEmptyScoreSheet } from "./constants";
import {
    applyCategory,
    availableCategories,
    createInitialGameState,
    getJokerRuleInfo,
    getPotentialScore
} from "./game";
import type { GameState } from "./types";

function createJokerReadyState(): GameState {
    const state = createInitialGameState();
    state.players[0].scoreSheet = createEmptyScoreSheet();
    state.players[0].scoreSheet.yahtzee = 50;
    state.players[0].yahtzeeBonusCount = 0;
    state.players[1].scoreSheet = createEmptyScoreSheet();
    state.players[1].yahtzeeBonusCount = 0;
    state.dice = [6, 6, 6, 6, 6];
    state.rollsLeft = 1;
    return state;
}

describe("applyCategory", () => {
    it("preserves the current dice faces for the next turn while resetting turn state", () => {
        const initialState = createInitialGameState();
        const dice = [2, 2, 5, 5, 4] as const;
        const nextState = applyCategory(
            {
                ...initialState,
                activePlayerIndex: 1,
                dice: [...dice],
                held: [true, false, true, false, true],
                rollsLeft: 1
            },
            "chance"
        );

        expect(nextState.activePlayerIndex).toBe(0);
        expect(nextState.dice).toEqual(dice);
        expect(nextState.held).toEqual([false, false, false, false, false]);
        expect(nextState.rollsLeft).toBe(MAX_ROLLS_PER_TURN);
    });

    it("forces the matching upper box on an extra Yahtzee when it is open", () => {
        const state = createJokerReadyState();

        expect(getJokerRuleInfo(state, 0)).toMatchObject({
            isYahtzeeBonusRoll: true,
            forcedCategory: "sixes",
            canUseLowerJokerRules: false
        });
        expect(availableCategories(state, 0)).toEqual(["sixes"]);
        expect(getPotentialScore(state, "sixes", 0)).toBe(30);

        const rejectedState = applyCategory(state, "chance");
        expect(rejectedState).toBe(state);
    });

    it("allows any open lower box with joker values when the matching upper box is filled", () => {
        const state = createJokerReadyState();
        state.players[0].scoreSheet.sixes = 24;

        expect(getJokerRuleInfo(state, 0)).toMatchObject({
            isYahtzeeBonusRoll: true,
            forcedCategory: null,
            canUseLowerJokerRules: true
        });
        expect(availableCategories(state, 0)).toEqual(LOWER_CATEGORIES.filter((category) => category !== "yahtzee"));
        expect(getPotentialScore(state, "fullHouse", 0)).toBe(25);
        expect(getPotentialScore(state, "smallStraight", 0)).toBe(30);
        expect(getPotentialScore(state, "largeStraight", 0)).toBe(40);

        const nextState = applyCategory(state, "fullHouse");
        expect(nextState.players[0].scoreSheet.fullHouse).toBe(25);
        expect(nextState.players[0].yahtzeeBonusCount).toBe(1);
    });

    it("falls back to any open upper box once the lower section is full", () => {
        const state = createJokerReadyState();
        state.players[0].scoreSheet.sixes = 30;
        state.players[0].scoreSheet.threeKind = 18;
        state.players[0].scoreSheet.fourKind = 24;
        state.players[0].scoreSheet.fullHouse = 25;
        state.players[0].scoreSheet.smallStraight = 30;
        state.players[0].scoreSheet.largeStraight = 40;
        state.players[0].scoreSheet.chance = 22;

        expect(getJokerRuleInfo(state, 0)).toMatchObject({
            isYahtzeeBonusRoll: true,
            forcedCategory: null,
            canUseLowerJokerRules: false
        });
        expect(availableCategories(state, 0)).toEqual(["ones", "twos", "threes", "fours", "fives"]);
        expect(getPotentialScore(state, "fives", 0)).toBe(0);

        const nextState = applyCategory(state, "fives");
        expect(nextState.players[0].scoreSheet.fives).toBe(0);
        expect(nextState.players[0].yahtzeeBonusCount).toBe(1);
    });
});
