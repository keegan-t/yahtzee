import type { DieValue } from "../engine/types";

// Given a roll with four of a kind, returns the values to keep
export function keepFourOfAKind(dice: DieValue[]): boolean[] {
    let keepCount = 1;
    const keep = [true, false, false, false, false];
    for (let i = 1; i < 5; i++) {
        if (dice[i] === dice[0]) {
            keep[i] = true;
            keepCount++;
        }
    }
    if (keepCount === 1) return [false, true, true, true, true];
    return keep;
}

// Given a roll with three of a kind, returns the values to keep
export function keepThreeOfAKind(dice: DieValue[]): boolean[] {
    let maxOcc = 0, maxOccValue = 0;
    for (let i = 0; i < 5; i++) {
        const count = dice.filter(d => d === dice[i]).length;
        if (count > maxOcc) {
            maxOcc = count;
            maxOccValue = dice[i];
        }
    }
    return dice.map(d => d === maxOccValue);
}

// Returns whether the given roll contains 2 pairs
export function hasTwoPairs(dice: DieValue[]): boolean {
    const counts = new Array(6).fill(0);
    dice.forEach(die => counts[die]++);

    let pairCount = 0;
    let singleCount = 0;
    for (let face = 1; face <= 6; face++) {
        if (counts[face] === 2) pairCount++;
        else if (counts[face] === 1) singleCount++;
    }

    return pairCount === 2 && singleCount === 1;
}

// Returns an array of the values of the two pairs [X, Y] where X is the higher pair and Y is the lower pair
export function getTwoPairValues(dice: DieValue[]): [number, number] {
    let notPair = 0;
    for (let i = 0; i < 5; i++) {
        if (dice.filter(d => d === dice[i]).length === 1) {
            notPair = dice[i];
            break;
        }
    }
    const pairs = [...new Set(dice.filter(d => d !== notPair))].sort((a, b) => b - a);
    return [pairs[0], pairs[1]];
}

// Given a roll with two pairs, returns the values to keep
export function keepTwoPair(dice: DieValue[]): boolean[] {
    const [high, low] = getTwoPairValues(dice);
    return dice.map(d => d === high || d === low);
}

// Returns whether the given roll has a two ended small straight
export function hasTwoEndedSmallStraight(dice: DieValue[]): boolean {
    const s = new Set(dice);
    return s.has(2) && s.has(3) && s.has(4) && s.has(5);
}

// Returns whether the given roll has a mini straight (3/5 of a straight)
export function hasThreeInARow(dice: DieValue[]): boolean {
    const s = new Set(dice);
    return (s.has(1) && s.has(2) && s.has(3)) || (s.has(2) && s.has(3) && s.has(4)) ||
        (s.has(3) && s.has(4) && s.has(5)) || (s.has(4) && s.has(5) && s.has(6));
}

// Given a roll with a mini straight, returns the values to keep
export function keepMiniStraight(dice: DieValue[]): boolean[] {
    const keep = [false, false, false, false, false];
    const s = new Set(dice);
    let pattern: number[];
    if (s.has(1) && s.has(2) && s.has(3)) pattern = [1, 2, 3];
    else if (s.has(2) && s.has(3) && s.has(4)) pattern = [2, 3, 4];
    else if (s.has(3) && s.has(4) && s.has(5)) pattern = [3, 4, 5];
    else pattern = [4, 5, 6];
    const kept = new Set<number>();
    for (let i = 0; i < 5; i++) {
        if (pattern.includes(dice[i]) && !kept.has(dice[i])) {
            keep[i] = true;
            kept.add(dice[i]);
        }
    }
    return keep;
}

// Given a roll with a small straight, returns the values to keep
export function keepSmallStraight(dice: DieValue[]): boolean[] {
    const keep = [false, false, false, false, false];
    const s = new Set(dice);
    let pattern: number[];
    if (s.has(1) && s.has(2) && s.has(3) && s.has(4)) pattern = [1, 2, 3, 4];
    else if (s.has(2) && s.has(3) && s.has(4) && s.has(5)) pattern = [2, 3, 4, 5];
    else pattern = [3, 4, 5, 6];
    const kept = new Set<number>();
    for (let i = 0; i < 5; i++) {
        if (pattern.includes(dice[i]) && !kept.has(dice[i])) {
            keep[i] = true;
            kept.add(dice[i]);
        }
    }
    return keep;
}

