import { scoreCategory, isYahtzeeRoll } from "../engine/scoring";
import type { BotStrategy } from "./strategy";
import type { CategoryId, DieValue, ScoreSheet } from "../engine/types";
import * as P from "./patterns";

// === Helpers ===

function filled(sheet: ScoreSheet, cat: CategoryId): boolean {
    return sheet[cat] !== null;
}

function hasCat(cat: CategoryId, dice: DieValue[]): boolean {
    switch (cat) {
        case "yahtzee":
            return isYahtzeeRoll(dice);
        case "largeStraight":
            return scoreCategory("largeStraight", dice) === 40;
        case "smallStraight":
            return scoreCategory("smallStraight", dice) === 30;
        case "fullHouse":
            return scoreCategory("fullHouse", dice) === 25;
        case "threeKind":
            return scoreCategory("threeKind", dice) > 0;
        case "fourKind":
            return scoreCategory("fourKind", dice) > 0;
        default:
            return false;
    }
}

function score(cat: CategoryId, available: CategoryId[]): CategoryId | null {
    return available.includes(cat) ? cat : null;
}

function scratch(cat: CategoryId, sheet: ScoreSheet, available: CategoryId[]): CategoryId | null {
    return !filled(sheet, cat) ? score(cat, available) : null;
}

function sortedDice(dice: DieValue[]): number[] {
    return [...dice].sort((a, b) => a - b);
}

function diceSum(dice: DieValue[]): number {
    return dice.reduce((a, b) => a + b, 0);
}

const SCRATCH_ORDER: CategoryId[] = [
    "yahtzee", "ones", "fourKind", "largeStraight", "fullHouse",
    "twos", "threeKind", "smallStraight", "threes", "fours", "fives", "sixes", "chance"
];

// === Phase Decision ===

type PhaseResult = { hold: boolean[]; strategy: number } | { scoreNow: CategoryId };

