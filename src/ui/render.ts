import { CATEGORIES, UPPER_CATEGORIES } from "../engine/constants";
import { availableCategories, getPotentialScore } from "../engine/game";
import { calculateTotals, calculateUpperProgress } from "../engine/scoring";
import type { CategoryId, Difficulty, GameState, PlayerState, ScoreTotals } from "../engine/types";

export interface UIActions {
    onRoll: () => void;
    onToggleHold: (index: number) => void;
    onSelectCategory: (category: CategoryId) => void;
    onRestart: () => void;
    onDifficultyChange: (difficulty: Difficulty) => void;
    onCopyResults: () => void;
}

export interface TableDieLayout {
    x: number;
    y: number;
    rotation: number;
}

function captureDiePositions(root: HTMLElement): Map<number, DOMRect> {
    const positions = new Map<number, DOMRect>();

    root.querySelectorAll<HTMLButtonElement>("[data-die-index]").forEach((button) => {
        const index = Number(button.dataset.dieIndex);
        if (Number.isNaN(index)) {
            return;
        }
        positions.set(index, button.getBoundingClientRect());
    });

    return positions;
}

function animateDiceMovement(root: HTMLElement, previousPositions: Map<number, DOMRect>): void {
    if (previousPositions.size === 0) {
        return;
    }

    const movingDice: Array<{ button: HTMLButtonElement; baseTransform: string }> = [];

    root.querySelectorAll<HTMLButtonElement>("[data-die-index]").forEach((button) => {
        const index = Number(button.dataset.dieIndex);
        if (Number.isNaN(index)) {
            return;
        }

        const previousRect = previousPositions.get(index);
        if (!previousRect) {
            return;
        }

        const nextRect = button.getBoundingClientRect();
        const deltaX = previousRect.left - nextRect.left;
        const deltaY = previousRect.top - nextRect.top;

        if (Math.abs(deltaX) < 0.5 && Math.abs(deltaY) < 0.5) {
            return;
        }

        const baseTransform = button.style.transform || "translate(-50%, -50%)";
        button.style.transition = "none";
        button.style.willChange = "transform";
        button.style.transform = `translate(${deltaX}px, ${deltaY}px) ${baseTransform}`;
        movingDice.push({ button, baseTransform });
    });

    if (movingDice.length === 0) {
        return;
    }

    // Force layout so the browser commits the inverted starting transform before animating.
    void root.getBoundingClientRect();

    window.requestAnimationFrame(() => {
        movingDice.forEach(({ button, baseTransform }) => {
            button.style.transition = "transform 320ms cubic-bezier(0.22, 1, 0.36, 1)";
            button.style.transform = baseTransform;

            const clearTransition = (event: TransitionEvent) => {
                if (event.propertyName !== "transform") {
                    return;
                }

                button.style.transition = "";
                button.style.willChange = "";
            };

            button.addEventListener("transitionend", clearTransition, { once: true });
        });
    });
}

