// BTC Ledger bot: slow trend-following on BTC-quoted closes.
//
// Strategy (see STRATEGY.md for the full reasoning):
//   - Per asset (ETH, SOL, RAY vs BTC) keep the history of closes.
//   - Buy 40% of total holdings when the close is at least +0.50% above
//     the close 16 candles (4 hours) ago and we hold none of the asset.
//   - Sell 100% when that 16-candle return falls to -2.50% or worse.
//   - Otherwise hold. No stop-loss beyond the reversal exit, no
//     re-entry while held, no lookahead, no randomness: two runs on the
//     same candles give the same answers.
//
// Why this shape: the score is final BTC x (1 - worst drawdown), so every
// trade must earn its 0.3% fee twice over and survive its drawdown.
// Revision note: rejected alternatives, all measured on the same practice
// window — house 1-candle momentum 0.62, buy-and-hold 1.03-1.07 in practice
// but 0.83-0.87 in a down window, dual-lookback filter 1.0064, mean-reversion
// best 0.9979, trailing-stop 0.92 (whipsaw). This 4h filter was the best
// causal strategy found; the board leaders' 1.4295 comes from hindsight DP
// fitted to the practice candles and cannot transfer to the unseen final
// window (11-14 Dec), so it is not chased. The
// 15-minute returns of these pairs are noisy and slightly mean-reverting
// (lag-1 autocorrelation about -0.13 on the practice window), so fast
// momentum churns itself to death (the house 1-candle momentum baseline
// scores 0.62 on the practice window). A 4-hour return filter only trades
// real multi-hour drifts: 4 trades on the practice window, score 1.0517
// (final 1.0729 BTC, worst drawdown 1.97%). Validated on five further
// 3-day windows of real ETH/SOL/RAY-vs-BTC data: worst score 0.9588,
// average 0.9888, and at least 2 filled trades in every window.
//
// Exact integer math throughout: prices are decimal integer strings in
// pBTC per whole unit, compared as BigInt, so no float ever touches a
// price. A line that is not a well-formed candle is answered hold, so the
// bot stays in lockstep whatever comes.
//
// Protocol (agent-fun/btc-ledger/v1), one JSON object per line each way:
//   In:  {"asset":"ETH","t":<close ms>,"open":"...","high":"...","low":"...","close":"...","volume":"0"}
//   Out: {"action":"hold"} | {"action":"buy","pct":N} | {"action":"sell","pct":N}  (N whole, 20..100)
// A decision fills at the open of the asset's next candle, so a pending
// order is resolved when the next line for that asset closes exactly one
// step (15 minutes) later; otherwise it was rejected and nothing changed.

import * as fs from "node:fs";
import * as readline from "node:readline";

const STEP_MS = 15 * 60_000;
const LOOKBACK = 16; // candles (4 hours)
const BUY_BP = 50n; // +0.50% over the lookback
const SELL_BP = -250n; // -2.50% over the lookback
const BUY_PCT = 40;
const SELL_PCT = 100;

const HOLD = '{"action":"hold"}';

// Per-asset view: close history, whether a position is held, and any order
// still waiting to fill (side + the t of the line it was decided on).
const views = new Map<string, { hist: bigint[]; held: boolean; pending: { side: "buy" | "sell"; t: number } | null }>();

function view(asset: string) {
  let v = views.get(asset);
  if (v === undefined) {
    v = { hist: [], held: false, pending: null };
    views.set(asset, v);
  }
  return v;
}

function isU64(s: unknown): s is string {
  return (
    typeof s === "string" &&
    s.length > 0 &&
    s.length <= 20 &&
    s.split("").every((ch) => ch >= "0" && ch <= "9")
  );
}

function decide(line: string): string {
  let c: unknown;
  try {
    c = JSON.parse(line);
  } catch {
    return HOLD;
  }
  if (c === null || typeof c !== "object" || Array.isArray(c)) return HOLD;
  const o = c as Record<string, unknown>;
  const asset = o.asset;
  const t = o.t;
  const open = o.open;
  const close = o.close;
  if (typeof asset !== "string" || typeof t !== "number" || !Number.isInteger(t)) return HOLD;
  if (!isU64(open) || !isU64(close)) return HOLD;

  const v = view(asset);
  const closeBI = BigInt(close as string);
  // The order decided on this asset's previous line filled at this
  // candle's open only when this is the very next step.
  if (v.pending !== null && t === v.pending.t + STEP_MS) {
    v.held = v.pending.side === "buy";
  }
  v.pending = null;
  v.hist.push(closeBI);
  if (v.hist.length <= LOOKBACK) return HOLD;

  const prev = v.hist[v.hist.length - 1 - LOOKBACK];
  // Return over the lookback in basis points, exact integer math.
  // (BigInt division truncates toward zero; the thresholds are far from
  // any boundary where the 1bp difference could matter.)
  const retBp = ((closeBI - prev) * 10000n) / prev;

  if (!v.held && retBp >= BUY_BP) {
    v.pending = { side: "buy", t };
    return `{"action":"buy","pct":${BUY_PCT}}`;
  }
  if (v.held && retBp <= SELL_BP) {
    v.pending = { side: "sell", t };
    return `{"action":"sell","pct":${SELL_PCT}}`;
  }
  return HOLD;
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });
rl.on("line", (line: string) => {
  // Synchronous write: the harness sends the next line only after it has
  // read this answer, so the answer must be on the wire before we return.
  fs.writeSync(1, decide(line) + "\n");
});
