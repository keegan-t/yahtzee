import "./styles.css";
import { chooseBotAction } from "./ai/strategy";
import { CATEGORIES, MAX_ROLLS_PER_TURN } from "./engine/constants";
import { applyCategory, availableCategories, createInitialGameState, rollDice, toggleHold } from "./engine/game";
import { isYahtzeeRoll } from "./engine/scoring";
import type { CategoryId, DieValue, Difficulty, GameState } from "./engine/types";
import { buildDiceLayout, createLineLayout, createRolledTablePositions, getNextHoldOrder } from "./ui/diceLayout";
import { renderShareImage } from "./ui/shareImage";
import { renderApp } from "./ui/render";
import type { TableDieLayout } from "./ui/render";

const rootElement = document.querySelector<HTMLElement>("#app");

if (!rootElement) {
    throw new Error("Unable to mount app. Missing #app root node.");
}

const root = rootElement;

let state: GameState = createInitialGameState();
const DIFFICULTIES: Difficulty[] = ["beginner", "advanced", "keegan", "max"];
const savedDifficulty = localStorage.getItem("difficulty") as Difficulty;
let difficulty: Difficulty = DIFFICULTIES.includes(savedDifficulty) ? savedDifficulty : "beginner";
let botTimer: number | null = null;
let lastBotScoredCategory: CategoryId | null = null;
const BOT_ACTION_DELAY_MS = 1100;
const BOT_HOLD_STAGGER_MS = 500;
let tablePositions: TableDieLayout[] = createLineLayout("human");
let holdOrder: number[] = [];
let diceLayout: TableDieLayout[] = buildDiceLayout(tablePositions, state.held, holdOrder, "human");
let yahtzeeGlowActive = false;
let yahtzeeAnimationPromise: Promise<void> = Promise.resolve();

type TableSide = "human" | "bot";

function getActiveSide(currentState: GameState): TableSide {
    return currentState.activePlayerIndex === 0 ? "human" : "bot";
}

function update(nextState: GameState): void {
    const previousState = state;
    const previousSide = getActiveSide(previousState);
    const nextSide = getActiveSide(nextState);
    const didTurnChange = previousState.activePlayerIndex !== nextState.activePlayerIndex;
    const didRoll = nextState.rollsLeft === previousState.rollsLeft - 1;
    const didHoldChange = previousState.held.some((value, index) => value !== nextState.held[index]);

    if (didTurnChange) {
        holdOrder = [];
        tablePositions = createLineLayout(nextSide);
        diceLayout = buildDiceLayout(tablePositions, nextState.held, holdOrder, nextSide);
    } else if (didRoll) {
        tablePositions = createRolledTablePositions();
        holdOrder = getNextHoldOrder(holdOrder, previousState.held, nextState.held);
        diceLayout = buildDiceLayout(tablePositions, nextState.held, holdOrder, previousSide);
    } else if (didHoldChange) {
        holdOrder = getNextHoldOrder(holdOrder, previousState.held, nextState.held);
        diceLayout = buildDiceLayout(tablePositions, nextState.held, holdOrder, previousSide);
    }

    state = nextState;
    render();

    if (didRoll && isYahtzeeRoll(nextState.dice as DieValue[])) {
        window.setTimeout(triggerYahtzeeAnimation, 350);
    }

    if (state.activePlayerIndex === 1 && !state.winner) {
        queueBotTurn();
    }
}

function clearBotTimer(): void {
    if (botTimer !== null) {
        window.clearTimeout(botTimer);
        botTimer = null;
    }
}

function queueBotTurn(): void {
    clearBotTimer();
    botTimer = window.setTimeout(async () => {
        await yahtzeeAnimationPromise;
        const options = availableCategories(state, 1);
        if (options.length === 0) {
            return;
        }

        if (state.rollsLeft === MAX_ROLLS_PER_TURN) {
            update(rollDice(state));
            return;
        }

        const action = await chooseBotAction(state, options, difficulty);

        if (action.type === "score") {
            lastBotScoredCategory = action.category;
            update(applyCategory(state, action.category));
            return;
        }

        const diceToToggle: number[] = [];
        action.hold.forEach((held, index) => {
            if (state.held[index] !== held) {
                diceToToggle.push(index);
            }
        });

        if (diceToToggle.length === 0) {
            update(rollDice(state));
            return;
        }

        let holdState = state;
        diceToToggle.forEach((dieIndex, order) => {
            window.setTimeout(() => {
                holdState = toggleHold(holdState, dieIndex);
                update(holdState);
            }, order * BOT_HOLD_STAGGER_MS);
        });

        window.setTimeout(() => {
            update(rollDice(holdState));
        }, (diceToToggle.length - 1) * BOT_HOLD_STAGGER_MS + BOT_ACTION_DELAY_MS);
    }, BOT_ACTION_DELAY_MS);
}

