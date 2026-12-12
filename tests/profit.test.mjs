// 주식 수익률·손절가 계산기 — 계산 함수 단위 테스트
// 실행: node tests/profit.test.mjs
// profit/index.html 은 단일 파일로 배포하므로 계산 로직을 아래에 그대로 복사해 검증합니다.
// (복사본이 profit/index.html 과 달라지면 0번 테스트가 실패합니다.)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

/* eslint-disable no-var */
// ==CALC-START==
var EMPTY_MSG = '값을 입력하세요';

function toNum(v) {
  if (v === null || v === undefined) return NaN;
  if (typeof v === 'number') return v;
  var s = String(v).replace(/[,\s원주%$]/g, '');
  if (s === '' || !/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN;
  return Number(s);
}

function isPos(n) { return typeof n === 'number' && isFinite(n) && n > 0; }

function roundTo(x, d) {
  var f = Math.pow(10, d);
  var r = (x < 0 ? -1 : 1) * Math.round(Math.abs(x) * f + 1e-7) / f;
  return r === 0 ? 0 : r;
}

function fmtNum(n, d) {
  return roundTo(n, d).toLocaleString('ko-KR', { maximumFractionDigits: d });
}

function feeRates(buyFeePct, sellFeePct, taxPct) {
  function r(v) { var n = toNum(v); return isFinite(n) ? n / 100 : 0; }
  var f = { bf: r(buyFeePct), sf: r(sellFeePct), tx: r(taxPct) };
  f.ok = f.bf >= 0 && f.sf >= 0 && f.tx >= 0 && f.sf + f.tx < 1;
  return f;
}

// 수익률 (세전·수수료 포함 순수익)
function calcProfit(buyPrice, qty, sellPrice, buyFeePct, sellFeePct, taxPct) {
  var b = toNum(buyPrice), q = toNum(qty), s = toNum(sellPrice);
  if (!isPos(b) || !isPos(q) || !isPos(s)) return { ok: false, error: EMPTY_MSG };
  var f = feeRates(buyFeePct, sellFeePct, taxPct);
  if (!f.ok) return { ok: false, error: '수수료·세율 값을 확인하세요' };
  var buyAmt = b * q, sellAmt = s * q;
  var buyCost = buyAmt * (1 + f.bf), sellNet = sellAmt * (1 - f.sf - f.tx);
  var gross = sellAmt - buyAmt, net = sellNet - buyCost;
  return {
    ok: true,
    buyAmount: Math.round(buyAmt),
    sellAmount: Math.round(sellAmt),
    grossPnl: Math.round(gross),
    grossPct: roundTo(gross / buyAmt * 100, 2),
    fees: Math.round(buyAmt * f.bf + sellAmt * f.sf),
    tax: Math.round(sellAmt * f.tx),
    netPnl: Math.round(net),
    netPct: roundTo(net / buyCost * 100, 2),
    breakEvenRaw: b * (1 + f.bf) / (1 - f.sf - f.tx)
  };
}

// 목표가·손절가
function calcTargetStop(buyPrice, qty, targetPct, stopPct, buyFeePct, sellFeePct, taxPct) {
  var b = toNum(buyPrice), q = toNum(qty), t = toNum(targetPct), l = toNum(stopPct);
  if (!isPos(b) || !isPos(q) || (!isPos(t) && !isPos(l))) return { ok: false, error: EMPTY_MSG };
  if (isPos(l) && l >= 100) return { ok: false, error: '손절 기준은 100%보다 작아야 합니다.' };
  var f = feeRates(buyFeePct, sellFeePct, taxPct);
  if (!f.ok) return { ok: false, error: '수수료·세율 값을 확인하세요' };
  var unit = b * (1 + f.bf), keep = 1 - f.sf - f.tx;
  var res = { ok: true, unitWithFee: roundTo(unit, 2), hasTarget: isPos(t), hasStop: isPos(l) };
  if (res.hasTarget) {
    res.targetPriceRaw = unit * (1 + t / 100) / keep;
    res.targetPrice = Math.round(res.targetPriceRaw);
    res.targetFromBuyPct = roundTo((res.targetPriceRaw / b - 1) * 100, 2);
    res.targetProfit = Math.round(q * unit * t / 100);
  }
  if (res.hasStop) {
    res.stopPriceRaw = unit * (1 - l / 100) / keep;
    res.stopPrice = Math.round(res.stopPriceRaw);
    res.stopFromBuyPct = roundTo((res.stopPriceRaw / b - 1) * 100, 2);
    res.stopLoss = -Math.round(q * unit * l / 100);
  }
  if (res.hasTarget && res.hasStop) res.riskReward = roundTo(t / l, 2);
  return res;
}

// 본전 회복에 필요한 상승률
function calcRecovery(lossPct) {
  var l = toNum(lossPct);
  if (!isFinite(l) || String(lossPct).trim() === '') return { ok: false, error: EMPTY_MSG };
  l = Math.abs(l);
  if (!(l > 0 && l < 100)) return { ok: false, error: '손실률은 0%보다 크고 100%보다 작아야 합니다.' };
  return { ok: true, lossPct: roundTo(l, 2), needPct: roundTo((1 / (1 - l / 100) - 1) * 100, 2) };
}
// ==CALC-END==

// ---------------------------------------------------------------------------
let passed = 0, failed = 0;
function check(name, fn) {
  try {
    const detail = fn();
    passed++;
    console.log("✔ " + name + (detail ? "  →  " + detail : ""));
  } catch (e) {
    failed++;
    console.log("✘ " + name + "\n    " + e.message);
  }
}
function eq(actual, expected, label) {
  if (actual !== expected) throw new Error(label + ": 기대값 " + JSON.stringify(expected) + ", 실제값 " + JSON.stringify(actual));
}
function near(actual, expected, tol, label) {
  if (!(Math.abs(actual - expected) <= tol)) throw new Error(label + ": 기대값 " + expected + "±" + tol + ", 실제값 " + actual);
}
const krw = (n) => n.toLocaleString("ko-KR");

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "..", "profit/index.html"), "utf8");
const norm = (s) => s.replace(/\s+/g, " ").trim();

