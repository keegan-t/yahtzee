import { describe, it } from "vitest";
import { applyCategory, availableCategories, createInitialGameState, rollDice, toggleHold } from "../engine/game";
import { calculateTotals } from "../engine/scoring";
import type { GameState } from "../engine/types";
import { STRATEGIES } from "./strategy";
import type { BotStrategy } from "./strategy";
import { keeganStrategy } from "./keegan";

async function playTurn(state: GameState, strategy: BotStrategy): Promise<GameState> {
    state = rollDice(state);

    while (state.rollsLeft > 0) {
        const available = availableCategories(state, state.activePlayerIndex);
        const action = await strategy(state, available);

        if (action.type === "score") {
            return applyCategory(state, action.category);
        }

        let next = state;
        action.hold.forEach((held, i) => {
            if (next.held[i] !== held) next = toggleHold(next, i);
        });
        state = rollDice(next);
    }

    const available = availableCategories(state, state.activePlayerIndex);
    const action = await strategy(state, available);
    const category = action.type === "score" ? action.category : available[0];
    return applyCategory(state, category);
}

async function simulateGame(strategy: BotStrategy): Promise<[number, number]> {
    let state = createInitialGameState();
    while (!state.winner) {
        state = await playTurn(state, strategy);
    }
    return [calculateTotals(state.players[0]).grandTotal, calculateTotals(state.players[1]).grandTotal];
}

export async function runBenchmark(label: string, strategy: BotStrategy, games = 1000): Promise<void> {
    const scores: number[] = [];
    const start = Date.now();

    for (let i = 0; i < games; i++) {
        const [a, b] = await simulateGame(strategy);
        scores.push(a, b);
    }

    const n = scores.length;
    const avg = scores.reduce((sum, s) => sum + s, 0) / n;
    const min = Math.min(...scores);
    const max = Math.max(...scores);
    const stddev = Math.sqrt(scores.reduce((sum, s) => sum + (s - avg) ** 2, 0) / n);
    const pct = (count: number) => ((count / n) * 100).toFixed(1) + "%";
    const elapsed = ((Date.now() - start) / 1000).toFixed(2) + "s";

    console.log(
        `[${label}]  games=${n}  avg=${avg.toFixed(1)}  σ=${stddev.toFixed(1)}` +
        `  min=${min}  max=${max}  >150=${pct(scores.filter(s => s >= 150).length)}` +
        `  >200=${pct(scores.filter(s => s >= 200).length)}  (${elapsed})`
    );
}

describe("strategy benchmark", () => {
    it("beginner", async () => {
        await runBenchmark("beginner", STRATEGIES.beginner);
    });
    it("advanced", async () => {
        await runBenchmark("advanced", STRATEGIES.advanced);
    });
    it("keegan", async () => {
        await runBenchmark("keegan", keeganStrategy);
    });
});