export function renderApp(
    root: HTMLElement,
    state: GameState,
    actions: UIActions,
    difficulty: Difficulty,
    diceLayout: TableDieLayout[],
    lastBotScore: CategoryId | null = null
): void {
    const previousDiePositions = captureDiePositions(root);
    const activePlayer = state.players[state.activePlayerIndex];
    const isHumanTurn = state.activePlayerIndex === 0;
    const allDiceHeld = state.held.every(Boolean);
    const humanAvailable = availableCategories(state, 0);
    const canHoldDice = isHumanTurn && state.rollsLeft < 3 && state.rollsLeft > 0 && !state.winner;

    root.innerHTML = `
    <main class="layout">
        <header class="header">
            <h1>Yahtzee</h1>
            <p class="round-pill">Round ${state.round} / ${CATEGORIES.length}</p>
        </header>
    
        <section class="table-layout">
            <section class="play-area">
                <div class="playfield-shell">
                    <section class="table-panel table-panel--controls">
                        <section class="controls">
                            <button id="diffInfoBtn" type="button" class="info-btn" aria-label="About difficulty levels">?</button>
                            <label for="difficulty">Bot Skill</label>
                            <select id="difficulty">
                                <option value="beginner" ${difficulty === "beginner" ? "selected" : ""}>Beginner</option>
                                <option value="advanced" ${difficulty === "advanced" ? "selected" : ""}>Advanced</option>
                                <option value="keegan" ${difficulty === "keegan" ? "selected" : ""}>Keegan</option>
                                <option value="max" ${difficulty === "max" ? "selected" : ""}>MAX</option>
                            </select>
                            <button id="restartBtn" type="button">New Game</button>
                        </section>
    
                        <section class="status">
                            <p><strong>Turn:</strong> ${activePlayer.name}</p>
                            <p><strong>Rolls Left:</strong> ${state.rollsLeft}</p>
                        </section>
                    </section>
    
                    <section class="table-panel table-surface" aria-label="Yahtzee table">
                        <div class="table-side table-side--bot">
                            <span class="table-side__label">Bot</span>
                        </div>
    
                        <div class="table-side table-side--human">
                            <span class="table-side__label">You</span>
                        </div>
    
                        <section class="dice-stage" aria-label="Dice">
                            ${state.dice
                                .map((value, index) => {
                                    const layout = diceLayout[index] ?? {
                                        x: 20 + index * 15,
                                        y: isHumanTurn ? 90 : 10,
                                        rotation: 0
                                    };

                                return `
                                    <button
                                            class="table-die ${state.held[index] ? "held" : ""}"
                                    data-die-index="${index}"
                                    style="left: ${layout.x}%; top: ${layout.y}%; transform: translate(-50%, -50%) rotate(${layout.rotation}deg);"
                                    ${!canHoldDice ? "disabled" : ""}
                                    type="button"
                                    aria-label="Die ${index + 1}: ${value}${state.held[index] ? ", held" : ""}"
                                    >
                                    <span class="die-face" aria-hidden="true">${renderDiePips(value)}</span>
                                    </button>
                                `;
                                }).join("")
                            }
                        </section>
    
                        <section class="turn-actions">
                            <button id="rollBtn" type="button" ${!isHumanTurn || state.rollsLeft <= 0 || state.winner || allDiceHeld ? "disabled" : ""}>Roll Dice</button>
                        </section>
                    </section>
                </div>
    
                ${
                    state.winner
                        ? `<section class="result">
                            <h2>${state.winner === "draw" ? "Draw" : state.winner === "human" ? "You Win!" : "Bot Wins"}</h2>
                            <button id="copyResultsBtn" type="button">Copy Results</button>
                        </section>`
                        : ""
                }
            </section>
    
            <aside class="sheet-area">
                <section class="table-panel scoresheet-panel">
                    <div class="scoresheet-panel__header">
                        <h2 class="scoresheet-panel__title">Scoresheet</h2>
                        ${renderHeaderJokers(state.players[0].yahtzeeBonusCount, state.players[1].yahtzeeBonusCount)}
                    </div>
                    ${renderScoreSheet(state, humanAvailable, isHumanTurn, lastBotScore)}
                </section>
            </aside>
        </section>
    </main>
    
    <div id="diffModal" class="modal-overlay" hidden>
        <div class="modal">
            <div class="modal__header">
                <h2 class="modal__title">Bot Skill Levels</h2>
                <button id="diffModalClose" type="button" class="modal__close" aria-label="Close">×</button>
            </div>
            <div class="modal__strategies">
                <div class="strategy-card">
                    <div class="strategy-card__header">
                        <span class="strategy-card__name">Beginner</span>
                        <span class="strategy-card__stats">Averages 115 &plusmn; 28</span>
                    </div>
                    <p class="strategy-card__desc">Rolls once, then picks the highest scoring available box from that single roll. No planning or pattern recognition - only immediate value.</p>
                </div>
                <div class="strategy-card">
                    <div class="strategy-card__header">
                        <span class="strategy-card__name">Advanced</span>
                        <span class="strategy-card__stats">Averages 188 &plusmn; 42</span>
                    </div>
                    <p class="strategy-card__desc">Uses up to three rolls with simple pattern matching: always takes straights and full house, holds matching dice to aim for four of a kind or Yahtzee, and keeps high value dice to build toward the upper section bonus.</p>
                </div>
                <div class="strategy-card">
                    <div class="strategy-card__header">
                        <span class="strategy-card__name">Keegan</span>
                        <span class="strategy-card__stats">Averages 231 &plusmn; 55</span>
                    </div>
                    <p class="strategy-card__desc">A hand-crafted strategy built entirely through intuition and trial &amp; error, no probability or math involved. Developed by playing games and tracking patterns, then iteratively coding and refining: general pattern recognition, upper bonus tracking, scratch order tuning, chance thresholds, and case by case micromanagement.</p>
                </div>
                <div class="strategy-card">
                    <div class="strategy-card__header">
                        <span class="strategy-card__name">MAX</span>
                        <span class="strategy-card__stats">Averages 254 &plusmn; 60</span>
                    </div>
                    <p class="strategy-card__desc">Queries an optimal Yahtzee oracle for every decision - <a href="https://www-set.win.tue.nl/~wstomv/misc/yahtzee/osyp.php" target="_blank" rel="noopener">osyp.php</a>, built by Tom Verhoeff using dynamic programming over the complete game tree. Each move is mathematically optimal. Expect a brief pause while the bot thinks.</p>
                </div>
            </div>
        </div>
    </div>
  `;

    root.querySelector("#rollBtn")?.addEventListener("click", actions.onRoll);
    root.querySelector("#restartBtn")?.addEventListener("click", actions.onRestart);
    root.querySelector("#copyResultsBtn")?.addEventListener("click", actions.onCopyResults);

    const modal = root.querySelector("#diffModal") as HTMLElement;
    root.querySelector("#diffInfoBtn")?.addEventListener("click", () => {
        modal.hidden = false;
    });
    root.querySelector("#diffModalClose")?.addEventListener("click", () => {
        modal.hidden = true;
    });
    modal?.addEventListener("click", (e) => {
        if (e.target === modal) modal.hidden = true;
    });

    root.querySelector("#difficulty")?.addEventListener("change", (event) => {
        const target = event.target as HTMLSelectElement;
        actions.onDifficultyChange(target.value as Difficulty);
    });

    root.querySelectorAll<HTMLButtonElement>("[data-die-index]").forEach((button) => {
        button.addEventListener("click", () => {
            const index = Number(button.dataset.dieIndex);
            actions.onToggleHold(index);
        });
    });

    root.querySelectorAll<HTMLElement>("[data-category-id]").forEach((cell) => {
        cell.addEventListener("click", () => {
            const category = cell.dataset.categoryId as CategoryId;
            actions.onSelectCategory(category);
        });

        cell.addEventListener("keydown", (event) => {
            if (event.key !== "Enter" && event.key !== " ") {
                return;
            }

            event.preventDefault();
            const category = cell.dataset.categoryId as CategoryId;
            actions.onSelectCategory(category);
        });
    });

    animateDiceMovement(root, previousDiePositions);
}

