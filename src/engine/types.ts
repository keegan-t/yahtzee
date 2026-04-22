export type DieValue = 1 | 2 | 3 | 4 | 5 | 6;

export type CategoryId =
    | "ones"
    | "twos"
    | "threes"
    | "fours"
    | "fives"
    | "sixes"
    | "threeKind"
    | "fourKind"
    | "fullHouse"
    | "smallStraight"
    | "largeStraight"
    | "yahtzee"
    | "chance";

export interface Category {
    id: CategoryId;
    label: string;
}

export type ScoreSheet = Record<CategoryId, number | null>;

export interface PlayerState {
    id: "human" | "bot";
    name: string;
    scoreSheet: ScoreSheet;
    yahtzeeBonusCount: number;
}

export interface GameState {
    players: [PlayerState, PlayerState];
    activePlayerIndex: 0 | 1;
    round: number;
    dice: DieValue[];
    held: boolean[];
    rollsLeft: number;
    winner: "human" | "bot" | "draw" | null;
}

export interface ScoreTotals {
    upperSubtotal: number;
    upperBonus: number;
    lowerTotal: number;
    yahtzeeBonus: number;
    grandTotal: number;
}

export type Difficulty = "beginner" | "advanced" | "keegan" | "max";
