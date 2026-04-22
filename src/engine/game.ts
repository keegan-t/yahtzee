import {
    CATEGORIES,
    DICE_COUNT,
    LOWER_CATEGORIES,
    MAX_ROLLS_PER_TURN,
    UPPER_CATEGORIES,
    createEmptyScoreSheet
} from "./constants";
import {
    calculateTotals,
    getYahtzeeDieValue,
    isYahtzeeBonusEligible,
    scoreCategory,
    scoreCategoryWithJoker
} from "./scoring";
import type { CategoryId, DieValue, GameState, PlayerState } from "./types";

export interface JokerRuleInfo {
    isYahtzeeBonusRoll: boolean;
    matchingUpperCategory: CategoryId | null;
    forcedCategory: CategoryId | null;
    canUseLowerJokerRules: boolean;
}

function clonePlayers(players: [PlayerState, PlayerState]): [PlayerState, PlayerState] {
    return players.map((player) => ({
        ...player,
        scoreSheet: { ...player.scoreSheet },
        yahtzeeBonusCount: player.yahtzeeBonusCount
    })) as [PlayerState, PlayerState];
}

function randomDie(): DieValue {
    return (Math.floor(Math.random() * 6) + 1) as DieValue;
}

function blankDice(): DieValue[] {
    return Array.from({ length: DICE_COUNT }, () => 1 as DieValue);
}

function finishedRoundCount(player: PlayerState): number {
    return CATEGORIES.filter((category) => player.scoreSheet[category.id] !== null).length;
}

function openCategories(player: PlayerState): CategoryId[] {
    return CATEGORIES.map((category) => category.id).filter((category) => player.scoreSheet[category] === null);
}

function matchingUpperCategory(dice: DieValue[]): CategoryId | null {
    const yahtzeeValue = getYahtzeeDieValue(dice);
    return yahtzeeValue === null ? null : UPPER_CATEGORIES[yahtzeeValue - 1];
}

export function getJokerRuleInfo(state: GameState, playerIndex: 0 | 1): JokerRuleInfo {
    const player = state.players[playerIndex];
    const isYahtzeeBonusRoll = isYahtzeeBonusEligible(player, state.dice);
    const upperCategory = isYahtzeeBonusRoll ? matchingUpperCategory(state.dice) : null;
    const forcedCategory = upperCategory !== null && player.scoreSheet[upperCategory] === null ? upperCategory : null;
    const canUseLowerJokerRules =
        isYahtzeeBonusRoll &&
        forcedCategory === null &&
        LOWER_CATEGORIES.some((category) => player.scoreSheet[category] === null);

    return {
        isYahtzeeBonusRoll,
        matchingUpperCategory: upperCategory,
        forcedCategory,
        canUseLowerJokerRules
    };
}

function usesLowerJokerRules(state: GameState, playerIndex: 0 | 1, category: CategoryId): boolean {
    const jokerInfo = getJokerRuleInfo(state, playerIndex);
    return jokerInfo.canUseLowerJokerRules && LOWER_CATEGORIES.includes(category);
}

function evaluateWinner(players: [PlayerState, PlayerState]): "human" | "bot" | "draw" {
    const humanTotal = calculateTotals(players[0]).grandTotal;
    const botTotal = calculateTotals(players[1]).grandTotal;

    if (humanTotal === botTotal) {
        return "draw";
    }
    return humanTotal > botTotal ? "human" : "bot";
}

export function createInitialGameState(): GameState {
    return {
        players: [
            { id: "human", name: "You", scoreSheet: createEmptyScoreSheet(), yahtzeeBonusCount: 0 },
            { id: "bot", name: "Bot", scoreSheet: createEmptyScoreSheet(), yahtzeeBonusCount: 0 }
        ],
        activePlayerIndex: 0,
        round: 1,
        dice: blankDice(),
        held: Array.from({ length: DICE_COUNT }, () => false),
        rollsLeft: MAX_ROLLS_PER_TURN,
        winner: null
    };
}

export function rollDice(state: GameState): GameState {
    if (state.rollsLeft <= 0 || state.winner) {
        return state;
    }

    const updatedDice = state.dice.map((die, index) => (state.held[index] ? die : randomDie()));

    return {
        ...state,
        dice: updatedDice,
        rollsLeft: state.rollsLeft - 1
    };
}

export function toggleHold(state: GameState, dieIndex: number): GameState {
    if (state.winner || state.rollsLeft === MAX_ROLLS_PER_TURN || state.rollsLeft === 0) {
        return state;
    }

    const held = [...state.held];
    held[dieIndex] = !held[dieIndex];
    return { ...state, held };
}

export function availableCategories(state: GameState, playerIndex: 0 | 1): CategoryId[] {
    const player = state.players[playerIndex];
    const categories = openCategories(player);
    const jokerInfo = getJokerRuleInfo(state, playerIndex);

    if (!jokerInfo.isYahtzeeBonusRoll) {
        return categories;
    }

    if (jokerInfo.forcedCategory !== null) {
        return [jokerInfo.forcedCategory];
    }

    if (jokerInfo.canUseLowerJokerRules) {
        return LOWER_CATEGORIES.filter((category) => player.scoreSheet[category] === null);
    }

    return UPPER_CATEGORIES.filter((category) => player.scoreSheet[category] === null);
}

export function applyCategory(state: GameState, category: CategoryId): GameState {
    if (state.winner || state.rollsLeft === MAX_ROLLS_PER_TURN) {
        return state;
    }

    const activePlayer = state.players[state.activePlayerIndex];
    if (activePlayer.scoreSheet[category] !== null || !availableCategories(state, state.activePlayerIndex).includes(category)) {
        return state;
    }

    const score = getPotentialScore(state, category, state.activePlayerIndex);
    const awardYahtzeeBonus = isYahtzeeBonusEligible(activePlayer, state.dice);
    const players = clonePlayers(state.players);
    players[state.activePlayerIndex].scoreSheet[category] = score;
    if (awardYahtzeeBonus) {
        players[state.activePlayerIndex].yahtzeeBonusCount += 1;
    }

    const nextPlayerIndex = state.activePlayerIndex === 0 ? 1 : 0;
    const maxTurns = CATEGORIES.length;
    const completedByBoth =
        finishedRoundCount(players[0]) >= maxTurns &&
        finishedRoundCount(players[1]) >= maxTurns;

    return {
        ...state,
        players,
        activePlayerIndex: nextPlayerIndex,
        round: completedByBoth ? state.round : Math.min(finishedRoundCount(players[0]) + 1, maxTurns),
        dice: [...state.dice],
        held: Array.from({ length: DICE_COUNT }, () => false),
        rollsLeft: MAX_ROLLS_PER_TURN,
        winner: completedByBoth ? evaluateWinner(players) : null
    };
}

export function getPotentialScore(state: GameState, category: CategoryId): number;
export function getPotentialScore(state: GameState, category: CategoryId, playerIndex: 0 | 1): number;
export function getPotentialScore(state: GameState, category: CategoryId, playerIndex?: 0 | 1): number {
    const resolvedPlayerIndex = playerIndex ?? state.activePlayerIndex;
    const player = state.players[resolvedPlayerIndex];
    if (player.scoreSheet[category] !== null) {
        return 0;
    }

    if (!availableCategories(state, resolvedPlayerIndex).includes(category)) {
        return 0;
    }

    return usesLowerJokerRules(state, resolvedPlayerIndex, category)
        ? scoreCategoryWithJoker(category, state.dice, true)
        : scoreCategory(category, state.dice);
}