// Returns the values to keep as the higher number of the highest value dice, above a given value
export function keepBestFaceAbove(dice: DieValue[], above: number): boolean[] {
    let maxOcc = 0, maxOccValue = 0;
    for (let i = 0; i < 5; i++) {
        if (dice[i] > above) {
            const count = dice.filter(d => d === dice[i]).length;
            if (count > maxOcc || (count === maxOcc && dice[i] > maxOccValue)) {
                maxOcc = count;
                maxOccValue = dice[i];
            }
        }
    }
    return dice.map(d => d === maxOccValue);
}

// Given a roll and 2 values, returns the values to keep as the highest number of the highest value dice if they match one of the values
export function keepBestOfTwoFaces(dice: DieValue[], v1: number, v2: number): boolean[] {
    let maxOcc = 0, maxOccValue = 0;
    for (let i = 0; i < 5; i++) {
        if (dice[i] === v1 || dice[i] === v2) {
            const count = dice.filter(d => d === dice[i]).length;
            if (count > maxOcc || (count === maxOcc && dice[i] > maxOccValue)) {
                maxOcc = count;
                maxOccValue = dice[i];
            }
        }
    }
    return dice.map(d => d === maxOccValue);
}

// Returns whether the given roll contains a pair
export function hasAnyPair(dice: DieValue[]): boolean {
    return dice.some(d => dice.filter(x => x === d).length > 1);
}

// Given a roll with at least one pair, returns the highest pair's value
export function bestRepeatedFace(dice: DieValue[]): number {
    let maxOcc = 0, maxOccValue = 0;
    for (let i = 0; i < 5; i++) {
        const count = dice.filter(d => d === dice[i]).length;
        if (count > maxOcc || (count === maxOcc && dice[i] > maxOccValue)) {
            maxOcc = count;
            maxOccValue = dice[i];
        }
    }
    return maxOccValue;
}

// Returns the number of times the given value shows up in the given roll
export function countFace(dice: DieValue[], n: number): number {
    return dice.filter(d => d === n).length;
}

// Returns the values to keep as any values that match the given value
export function keepFace(dice: DieValue[], n: number): boolean[] {
    return dice.map(d => d === n);
}

// Returns the sum of the values in the given roll that match the given value
export function sumFace(dice: DieValue[], n: number): number {
    return dice.filter(d => d === n).reduce((s, d) => s + d, 0);
}

// Given a roll with a full house, returns the values of a full house [X, Y] where X appears 3 times and Y appears twice
export function getFullHouseValues(dice: DieValue[]): [number, number] {
    const vals = [...new Set(dice)];
    const v1 = vals[0], v2 = vals[1];
    return dice.filter(d => d === v1).length === 3 ? [v1, v2] : [v2, v1];
}

// Returns values to keep as values above 3
export function keepFacesAbove3(dice: DieValue[]): boolean[] {
    return dice.map(d => d > 3);
}

// Returns values to keep as values that are a part of a two ended straight
export function keepTwoEndedStraightFaces(dice: DieValue[]): boolean[] {
    const keep = [false, false, false, false, false];
    const kept = new Set<number>();
    for (let i = 0; i < 5; i++) {
        if (dice[i] >= 2 && dice[i] <= 5 && !kept.has(dice[i])) {
            keep[i] = true;
            kept.add(dice[i]);
        }
    }
    return keep;
}

// Returns the large straight pattern of the given roll if it contains part of a large straight
export function getLargeStraightGapPattern(dice: DieValue[]): number {
    const s = new Set(dice);
    if (s.has(1) && s.has(3) && s.has(4) && s.has(5)) return 1;
    if (s.has(1) && s.has(2) && s.has(4) && s.has(5)) return 2;
    if (s.has(1) && s.has(2) && s.has(3) && s.has(5)) return 3;
    if (s.has(2) && s.has(4) && s.has(5) && s.has(6)) return 4;
    if (s.has(2) && s.has(3) && s.has(5) && s.has(6)) return 5;
    if (s.has(2) && s.has(3) && s.has(4) && s.has(6)) return 6;
    return -1;
}

// Given a roll and the large straight pattern, returns the values to keep as the values that are a part of the pattern
export function keepLargeStraightPatternFaces(dice: DieValue[], pattern: number): boolean[] {
    const keep = [false, false, false, false, false];
    const targets: Record<number, number[]> = {
        1: [1, 3, 4, 5], 2: [1, 2, 4, 5], 3: [1, 2, 3, 5], 4: [2, 4, 5, 6], 5: [2, 3, 5, 6], 6: [2, 3, 4, 6]
    };
    const t = targets[pattern] ?? [];
    const kept = new Set<number>();
    for (let i = 0; i < 5; i++) {
        if (t.includes(dice[i]) && !kept.has(dice[i])) {
            keep[i] = true;
            kept.add(dice[i]);
        }
    }
    return keep;
}
