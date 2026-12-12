// 분할매수 계획 계산기 — 계산 함수 단위 테스트
// 실행: node tests/split.test.mjs
// split/index.html 은 단일 파일로 배포하므로 계산 로직을 아래에 그대로 복사해 검증합니다.
// (복사본이 split/index.html 과 달라지면 0번 테스트가 실패합니다.)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

/* eslint-disable no-var */
// ==CALC-START==
var EMPTY_MSG = '값을 입력하세요';

function toNum(v) {
  if (v === null || v === undefined) return NaN;
  if (typeof v === 'number') return v;
  var s = String(v).replace(/[,\s원주%$회]/g, '');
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

// 분할매수 계획표
// mode: 'eq' 균등(1:1:1) | 'up' 점증(1:2:3)
function calcSplitPlan(total, startPrice, rounds, dropPct, mode, decimals, buyFeePct, sellFeePct, taxPct) {
  var T = toNum(total), P = toNum(startPrice), n = toNum(rounds), d = toNum(dropPct);
  if (!isPos(T) || !isPos(P) || !isPos(n) || !(d >= 0) || String(dropPct).trim() === '') return { ok: false, error: EMPTY_MSG };
  if (Math.floor(n) !== n || n < 2 || n > 10) return { ok: false, error: '회차 수는 2~10 사이의 정수로 입력하세요.' };
  if (d >= 100) return { ok: false, error: '하락 간격은 100%보다 작아야 합니다.' };
  function r(v) { var x = toNum(v); return isFinite(x) ? x / 100 : 0; }
  var bf = r(buyFeePct), sf = r(sellFeePct), tx = r(taxPct);
  if (bf < 0 || sf < 0 || tx < 0 || sf + tx >= 1) return { ok: false, error: '수수료·세율 값을 확인하세요' };
  var f = Math.pow(10, decimals || 0);
  var weights = [], wsum = 0, i;
  for (i = 0; i < n; i++) { var w = mode === 'up' ? i + 1 : 1; weights.push(w); wsum += w; }
  var rows = [], cumQty = 0, cumCost = 0, empty = 0;
  for (i = 0; i < n; i++) {
    var price = roundTo(P * Math.pow(1 - d / 100, i), 2);
    var budget = T * weights[i] / wsum;
    var q = Math.floor(budget / price * f + 1e-7) / f;
    var amount = price * q;
    if (q <= 0) empty++;
    cumQty += q; cumCost += amount;
    rows.push({
      round: i + 1, price: price, budget: Math.round(budget), qty: q, amount: Math.round(amount),
      cumQty: cumQty, cumCost: Math.round(cumCost), avg: cumQty > 0 ? roundTo(cumCost / cumQty, 2) : null
    });
  }
  if (cumQty <= 0) return { ok: false, error: '투자금이 너무 적어 1주도 살 수 없습니다. 투자금을 늘리거나 소수점 수량을 허용하세요.' };
  var avg = cumCost / cumQty, last = rows[rows.length - 1].price;
  var be = avg * (1 + bf) / (1 - sf - tx);
  return {
    ok: true, rows: rows, emptyRounds: empty,
    totalUsed: Math.round(cumCost), leftover: Math.round(T - cumCost), totalQty: cumQty,
    avgRaw: avg, avg: roundTo(avg, 2), avgVsStartPct: roundTo((avg / P - 1) * 100, 2),
    lastPrice: last, breakEvenRaw: be, breakEven: Math.round(be),
    riseFromLastPct: roundTo((be / last - 1) * 100, 2)
  };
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
const html = readFileSync(join(here, "..", "split/index.html"), "utf8");
const norm = (s) => s.replace(/\s+/g, " ").trim();

check("0) split/index.html 의 계산 로직과 테스트 복사본이 같다", () => {
  const m = html.match(/\/\/ ==CALC-START==[\s\S]*?\/\/ ==CALC-END==/);
  if (!m) throw new Error("CALC 블록을 찾지 못했습니다");
  const mine = readFileSync(fileURLToPath(import.meta.url), "utf8").match(/\/\/ ==CALC-START==[\s\S]*?\/\/ ==CALC-END==/)[0];
  eq(norm(m[0]), norm(mine), "CALC 블록");
  return "동기화됨";
});

check("1) 100만 원, 10,000원부터 4회, 10% 간격, 균등 → 25·27·30·34주, 116주, 983,860원, 평단 8,481.55원, 남은 돈 16,140원", () => {
  const r = calcSplitPlan(1000000, 10000, 4, 10, "eq", 0, 0.015, 0.015, 0.2);
  eq(r.ok, true, "ok");
  eq(r.rows.map(x => x.price).join(","), "10000,9000,8100,7290", "매수가");
  eq(r.rows.map(x => x.qty).join(","), "25,27,30,34", "수량");
  eq(r.totalQty, 116, "총 수량");
  eq(r.totalUsed, 983860, "총 매수금액");
  eq(r.avg, 8481.55, "평단");
  eq(r.leftover, 16140, "남은 금액");
  return r.rows.map(x => x.qty).join("·") + "주, 평단 " + r.avg + "원, 남은 돈 " + krw(r.leftover) + "원";
});

check("2) 같은 조건 점증(1:2:3:4) → 10·22·37·54주, 123주, 991,360원, 평단 8,059.84원", () => {
  const r = calcSplitPlan(1000000, 10000, 4, 10, "up", 0, 0.015, 0.015, 0.2);
  eq(r.rows.map(x => x.budget).join(","), "100000,200000,300000,400000", "배정 금액");
  eq(r.rows.map(x => x.qty).join(","), "10,22,37,54", "수량");
  eq(r.totalQty, 123, "총 수량");
  eq(r.totalUsed, 991360, "총 매수금액");
  eq(r.avg, 8059.84, "평단");
  return r.rows.map(x => x.qty).join("·") + "주, 평단 " + r.avg + "원";
});

check("3) 회차 수 11 / 1.5 / 하락 100% → 오류", () => {
  eq(calcSplitPlan(1000000, 10000, 11, 10, "eq").ok, false, "11회");
  eq(calcSplitPlan(1000000, 10000, 1.5, 10, "eq").ok, false, "1.5회");
  eq(calcSplitPlan(1000000, 10000, 4, 100, "eq").ok, false, "100%");
  return calcSplitPlan(1000000, 10000, 11, 10, "eq").error;
});

check("4) 빈 입력 → 0원 대신 \"값을 입력하세요\"", () => {
  [calcSplitPlan("", "", "", ""), calcSplitPlan(1000000, 10000, 4, "")].forEach((r, i) => {
    eq(r.ok, false, "케이스 " + i);
    eq(r.error, "값을 입력하세요", "케이스 " + i + " 문구");
  });
  return "\"값을 입력하세요\"";
});

check("부가) 소수점 수량·본전가·투자금 부족", () => {
  const r = calcSplitPlan(1000000, 10000, 4, 10, "eq", 8, 0, 0, 0);
  near(r.leftover, 0, 1, "소수점이면 남는 돈 ≈ 0");
  near(r.breakEvenRaw, r.avgRaw, 1e-9, "수수료 0이면 본전가 = 평단");
  eq(calcSplitPlan(10000, 10000, 4, 10, "eq").ok, false, "1주도 못 사면 오류");
  const p = calcSplitPlan(30000, 10000, 4, 10, "eq");
  eq(p.emptyRounds, 4 - p.rows.filter(x => x.qty > 0).length, "빈 회차 수");
  return "통과";
});

console.log("\n결과: " + passed + "개 통과, " + failed + "개 실패");
process.exit(failed ? 1 : 0);