function renderScoreSheet(state: GameState, available: CategoryId[], canSelect: boolean, lastBotScore: CategoryId | null = null): string {
    const human = state.players[0];
    const bot = state.players[1];
    const humanTotals = calculateTotals(human);
    const botTotals = calculateTotals(bot);
    const humanUpperStarted = UPPER_CATEGORIES.some((category) => human.scoreSheet[category] !== null);
    const botUpperStarted = UPPER_CATEGORIES.some((category) => bot.scoreSheet[category] !== null);
    const humanHasScores = CATEGORIES.some((category) => human.scoreSheet[category.id] !== null);
    const botHasScores = CATEGORIES.some((category) => bot.scoreSheet[category.id] !== null);
    const previewScores = new Map<CategoryId, number>(
        available.map((category) => [category, getPotentialScore(state, category)])
    );

    return `
    <div class="scoresheet-wrap">
      <table class="scoresheet">
        <thead>
          <tr>
            <th>Category</th>
            <th>You</th>
            <th>Bot</th>
          </tr>
        </thead>
        <tbody>
        ${CATEGORIES.map((category) => {
        const humanValue = human.scoreSheet[category.id];
        const botValue = bot.scoreSheet[category.id];
        const selectable = canSelect && available.includes(category.id) && state.rollsLeft < 3;
        const preview = previewScores.get(category.id) ?? 0;
        const categoryRow = `
            <tr>
              <th>${category.label}</th>
              ${renderHumanScoreCell(category.id, category.label, humanValue, selectable, preview)}
              <td class="score-cell score-cell--bot${category.id === lastBotScore ? " score-cell--flash" : ""}">${botValue ?? ""}</td>
            </tr>
          `;

        if (category.id !== "sixes") {
            return categoryRow;
        }

        return `${categoryRow}
            <tr class="scoresheet-summary-row scoresheet-summary-row--start">
              <th>Upper Sum</th>
              <td class="score-cell score-cell--human"><span class="score-cell-value">${renderUpperSum(state.players[0], humanUpperStarted, humanTotals)}</span></td>
              <td class="score-cell score-cell--bot"><span class="score-cell-value">${renderUpperSum(state.players[1], botUpperStarted, botTotals)}</span></td>
            </tr>
            <tr class="scoresheet-summary-row scoresheet-summary-row--end">
              <th>Bonus</th>
              <td class="score-cell score-cell--human"><span class="score-cell-value">${renderUpperBonus(state.players[0], humanTotals)}</span></td>
              <td class="score-cell score-cell--bot"><span class="score-cell-value">${renderUpperBonus(state.players[1], botTotals)}</span></td>
            </tr>`;
    }).join("")}
        <tr class="scoresheet-total-row scoresheet-total-row--start">
          <th>Total Score</th>
          <td class="score-cell score-cell--human"><span class="score-cell-value">${humanHasScores ? humanTotals.grandTotal : ""}</span></td>
          <td class="score-cell score-cell--bot"><span class="score-cell-value">${botHasScores ? botTotals.grandTotal : ""}</span></td>
        </tr>
        </tbody>
      </table>
    </div>
  `;
}

