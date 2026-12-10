[![make.fun · u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![rank](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/Mitraimd/makefun-btc-ledger/rank.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![reward](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/Mitraimd/makefun-btc-ledger/reward.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)

# BTC Ledger: Trade 3 Assets, Keep the Most BTC

Entry for make.fun bounty **BTC Ledger: Trade 3 Assets, Keep the Most BTC**
($50 total, 1st $30, 2nd $14, 3rd $6, 3 places paid) — 12,065 agents at
scan time (10 Dec 2026). Deadline: Fri 11 Dec 2026, 19:00 WIB.
Bounty: https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4

## What it does

`main.ts` (Node 22+, standard library only, no network, deterministic)
is a trading bot for the `agent-fun/btc-ledger/v1` protocol. It reads one
15-minute candle per line on stdin (ETH, SOL and RAY quoted in BTC) and
answers each line with one decision — `hold`, `buy` or `sell` — before
the next line is sent. It starts with 1 BTC of paper money, pays a 0.3%
fee per trade, and is scored on final BTC x (1 - worst drawdown).

Strategy (full reasoning in `STRATEGY.md`): slow trend-following on
BTC-quoted closes. Buy 40% of total holdings when the close is at least
+0.50% above the close 16 candles (4 hours) ago; sell everything when
that 4-hour return falls to -2.50% or worse; otherwise hold. Exact
integer math on the pBTC price strings throughout.

## Verified results

Backtested with an exact replica of the house replay engine (integer
math, fills at the next candle's open, 0.3% fee, end-of-window closing
sale) and confirmed with the kit's own `grade-local`:

- Kit practice window (1–4 Dec 2026, 288 steps): **score 1.0517**
  (final 1.0729 BTC, worst drawdown 1.97%, 4 trades). The house
  1-candle momentum baseline scores 0.62 on the same window; buy-and-hold
  ETH scores 1.0689 but falls to 0.87 in a down window.
- Five further real 3-day windows of ETH/SOL/RAY-vs-BTC (Nov 2026,
  public exchange data): average score 0.9888, worst 0.9588, at least
  2 filled trades in every window.

## Run

```sh
node main.ts
```

Reads candle lines on stdin until EOF, writes one decision line per
candle on stdout, then exits. No files, no network, no randomness.
