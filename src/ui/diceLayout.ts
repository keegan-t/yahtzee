import { DICE_COUNT } from "../engine/constants";
import type { TableDieLayout } from "./render";

export type TableSide = "human" | "bot";

const MIN_DIE_CLEARANCE_X = 12.5;
const MIN_DIE_CLEARANCE_Y = 13.5;

const START_ROW_Y: Record<TableSide, number> = {
    human: 90,
    bot: 10
};

const HOME_ROW_Y: Record<TableSide, number> = {
    ...START_ROW_Y
};

export function createLineLayout(side: TableSide): TableDieLayout[] {
    const startX = 20;
    const stepX = 15;
    const y = START_ROW_Y[side];

    return Array.from({ length: DICE_COUNT }, (_, index) => ({
        x: startX + index * stepX,
        y,
        rotation: 0
    }));
}

function getSideBounds(): { minX: number; maxX: number; minY: number; maxY: number } {
    return { minX: 12, maxX: 88, minY: 24, maxY: 63 };
}

function randomInRange(min: number, max: number): number {
    return min + Math.random() * (max - min);
}

function overlaps(a: TableDieLayout, b: TableDieLayout): boolean {
    return Math.abs(a.x - b.x) < MIN_DIE_CLEARANCE_X && Math.abs(a.y - b.y) < MIN_DIE_CLEARANCE_Y;
}

function createFallbackTablePositions(): TableDieLayout[] {
    const positions = [
        { x: 18, y: 22 },
        { x: 36, y: 24 },
        { x: 54, y: 22 },
        { x: 72, y: 24 },
        { x: 45, y: 42 }
    ];

    return positions.map(({ x, y }) => ({ x, y, rotation: 0 }));
}

function generateRandomDieLayout(occupied: TableDieLayout[]): TableDieLayout | null {
    const bounds = getSideBounds();

    for (let attempt = 0; attempt < 180; attempt += 1) {
        const candidate: TableDieLayout = {
            x: randomInRange(bounds.minX, bounds.maxX),
            y: randomInRange(bounds.minY, bounds.maxY),
            rotation: randomInRange(-18, 18)
        };

        if (occupied.every((existing) => !overlaps(candidate, existing))) {
            return candidate;
        }
    }

    return null;
}

export function createRolledTablePositions(): TableDieLayout[] {
    for (let layoutAttempt = 0; layoutAttempt < 30; layoutAttempt += 1) {
        const positions: TableDieLayout[] = [];
        let failed = false;

        for (let index = 0; index < DICE_COUNT; index += 1) {
            const candidate = generateRandomDieLayout(positions);
            if (!candidate) {
                failed = true;
                break;
            }

            positions.push(candidate);
        }

        if (!failed && positions.length === DICE_COUNT) {
            return positions;
        }
    }

    return createFallbackTablePositions();
}

function createHomeRowLayout(side: TableSide, slot: number): TableDieLayout {
    const rowWidth = 48;
    const startX = 50 - rowWidth / 2;
    const stepX = DICE_COUNT > 1 ? rowWidth / (DICE_COUNT - 1) : 0;

    return {
        x: startX + slot * stepX,
        y: HOME_ROW_Y[side],
        rotation: 0
    };
}

export function getNextHoldOrder(previousOrder: number[], previousHeld: boolean[], nextHeld: boolean[]): number[] {
    const nextOrder = previousOrder.filter((index) => nextHeld[index]);

    for (let index = 0; index < DICE_COUNT; index += 1) {
        if (nextHeld[index] && !previousHeld[index] && !nextOrder.includes(index)) {
            nextOrder.push(index);
        }
    }

    return nextOrder;
}

export function buildDiceLayout(
    tablePositions: TableDieLayout[],
    held: boolean[],
    holdOrder: number[],
    side: TableSide
): TableDieLayout[] {
    const nextLayout = tablePositions.map((position) => ({ ...position }));
    const orderedHeld = holdOrder.filter((index) => held[index]);

    orderedHeld.forEach((dieIndex, slot) => {
        nextLayout[dieIndex] = createHomeRowLayout(side, slot);
    });

    return nextLayout;
}