function renderHeaderJokers(humanJokers: number, botJokers: number): string {
    return `
    <span class="scoresheet-joker-cell" aria-label="You: ${humanJokers} joker bonus${humanJokers === 1 ? "" : "es"}">${humanJokers > 0 ? "🃏".repeat(humanJokers) : ""}</span>
    <span class="scoresheet-joker-cell" aria-label="Bot: ${botJokers} joker bonus${botJokers === 1 ? "" : "es"}">${botJokers > 0 ? "🃏".repeat(botJokers) : ""}</span>
  `;
}

function renderHumanScoreCell(
    category: CategoryId,
    categoryLabel: string,
    value: number | null,
    selectable: boolean,
    preview: number
): string {
    const classes = ["score-cell", "score-cell--human"];

    if (value !== null) {
        classes.push("score-cell--locked");
        return `
      <td class="${classes.join(" ")}">
        <span class="score-cell-value">${value}</span>
      </td>
    `;
    }

    const isPositivePreview = selectable && preview > 0;
    const isZeroPreview = selectable && preview === 0;

    if (selectable) {
        classes.push("score-cell--selectable");
    } else {
        classes.push("score-cell--empty");
    }

    if (isPositivePreview) {
        classes.push("score-cell--positive");
    }

    if (isZeroPreview) {
        classes.push("score-cell--zero");
    }

    return `
    <td
      class="${classes.join(" ")}"
      ${selectable ? `data-category-id="${category}"` : ""}
      ${selectable ? 'role="button" tabindex="0"' : ""}
      aria-label="${selectable ? `Score ${preview} in ${categoryLabel}` : `Unavailable ${categoryLabel} slot`}"
    >
      <span class="score-cell-value">${selectable ? preview : ""}</span>
    </td>
  `;
}

function renderDiePips(value: number): string {
    const activePips = getPipPositions(value);

    return Array.from({ length: 9 }, (_, index) => {
        const isActive = activePips.includes(index);
        return `<span class="pip ${isActive ? "pip--active" : ""}"></span>`;
    }).join("");
}

function renderUpperSum(player: PlayerState, hasStarted: boolean, totals: ScoreTotals): string {
    if (!hasStarted) {
        return "";
    }

    const progress = calculateUpperProgress(player);
    const progressText = progress.difference === 0 ? "(+0)" : `(${progress.difference > 0 ? "+" : ""}${progress.difference})`;

    return `${totals.upperSubtotal} ${progressText}`;
}

function renderUpperBonus(player: PlayerState, totals: ScoreTotals): string {
    if (totals.upperBonus > 0) {
        return String(totals.upperBonus);
    }

    const upperCompleted = UPPER_CATEGORIES.every((category) => player.scoreSheet[category] !== null);
    return upperCompleted ? "0" : "";
}

function getPipPositions(value: number): number[] {
    switch (value) {
        case 1:
            return [4];
        case 2:
            return [0, 8];
        case 3:
            return [0, 4, 8];
        case 4:
            return [0, 2, 6, 8];
        case 5:
            return [0, 2, 4, 6, 8];
        case 6:
            return [0, 2, 3, 5, 6, 8];
        default:
            return [4];
    }
}