function triggerYahtzeeAnimation(): void {
    if (yahtzeeGlowActive) return;

    yahtzeeAnimationPromise = new Promise<void>(resolveAnim => {
        const banner = document.createElement("div");
        banner.className = "yahtzee-banner";
        banner.textContent = "YAHTZEE!";
        const surface = root.querySelector<HTMLElement>(".table-surface");
        (surface ?? document.body).appendChild(banner);

        yahtzeeGlowActive = true;
        root.querySelectorAll<HTMLElement>(".table-die").forEach(el => el.classList.add("yahtzee-glow"));

        setTimeout(() => {
            banner.remove();
            yahtzeeGlowActive = false;

            // Lock current animated gold values as inline styles before removing the class,
            // so stripping the class (and its animation) causes no visual snap.
            root.querySelectorAll<HTMLElement>(".table-die").forEach(el => {
                const face = el.querySelector<HTMLElement>(".die-face");
                if (!face) return;
                const cs = getComputedStyle(face);
                face.style.borderColor = cs.borderColor;
                face.style.boxShadow = cs.boxShadow;
                face.style.transition = "border-color 500ms ease, box-shadow 500ms ease";
                el.classList.remove("yahtzee-glow");
            });

            void root.getBoundingClientRect(); // flush layout

            // Removing the inline overrides triggers a real property transition from gold -> normal.
            requestAnimationFrame(() => {
                root.querySelectorAll<HTMLElement>(".table-die .die-face").forEach(face => {
                    (face as HTMLElement).style.borderColor = "";
                    (face as HTMLElement).style.boxShadow = "";
                });
                setTimeout(() => {
                    render();
                    resolveAnim();
                }, 520);
            });
        }, 1700);
    });
}

function render(): void {
    const flashCategory = lastBotScoredCategory;
    lastBotScoredCategory = null;
    renderApp(
        root,
        state,
        {
            onRoll: () => {
                if (state.activePlayerIndex !== 0 || state.held.every(Boolean)) {
                    return;
                }
                update(rollDice(state));
            },
            onToggleHold: (index) => {
                if (state.activePlayerIndex !== 0) {
                    return;
                }
                update(toggleHold(state, index));
            },
            onSelectCategory: (category) => {
                if (state.activePlayerIndex !== 0 || !CATEGORIES.find((item) => item.id === category)) {
                    return;
                }
                update(applyCategory(state, category));
            },
            onRestart: () => {
                clearBotTimer();
                const restartedState = createInitialGameState();
                holdOrder = [];
                tablePositions = createLineLayout("human");
                diceLayout = buildDiceLayout(tablePositions, restartedState.held, holdOrder, "human");
                update(restartedState);
            },
            onDifficultyChange: (nextDifficulty) => {
                difficulty = nextDifficulty;
                localStorage.setItem("difficulty", difficulty);
                render();
            },
            onCopyResults: () => {
                const btn = root.querySelector<HTMLButtonElement>("#copyResultsBtn");
                renderShareImage(state)
                    .then(() => {
                        if (btn) {
                            btn.textContent = "Copied!";
                            btn.disabled = true;
                            window.setTimeout(() => {
                                btn.textContent = "Copy Results";
                                btn.disabled = false;
                            }, 1000);
                        }
                    })
                    .catch(() => {
                        if (btn) {
                            btn.textContent = "Failed - check clipboard permissions";
                        }
                    });
            }
        },
        difficulty,
        diceLayout,
        flashCategory
    );
    if (yahtzeeGlowActive) {
        root.querySelectorAll<HTMLElement>(".table-die").forEach(el => el.classList.add("yahtzee-glow"));
    }

}

render();