// Shared hold/strategy computation for all three roll phases
function computePhaseDecision(
    dice: DieValue[],
    turnNum: number,
    isFirstRoll: boolean,
    f: (cat: CategoryId) => boolean,
    sc: (cat: CategoryId) => CategoryId | null,
): PhaseResult {
    const sd = sortedDice(dice);
    let hold: boolean[] = [false, false, false, false, false];
    let strategy = 0;

    if (hasCat("yahtzee", dice)) {
        const r = sc("yahtzee");
        if (r) return { scoreNow: r };
    }
    if (hasCat("largeStraight", dice)) {
        const r = sc("largeStraight");
        if (r) return { scoreNow: r };
    }

    let turn12Handled = false;
    if (turnNum === 12) {
        if (!f("ones")) {
            turn12Handled = true;
            if (!f("twos")) hold = P.keepBestOfTwoFaces(dice, 1, 2);
            else if (!f("threes")) hold = P.keepBestOfTwoFaces(dice, 1, 3);
            else if (!f("fours")) hold = P.keepBestOfTwoFaces(dice, 1, 4);
            else if (!f("fives")) hold = P.keepBestOfTwoFaces(dice, 1, 5);
            else if (!f("sixes")) hold = P.keepBestOfTwoFaces(dice, 1, 6);
            else turn12Handled = false;
        } else if (!f("twos")) {
            turn12Handled = true;
            if (!f("threes")) hold = P.keepBestOfTwoFaces(dice, 2, 3);
            else if (!f("fours")) hold = P.keepBestOfTwoFaces(dice, 2, 4);
            else if (!f("fives")) hold = P.keepBestOfTwoFaces(dice, 2, 5);
            else if (!f("sixes")) hold = P.keepBestOfTwoFaces(dice, 2, 6);
            else turn12Handled = false;
        } else if (!f("threes")) {
            turn12Handled = true;
            if (!f("fours")) hold = P.keepBestOfTwoFaces(dice, 3, 4);
            else if (!f("fives")) hold = P.keepBestOfTwoFaces(dice, 3, 5);
            else if (!f("sixes")) hold = P.keepBestOfTwoFaces(dice, 3, 6);
            else turn12Handled = false;
        } else if (!f("fours")) {
            turn12Handled = true;
            if (!f("fives")) hold = P.keepBestOfTwoFaces(dice, 4, 5);
            else if (!f("sixes")) hold = P.keepBestOfTwoFaces(dice, 4, 6);
            else turn12Handled = false;
        } else if (!f("fives") && !f("sixes")) {
            hold = P.keepBestOfTwoFaces(dice, 5, 6);
            turn12Handled = true;
        }
        for (let i = 0; i < 5; i++) {
            if (hold[i]) {
                strategy = dice[i];
                break;
            }
        }
    }

    if (turnNum === 13 && (!f("ones") || !f("twos") || !f("threes") || !f("fours") || !f("fives") || !f("sixes") || !f("threeKind") || !f("fourKind") || !f("yahtzee") || !f("chance"))) {
        if (!f("ones")) {
            strategy = 1;
            hold = P.keepFace(dice, 1);
        } else if (!f("twos")) {
            strategy = 2;
            hold = P.keepFace(dice, 2);
        } else if (!f("threes")) {
            strategy = 3;
            hold = P.keepFace(dice, 3);
        } else if (!f("fours")) {
            strategy = 4;
            hold = P.keepFace(dice, 4);
        } else if (!f("fives")) {
            strategy = 5;
            hold = P.keepFace(dice, 5);
        } else if (!f("sixes")) {
            strategy = 6;
            hold = P.keepFace(dice, 6);
        } else if (!f("threeKind") || !f("fourKind") || !f("yahtzee")) {
            hold = P.keepBestFaceAbove(dice, 0);
        } else if (!f("chance")) {
            hold = P.keepFacesAbove3(dice);
        }
    } else if (!turn12Handled) {
        if (hasCat("fourKind", dice)) {
            hold = P.keepFourOfAKind(dice);
            const fkValue = sd[1];
            switch (fkValue) {
                case 1:
                    if (!f("ones")) strategy = 1;
                    break;
                case 2:
                    if (!f("twos")) strategy = 2;
                    break;
                case 3:
                    if (!f("threes")) strategy = 3;
                    break;
                case 4:
                    if (!f("fours")) strategy = 4;
                    break;
                case 5:
                    if (!f("fives")) strategy = 5;
                    break;
                case 6:
                    if (!f("sixes")) strategy = 6;
                    break;
            }
        } else if (hasCat("fullHouse", dice)) {
            strategy = 50;
            const [threePart, twoPart] = P.getFullHouseValues(dice);
            switch (threePart) {
                case 2:
                    if (!f("twos")) strategy = 2;
                    break;
                case 3:
                    if (!f("threes")) strategy = 3;
                    break;
                case 4:
                    if (!f("fours")) strategy = 4;
                    break;
                case 5:
                    if (!f("fives")) strategy = 5;
                    break;
                case 6:
                    if (!f("sixes")) strategy = 6;
                    break;
            }
            if (strategy !== 50) {
                hold = P.keepFace(dice, threePart);
            } else {
                const r = sc("fullHouse");
                if (r) return { scoreNow: r };
                switch (twoPart) {
                    case 2:
                        if (!f("twos")) strategy = 2;
                        break;
                    case 3:
                        if (!f("threes")) strategy = 3;
                        break;
                    case 4:
                        if (!f("fours")) strategy = 4;
                        break;
                    case 5:
                        if (!f("fives")) strategy = 5;
                        break;
                    case 6:
                        if (!f("sixes")) strategy = 6;
                        break;
                }
                hold = strategy !== 50 ? P.keepFace(dice, twoPart) : P.keepFace(dice, threePart);
            }
        } else if (hasCat("threeKind", dice)) {
            hold = P.keepThreeOfAKind(dice);
            const tkValue = sd[2];
            switch (tkValue) {
                case 1:
                    if (!f("ones")) strategy = 1;
                    break;
                case 2:
                    if (!f("twos")) strategy = 2;
                    break;
                case 3:
                    if (!f("threes")) strategy = 3;
                    break;
                case 4:
                    if (!f("fours")) strategy = 4;
                    break;
                case 5:
                    if (!f("fives")) strategy = 5;
                    break;
                case 6:
                    if (!f("sixes")) strategy = 6;
                    break;
            }
        } else if (P.hasTwoPairs(dice)) {
            strategy = 50;
            const [higherPair, lowerPair] = P.getTwoPairValues(dice);
            switch (higherPair) {
                case 2:
                    if (!f("twos")) strategy = 2;
                    break;
                case 3:
                    if (!f("threes")) strategy = 3;
                    break;
                case 4:
                    if (!f("fours")) strategy = 4;
                    break;
                case 5:
                    if (!f("fives")) strategy = 5;
                    break;
                case 6:
                    if (!f("sixes")) strategy = 6;
                    break;
            }
            if (strategy !== 50) {
                hold = P.keepFace(dice, higherPair);
            } else {
                switch (lowerPair) {
                    case 2:
                        if (!f("twos")) strategy = 2;
                        break;
                    case 3:
                        if (!f("threes")) strategy = 3;
                        break;
                    case 4:
                        if (!f("fours")) strategy = 4;
                        break;
                    case 5:
                        if (!f("fives")) strategy = 5;
                        break;
                    case 6:
                        if (!f("sixes")) strategy = 6;
                        break;
                }
                // Roll 1: fish for 3-of-a-kind with the higher pair only.
                // Roll 2/3: one roll left, hold both pairs.
                hold = strategy !== 50
                    ? P.keepFace(dice, lowerPair)
                    : isFirstRoll ? P.keepFace(dice, higherPair) : P.keepTwoPair(dice);
            }
        } else if (P.hasAnyPair(dice)) {
            strategy = 20;
            const pv = P.bestRepeatedFace(dice);
            if (f("threeKind") && f("fourKind") && f("fullHouse")) {
                if ((pv === 3 && f("threes")) || (pv === 4 && f("fours")) || (pv === 5 && f("fives")) || (pv === 6 && f("sixes"))) {
                    if (!f("sixes") && P.countFace(dice, 6) > 0) {
                        hold = P.keepFace(dice, 6);
                        strategy = 6;
                    } else if (!f("fives") && P.countFace(dice, 5) > 0) {
                        hold = P.keepFace(dice, 5);
                        strategy = 5;
                    } else if (!f("fours") && P.countFace(dice, 4) > 0) {
                        hold = P.keepFace(dice, 4);
                        strategy = 4;
                    } else if (!f("threes") && P.countFace(dice, 3) > 0) {
                        hold = P.keepFace(dice, 3);
                        strategy = 3;
                    }
                }
            }
            // Roll 1 only: a pair of 1s is more useful for straights than as a scoring target.
            if (isFirstRoll && pv === 1) {
                if (!f("smallStraight") && !f("largeStraight")) {
                    hold = P.keepTwoEndedStraightFaces(dice);
                } else if (f("chance")) {
                    hold = P.keepFace(dice, 1);
                }
            }
            switch (pv) {
                case 2:
                    if (!f("twos")) strategy = 2;
                    break;
                case 3:
                    if (!f("threes")) strategy = 3;
                    break;
                case 4:
                    if (!f("fours")) strategy = 4;
                    break;
                case 5:
                    if (!f("fives")) strategy = 5;
                    break;
                case 6:
                    if (!f("sixes")) strategy = 6;
                    break;
            }
            if (strategy !== 20) hold = P.keepFace(dice, strategy);
        }

        if (!hasCat("threeKind", dice) && hasCat("smallStraight", dice)) {
            if (!f("smallStraight") && !f("largeStraight")) {
                hold = P.keepSmallStraight(dice);
            }
            if (!f("smallStraight") && f("largeStraight")) {
                const r = sc("smallStraight");
                if (r) return { scoreNow: r };
            }
            // Roll 1: keep SS regardless - two rolls left to chase large straight.
            // Roll 2/3: only keep if two-ended (2-3-4-5), otherwise not worth holding 4 dice for one value.
            if (f("smallStraight") && !f("largeStraight") && (isFirstRoll || P.hasTwoEndedSmallStraight(dice))) {
                hold = P.keepSmallStraight(dice);
            }
        }

        if (turnNum === 13 && (!f("smallStraight") || !f("largeStraight"))) {
            const lsPat = P.getLargeStraightGapPattern(dice);
            hold = lsPat > 0 ? P.keepLargeStraightPatternFaces(dice, lsPat) : P.keepTwoEndedStraightFaces(dice);
        }

        if (hold.every(h => !h)) {
            if (!f("smallStraight") && !f("largeStraight") && P.hasThreeInARow(dice)) {
                hold = P.keepMiniStraight(dice);
            } else {
                hold = P.keepBestFaceAbove(dice, 2);
                let kept = 0;
                for (let i = 0; i < 5; i++) {
                    if (hold[i]) {
                        kept = dice[i];
                        break;
                    }
                }
                let keptIsScored = false;
                switch (kept) {
                    case 3:
                        if (f("threes")) keptIsScored = true;
                        break;
                    case 4:
                        if (f("fours")) keptIsScored = true;
                        break;
                    case 5:
                        if (f("fives")) keptIsScored = true;
                        break;
                    case 6:
                        if (f("sixes")) keptIsScored = true;
                        break;
                }
                if (keptIsScored) {
                    if (!f("sixes")) {
                        hold = P.keepFace(dice, 6);
                        strategy = 6;
                    } else if (!f("fives")) {
                        hold = P.keepFace(dice, 5);
                        strategy = 5;
                    } else if (!f("fours")) {
                        hold = P.keepFace(dice, 4);
                        strategy = 4;
                    }
                }
            }
        }

        // Roll 1 only: last resort - if nothing else fired, hold a high pair rather than reroll everything.
        if (isFirstRoll && hold.every(h => !h) && P.hasAnyPair(dice)) {
            const pv = P.bestRepeatedFace(dice);
            if (pv > 3) hold = P.keepFace(dice, pv);
        }
    }

    return { hold, strategy };
}