check("0) profit/index.html 의 계산 로직과 테스트 복사본이 같다", () => {
  const m = html.match(/\/\/ ==CALC-START==[\s\S]*?\/\/ ==CALC-END==/);
  if (!m) throw new Error("CALC 블록을 찾지 못했습니다");
  const mine = readFileSync(fileURLToPath(import.meta.url), "utf8").match(/\/\/ ==CALC-START==[\s\S]*?\/\/ ==CALC-END==/)[0];
  eq(norm(m[0]), norm(mine), "CALC 블록");
  return "동기화됨";
});

check("1) 10,000원×100주 → 11,000원: 세전 +100,000원(+10.00%), 순손익 +97,485원(+9.75%)", () => {
  const r = calcProfit(10000, 100, 11000, 0.015, 0.015, 0.2);
  eq(r.ok, true, "ok");
  eq(r.grossPnl, 100000, "세전 손익");
  eq(r.grossPct, 10, "세전 수익률");
  eq(r.fees, 315, "수수료");
  eq(r.tax, 2200, "거래세");
  eq(r.netPnl, 97485, "순손익");
  eq(r.netPct, 9.75, "순수익률");
  return krw(r.netPnl) + "원, " + r.netPct + "%";
});

check("2) 매수가 10,000원, 목표 10%, 손절 5% → 목표가 11,025원, 손절가 9,522원, 손익비 2", () => {
  const r = calcTargetStop(10000, 100, 10, 5, 0.015, 0.015, 0.2);
  eq(r.ok, true, "ok");
  eq(r.targetPrice, 11025, "목표가");
  eq(r.stopPrice, 9522, "손절가");
  eq(r.targetProfit, 100015, "목표 순이익");
  eq(r.stopLoss, -50008, "손절 순손실");
  eq(r.riskReward, 2, "손익비");
  // 목표가에 실제로 팔면 순수익률이 10%가 되는지 역검증
  near(calcProfit(10000, 100, r.targetPriceRaw, 0.015, 0.015, 0.2).netPct, 10, 0.001, "역검증 순수익률");
  near(calcProfit(10000, 100, r.stopPriceRaw, 0.015, 0.015, 0.2).netPct, -5, 0.001, "역검증 손절률");
  return krw(r.targetPrice) + "원 / " + krw(r.stopPrice) + "원 / " + r.riskReward + ":1";
});

check("3) 손실 50% → 필요 상승률 +100.00%", () => {
  const r = calcRecovery(50);
  eq(r.needPct, 100, "필요 상승률");
  return r.needPct + "%";
});

check("4) 손실 20% → +25.00%, 30% → +42.86%, '-10' 입력도 손실 10%로 처리 → +11.11%", () => {
  eq(calcRecovery(20).needPct, 25, "20%");
  eq(calcRecovery(30).needPct, 42.86, "30%");
  eq(calcRecovery("-10").needPct, 11.11, "-10");
  return "25 / 42.86 / 11.11";
});

check("5) 빈 입력 → 0원 대신 \"값을 입력하세요\"", () => {
  [calcProfit("", "", ""), calcTargetStop("", "", "", ""), calcTargetStop(10000, 100, "", ""), calcRecovery("")].forEach((r, i) => {
    eq(r.ok, false, "케이스 " + i);
    eq(r.error, "값을 입력하세요", "케이스 " + i + " 문구");
  });
  return "4개 경로 모두 \"값을 입력하세요\"";
});

check("부가) 잘못된 값은 오류 문구", () => {
  eq(calcRecovery(100).ok, false, "손실 100%");
  eq(calcTargetStop(10000, 1, "", 100).ok, false, "손절 100%");
  eq(calcProfit(1, 1, 1, 0, 60, 40).ok, false, "세율 100%");
  eq(calcProfit(10000, 100, 9000, 0, 0, 0).netPct, -10, "수수료 0이면 세전=순");
  return "통과";
});

console.log("\n결과: " + passed + "개 통과, " + failed + "개 실패");
process.exit(failed ? 1 : 0);
