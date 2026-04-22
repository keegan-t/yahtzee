import { describe, expect, it } from "vitest";
import { buildDiceLayout, createLineLayout, createRolledTablePositions, getNextHoldOrder } from "./diceLayout";

function overlaps(a: { x: number; y: number }, b: { x: number; y: number }): boolean {
    return Math.abs(a.x - b.x) < 12.5 && Math.abs(a.y - b.y) < 13.5;
}

describe("getNextHoldOrder", () => {
    it("appends newly held dice to the right in the order they were selected", () => {
        let holdOrder: number[] = [];
        let held = [false, false, false, false, false];

        let nextHeld = [false, false, true, false, false];
        holdOrder = getNextHoldOrder(holdOrder, held, nextHeld);
        held = nextHeld;

        nextHeld = [true, false, true, false, false];
        holdOrder = getNextHoldOrder(holdOrder, held, nextHeld);
        held = nextHeld;

        nextHeld = [true, false, true, false, true];
        holdOrder = getNextHoldOrder(holdOrder, held, nextHeld);

        expect(holdOrder).toEqual([2, 0, 4]);
    });

    it("shifts remaining held dice left when one leaves the row", () => {
        const holdOrder = getNextHoldOrder([2, 0, 4], [true, false, true, false, true], [true, false, false, false, true]);
        expect(holdOrder).toEqual([0, 4]);
    });
});

describe("buildDiceLayout", () => {
    it("returns released dice to their original table positions", () => {
        const tablePositions = [
            { x: 12, y: 28, rotation: -8 },
            { x: 29, y: 33, rotation: 12 },
            { x: 44, y: 21, rotation: -3 },
            { x: 62, y: 40, rotation: 9 },
            { x: 78, y: 27, rotation: -15 }
        ];

        const heldLayout = buildDiceLayout(tablePositions, [true, false, true, false, false], [2, 0], "human");
        const releasedLayout = buildDiceLayout(tablePositions, [false, false, true, false, false], [2], "human");

        expect(heldLayout[0]).toEqual({ x: 38, y: 90, rotation: 0 });
        expect(heldLayout[2]).toEqual({ x: 26, y: 90, rotation: 0 });
        expect(releasedLayout[0]).toEqual(tablePositions[0]);
        expect(releasedLayout[2]).toEqual({ x: 26, y: 90, rotation: 0 });
    });

    it("keeps unheld dice on their table positions and uses the active side row", () => {
        const tablePositions = createLineLayout("bot");
        const layout = buildDiceLayout(tablePositions, [false, true, false, true, false], [3, 1], "bot");

        expect(layout[0]).toEqual(tablePositions[0]);
        expect(layout[3]).toEqual({ x: 26, y: 10, rotation: 0 });
        expect(layout[1]).toEqual({ x: 38, y: 10, rotation: 0 });
    });
});

describe("createRolledTablePositions", () => {
    it.each(["human", "bot"] as const)("creates five valid non-colliding board positions for %s rolls", (_side) => {
        for (let attempt = 0; attempt < 25; attempt += 1) {
            const positions = createRolledTablePositions();

            expect(positions).toHaveLength(5);

            for (let index = 0; index < positions.length; index += 1) {
                expect(positions[index].x).toBeGreaterThanOrEqual(12);
                expect(positions[index].x).toBeLessThanOrEqual(88);
                expect(positions[index].y).toBeGreaterThanOrEqual(16);
                expect(positions[index].y).toBeLessThanOrEqual(63);

                for (let otherIndex = index + 1; otherIndex < positions.length; otherIndex += 1) {
                    expect(overlaps(positions[index], positions[otherIndex])).toBe(false);
                }
            }
        }
    });
});
