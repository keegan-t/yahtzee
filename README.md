# <img src="/public/icon.svg" height="40" align="top" alt=""> Yahtzee

A single-player Yahtzee game where you compete against an AI opponent. Choose the bots skill level and try to outscore it across all 13 categories.

**[Play on keegant.dev →](https://yahtzee.keegant.dev)**

## Features

- Polished visual experience with animated dice to feel like a real game
- Four AI skill levels - Beginner, Advanced, Keegan, and MAX
- Share results - copy a PNG scorecard to your clipboard after the game ends
- Full standard Yahtzee rules including Joker scoring
- Responsive layout - playable on desktop and mobile

## Scoring

The scoresheet has 13 categories split into upper and lower sections.

| Category | Score |
|---|---|
| Ones through Sixes | Sum of that face's dice |
| Three of a Kind | Sum of all five dice |
| Four of a Kind | Sum of all five dice |
| Full House | 25 |
| Small Straight (4 in a row) | 30 |
| Large Straight (5 in a row) | 40 |
| Yahtzee (five of a kind) | 50 |
| Chance | Sum of all five dice |

Score **63 or more** in the upper section to earn a **+35 bonus**.

Each Yahtzee after the first scores **+100 as a Joker Bonus**. If the Yahtzee category is already filled, joker rules apply - the extra Yahtzee can score in any lower section category or the corresponding upper section.

## Skill Levels

| Level    | Strategy                                                        |
|----------|-----------------------------------------------------------------|
| Beginner | Scores greedily after one roll                                  |
| Advanced | Holds matching dice and chases combinations before scoring      |
| Keegan   | Weighs category value, upper bonus progress, and endgame timing |
| MAX      | Mathematically optimal moves based on the complete game tree    |