// === Strategy ===

export const keeganStrategy: BotStrategy = (state, available) => {
    const sheet = state.players[state.activePlayerIndex].scoreSheet;
    const dice = state.dice as DieValue[];
    const rollsLeft = state.rollsLeft;
    const turnNum = 14 - available.length;

    const f = (cat: CategoryId) => filled(sheet, cat); // Filled boxes
    const sc = (cat: CategoryId) => score(cat, available); // Score category
    const sk = (cat: CategoryId) => scratch(cat, sheet, available); // Scratch category

    const upperOffset = 0;

    // ===== ROLL PHASE =====
    if (rollsLeft > 0) {
        const result = computePhaseDecision(dice, turnNum, rollsLeft === 2, f, sc);
        if ("scoreNow" in result) return { type: "score", category: result.scoreNow };
        return { type: "roll", hold: result.hold };
    }

    // ===== SCORING =====
    const phaseResult = computePhaseDecision(dice, turnNum, false, f, sc);
    if ("scoreNow" in phaseResult) return { type: "score", category: phaseResult.scoreNow };
    const { strategy } = phaseResult;

    if (hasCat("fullHouse", dice)) {
        const r = sc("fullHouse");
        if (r) return { type: "score", category: r };
    }

    if (turnNum === 12) {
        if (strategy === 1 && !f("ones")) {
            const r = sc("ones");
            if (r) return { type: "score", category: r };
        } else if (strategy === 2 && !f("twos")) {
            const r = sc("twos");
            if (r) return { type: "score", category: r };
        } else if (strategy === 3 && !f("threes")) {
            const r = sc("threes");
            if (r) return { type: "score", category: r };
        } else if (strategy === 4 && !f("fours")) {
            const r = sc("fours");
            if (r) return { type: "score", category: r };
        } else if (strategy === 5 && !f("fives")) {
            const r = sc("fives");
            if (r) return { type: "score", category: r };
        } else if (strategy === 6 && !f("sixes")) {
            const r = sc("sixes");
            if (r) return { type: "score", category: r };
        }
    }

    // Making sure scoring in upper doesn't put us too far behind bonus
    let scoreUpper = false;
    if (strategy >= 1 && strategy <= 6) {
        const potentialOffset = upperOffset + P.sumFace(dice, strategy) - strategy * 3;
        if (potentialOffset > -1) scoreUpper = true;
    }
    if (strategy === 1 && scoreUpper && turnNum !== 12) {
        const r = sc("ones");
        if (r) return { type: "score", category: r };
    }
    if (strategy === 2 && scoreUpper && turnNum !== 12) {
        const r = sc("twos");
        if (r) return { type: "score", category: r };
    }
    if (strategy === 3 && scoreUpper && turnNum !== 12) {
        const r = sc("threes");
        if (r) return { type: "score", category: r };
    }
    if (strategy === 4 && scoreUpper && turnNum !== 12) {
        const r = sc("fours");
        if (r) return { type: "score", category: r };
    }
    if (strategy === 5 && scoreUpper && turnNum !== 12) {
        const r = sc("fives");
        if (r) return { type: "score", category: r };
    }
    if (strategy === 6 && scoreUpper && turnNum !== 12) {
        const r = sc("sixes");
        if (r) return { type: "score", category: r };
    }

    if (hasCat("fourKind", dice) && !f("fourKind")) {
        const r = sc("fourKind");
        if (r) return { type: "score", category: r };
    }
    if (hasCat("threeKind", dice) && !f("threeKind")) {
        const r = sc("threeKind");
        if (r) return { type: "score", category: r };
    }
    if (hasCat("smallStraight", dice) && !f("smallStraight")) {
        const r = sc("smallStraight");
        if (r) return { type: "score", category: r };
    }

    let chanceScore = false;
    for (let i = 0; i < 5; i++) {
        if (upperOffset > i && diceSum(dice) >= 20 - i) {
            const r = sc("chance");
            if (r) {
                chanceScore = true;
                break;
            }
        }
    }
    if (chanceScore) return { type: "score", category: "chance" };

    if (upperOffset >= 3 && diceSum(dice) >= 18) {
        const r = sc("chance");
        if (r) return { type: "score", category: r };
    }

    if (turnNum >= 9) {
        const r = sc("chance");
        if (r) return { type: "score", category: r };
    } else if (diceSum(dice) >= 22) {
        const r = sc("chance");
        if (r) return { type: "score", category: r };
    }

    if (turnNum === 13) {
        if (!f("ones")) {
            const r = sc("ones");
            if (r) return { type: "score", category: r };
        }
        if (!f("twos")) {
            const r = sc("twos");
            if (r) return { type: "score", category: r };
        }
        if (!f("threes")) {
            const r = sc("threes");
            if (r) return { type: "score", category: r };
        }
        if (!f("fours")) {
            const r = sc("fours");
            if (r) return { type: "score", category: r };
        }
        if (!f("fives")) {
            const r = sc("fives");
            if (r) return { type: "score", category: r };
        }
        if (!f("sixes")) {
            const r = sc("sixes");
            if (r) return { type: "score", category: r };
        }
    }

    if (!f("ones") && P.sumFace(dice, 1) > 0) {
        const r = sc("ones");
        if (r) return { type: "score", category: r };
    }
    if (!f("twos") && P.countFace(dice, 2) > 0 && upperOffset + P.sumFace(dice, 2) - 6 > -1) {
        const r = sc("twos");
        if (r) return { type: "score", category: r };
    }
    if (!f("threes") && P.countFace(dice, 3) > 0 && upperOffset + P.sumFace(dice, 3) - 9 > -1) {
        const r = sc("threes");
        if (r) return { type: "score", category: r };
    }
    if (!f("fours") && P.countFace(dice, 4) > 0 && upperOffset + P.sumFace(dice, 4) - 12 > -1) {
        const r = sc("fours");
        if (r) return { type: "score", category: r };
    }
    if (!f("fives") && P.countFace(dice, 5) > 0 && upperOffset + P.sumFace(dice, 5) - 15 > -1) {
        const r = sc("fives");
        if (r) return { type: "score", category: r };
    }
    if (!f("sixes") && P.countFace(dice, 6) > 0 && upperOffset + P.sumFace(dice, 6) - 18 > -1) {
        const r = sc("sixes");
        if (r) return { type: "score", category: r };
    }

    // ===== SCRATCHING =====
    for (const b of SCRATCH_ORDER) {
        if (b === "twos" && P.countFace(dice, 2) > 0 && !f("twos")) {
            const r = sc("twos");
            if (r) return { type: "score", category: r };
        }
        const r = sk(b);
        if (r) return { type: "score", category: r };
    }

    return { type: "score", category: available[0] };
};
