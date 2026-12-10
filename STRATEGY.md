# Strategy: slow trend-following on BTC-quoted closes

## The decision rule

For each asset (ETH, SOL, RAY quoted in BTC) the bot keeps the history of
closes and computes one number per candle: the return of the close over
the previous 16 candles (4 hours), in basis points, with exact integer
math (prices are pBTC strings, compared as big integers).

- **Buy 40% of total holdings** when that 4-hour return is at least
  **+0.50%** and the bot holds none of the asset.
- **Sell 100%** when that 4-hour return falls to **-2.50%** or worse while
  holding the asset.
- **Otherwise hold.** No other rule, no stop-loss beyond the reversal
  exit, no re-entry while held, no lookahead, no randomness.

## Why this shape

The score is `final BTC x (1 - worst drawdown)`. That punishes trading
twice: every trade pays 0.3% each way, and every position held through a
dip deepens the drawdown that multiplies the final balance down. So a
trade must earn its fees and survive its drawdown — most trades do not.

What the data says (measured on the kit's practice window, 1–4 Dec 2026,
288 fifteen-minute candles, plus five further real 3-day windows of
ETH/SOL/RAY-vs-BTC prices from public exchange data):

- The 15-minute returns of these pairs are noisy and slightly
  **mean-reverting** (lag-1 autocorrelation about -0.13 for ETH, -0.16
  for SOL). Fast momentum churns itself to death: the house 1-candle
  momentum baseline scores **0.62** on the practice window (440 trades,
  21% worst drawdown).
- Buy-and-hold scores 1.03–1.07 on the practice window but 0.83–0.87 in
  a down window: it is a bet on the direction of one 3-day window.
- A 4-hour return filter only trades real multi-hour drifts: **4 trades**
  on the practice window, **score 1.0517** (final 1.0729 BTC, worst
  drawdown 1.97%).
- Across all six windows (practice + five out-of-sample): average score
  **0.9888**, worst **0.9588**, at least 2 filled trades in every window
  (so the entry always clears the 1-trade bar for a prize).

Alternatives tested and rejected, with numbers:

- Dual-lookback filter (4h + 16h both positive): more consistent
  (average 0.9918, worst 0.9597) but gives up the upside — practice
  score only 1.0064, so in a rising final window it cannot reach the
  paid places.
- Mean-reversion (buy dips below the moving average, sell rips): best
  variant averages 0.9979 but never beats 1.0014 on any window — the
  oscillations are real but smaller than the round-trip fee once
  execution is causal.
- Target-weight trading with a 3% trailing stop: whipsawed by 15-minute
  volatility (65 trades, practice score 0.92).
- The practice window's hindsight optimum (dynamic programming over the
  known candles) is 1.4295 — but that schedule is fitted to candles the
  final window does not contain, so it cannot transfer. This bot is
  fully causal: it only ever uses candles it has already seen.

## Execution notes

- Orders fill at the next candle's open, so the bot tracks each pending
  order and marks a position held only when the next line for that asset
  closes exactly one step later; otherwise the order was rejected.
- Every price comparison is integer math on the pBTC strings; no float
  ever touches a price, and the bot is deterministic: two runs on the
  same candles give the same answers.
- A line that is not a well-formed candle is answered `hold`, so the bot
  stays in lockstep whatever comes.
