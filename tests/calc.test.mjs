// 물타기 계산기 — 계산 함수 단위 테스트
// 실행: node tests/calc.test.mjs
// index.html 은 단일 파일로 배포하므로 계산 로직을 아래에 그대로 복사해 검증합니다.
// (복사본이 index.html 과 달라지면 0번 테스트가 실패합니다.)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

/* eslint-disable no-var */
// ==CALC-START==
var EMPTY_MSG = '값을 입력하세요';

function toNum(v) {
  if (v === null || v === undefined) return NaN;
  if (typeof v === 'number') return v;
  var s = String(v).replace(/[,\s원주%]/g, '');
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

// 금액으로 수량 환산 (decimals=0 이면 정수 내림)
function amountToQty(amount, price, decimals) {
  var a = toNum(amount), p = toNum(price), f = Math.pow(10, decimals || 0);
  if (!isPos(a) || !isPos(p)) return NaN;
  return Math.floor(a / p * f + 1e-7) / f;
}

// 추가 매수 후 평단
function calcNewAverage(avg, qty, buys) {
  var a = toNum(avg), q = toNum(qty);
  if (!isPos(a) || !isPos(q)) return { ok: false, error: EMPTY_MSG };
  var cost = a * q, total = q, used = [];
  (buys || []).forEach(function (b) {
    var p = toNum(b.price), n = toNum(b.qty);
    if (isPos(p) && isPos(n)) {
      cost += p * n; total += n;
      used.push({ price: p, qty: n, isBultagi: p > a });
    }
  });
  var na = cost / total;
  return {
    ok: true,
    oldAvg: a, oldQty: q, oldCost: Math.round(a * q),
    buys: used,
    addedQty: total - q,
    addedCost: Math.round(cost - a * q),
    totalQty: total,
    totalCostRaw: cost,
    totalCost: Math.round(cost),
    newAvgRaw: na,
    newAvg: roundTo(na, 2),
    change: roundTo(na - a, 2),
    changePct: roundTo((na - a) / a * 100, 2),
    isBultagi: na > a
  };
}

// 수수료 포함 본전 매도가 (+ 현재가가 있으면 평가손익)
function calcBreakEven(totalCost, totalQty, buyFeePct, sellFeePct, taxPct, currentPrice) {
  var c = toNum(totalCost), q = toNum(totalQty);
  if (!isPos(c) || !isPos(q)) return { ok: false, error: EMPTY_MSG };
  function pct(v) { var n = toNum(v); return isFinite(n) ? n / 100 : 0; }
  var bf = pct(buyFeePct), sf = pct(sellFeePct), tx = pct(taxPct);
  if (bf < 0 || sf < 0 || tx < 0 || sf + tx >= 1) return { ok: false, error: '수수료·세율 값을 확인하세요' };
  var unit = c * (1 + bf) / q;
  var be = unit / (1 - sf - tx);
  var res = {
    ok: true,
    unitWithFeeRaw: unit,
    unitWithFee: roundTo(unit, 2),
    breakEvenRaw: be,
    breakEven: Math.round(be),
    hasCurrent: false
  };
  var cur = toNum(currentPrice);
  if (isPos(cur)) {
    res.hasCurrent = true;
    res.evalAmount = Math.round(cur * q);
    res.pnl = Math.round(cur * q - c);
    res.pnlPct = roundTo((cur * q - c) / c * 100, 2);
    res.riseToBreakEven = roundTo((be / cur - 1) * 100, 2);
  }
  return res;
}

// 목표 평단 역산
function calcTargetQty(avg, qty, targetAvg, buyPrice, decimals) {
  var a = toNum(avg), q = toNum(qty), t = toNum(targetAvg), p = toNum(buyPrice);
  if (!isPos(a) || !isPos(q) || !isPos(t) || !isPos(p)) return { ok: false, error: EMPTY_MSG };
  var lo = Math.min(p, a), hi = Math.max(p, a);
  if (!(t > lo && t < hi)) {
    return {
      ok: false,
      error: '목표 평단은 매수가(' + fmtNum(p, 2) + '원)와 기존 평단(' + fmtNum(a, 2) + '원) 사이여야 합니다.'
    };
  }
  var f = Math.pow(10, decimals || 0);
  var n = Math.ceil(q * (a - t) / (t - p) * f - 1e-7) / f;
  var after = (a * q + p * n) / (q + n);
  return {
    ok: true,
    qty: n,
    cost: Math.round(p * n),
    totalQty: q + n,
    totalCostRaw: a * q + p * n,
    newAvg: roundTo(after, 2),
    isBultagi: p > a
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

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "..", "index.html"), "utf8");
const norm = (s) => s.replace(/\s+/g, " ").trim();

check("0) index.html 의 계산 로직과 테스트 복사본이 같다", () => {
  const m = html.match(/\/\/ ==CALC-START==[\s\S]*?\/\/ ==CALC-END==/);
  if (!m) throw new Error("index.html 에서 CALC 블록을 찾지 못했습니다");
  const mine = readFileSync(fileURLToPath(import.meta.url), "utf8").match(/\/\/ ==CALC-START==[\s\S]*?\/\/ ==CALC-END==/)[0];
  eq(norm(m[0]), norm(mine), "CALC 블록");
  return "동기화됨";
});

check("1) 10000×100 + 8000×50 → 평단 9333.33, 150주, 1,400,000원", () => {
  const r = calcNewAverage(10000, 100, [{ price: 8000, qty: 50 }]);
  eq(r.ok, true, "ok");
  eq(r.newAvg, 9333.33, "새 평단");
  eq(r.totalQty, 150, "총수량");
  eq(r.totalCost, 1400000, "총매입");
  eq(r.changePct, -6.67, "평단 변화율");
  eq(r.isBultagi, false, "물타기 여부");
  return r.newAvg + "원, " + r.totalQty + "주, " + r.totalCost.toLocaleString("ko-KR") + "원, " + r.changePct + "%";
});

check("2) 목표 9000, 매수가 8000 → 필요 100주, 800,000원", () => {
  const r = calcTargetQty(10000, 100, 9000, 8000, 0);
  eq(r.ok, true, "ok");
  eq(r.qty, 100, "필요 수량");
  eq(r.cost, 800000, "필요 금액");
  eq(r.newAvg, 9000, "달성 후 평단");
  return r.qty + "주, " + r.cost.toLocaleString("ko-KR") + "원, 달성 후 평단 " + r.newAvg + "원";
});

check("3) 현재가 8500 → 평가손익 -125,000원, -8.93%", () => {
  const n = calcNewAverage(10000, 100, [{ price: 8000, qty: 50 }]);
  const r = calcBreakEven(n.totalCostRaw, n.totalQty, 0.015, 0.015, 0.2, 8500);
  eq(r.hasCurrent, true, "현재가 반영");
  eq(r.evalAmount, 1275000, "평가금액");
  eq(r.pnl, -125000, "평가손익");
  eq(r.pnlPct, -8.93, "수익률");
  return r.pnl.toLocaleString("ko-KR") + "원, " + r.pnlPct + "%, 본전까지 +" + r.riseToBreakEven + "%";
});

check("4) 평단 9333.33, 수수료 0.015%, 거래세 0.20% → 본전가 9,355±1", () => {
  const r = calcBreakEven(9333.33, 1, 0.015, 0.015, 0.2);
  near(r.breakEven, 9355, 1, "본전 매도가");
  const n = calcNewAverage(10000, 100, [{ price: 8000, qty: 50 }]);
  const r2 = calcBreakEven(n.totalCostRaw, n.totalQty, 0.015, 0.015, 0.2);
  near(r2.breakEven, 9355, 1, "본전 매도가(1번 상태)");
  return r.breakEven.toLocaleString("ko-KR") + "원 (원값 " + r.breakEvenRaw.toFixed(4) + ")";
});

check("5) 목표 7000, 매수가 8000 → 오류 메시지", () => {
  const r = calcTargetQty(10000, 100, 7000, 8000, 0);
  eq(r.ok, false, "ok");
  if (!/사이여야/.test(r.error)) throw new Error("오류 문구가 없습니다: " + r.error);
  return r.error;
});

check("6) 빈 입력 → 0원 대신 \"값을 입력하세요\"", () => {
  const cases = [
    calcNewAverage("", "", []),
    calcNewAverage(null, undefined, [{ price: "", qty: "" }]),
    calcTargetQty("", "", "", "", 0),
    calcBreakEven("", "", "", "", "", ""),
  ];
  cases.forEach((r, i) => {
    eq(r.ok, false, "케이스 " + i + " ok");
    eq(r.error, "값을 입력하세요", "케이스 " + i + " 문구");
    if ("newAvg" in r || "totalCost" in r || "breakEven" in r || "qty" in r) throw new Error("케이스 " + i + ": 숫자 결과가 섞여 있습니다");
  });
  return cases.length + "개 함수 경로 모두 \"값을 입력하세요\"";
});

check("부가) 불타기 판정·금액→수량 환산·소수점 역산", () => {
  const up = calcNewAverage(10000, 100, [{ price: 12000, qty: 50 }]);
  eq(up.isBultagi, true, "불타기");
  eq(up.buys[0].isBultagi, true, "회차 불타기");
  eq(amountToQty("400,000", "8,000", 0), 50, "금액→수량");
  eq(amountToQty(100000, 30000, 0), 3, "정수 내림");
  eq(amountToQty(100000, 30000, 8), 3.33333333, "소수 8자리 내림");
  const t = calcTargetQty(10000, 1, 9000, 8000, 8);
  eq(t.qty, 1, "소수 역산");
  eq(calcTargetQty(10000, 100, 10000, 8000, 0).ok, false, "목표=기존 평단은 오류");
  const fire = calcTargetQty(10000, 100, 11000, 12000, 0);
  eq(fire.qty, 100, "불타기 역산 수량");
  eq(calcBreakEven(1000, 1, 0, 60, 40).ok, false, "세율 100% 이상 오류");
  eq(toNum("1,234.5원"), 1234.5, "쉼표·단위 제거");
  eq(Number.isNaN(toNum("abc")), true, "문자는 NaN");
  return "통과";
});

console.log("\n결과: " + passed + "개 통과, " + failed + "개 실패");
process.exit(failed ? 1 : 0);
