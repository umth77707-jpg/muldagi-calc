// 미국주식 물타기 계산기 — 계산 함수 단위 테스트
// 실행: node tests/us.test.mjs
// us/index.html 은 단일 파일로 배포하므로 계산 로직을 아래에 그대로 복사해 검증합니다.
// (복사본이 us/index.html 과 달라지면 0번 테스트가 실패합니다.)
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

// 달러 평단·원화 평단·평균 환율 (buys: [{price, qty, rate}])
function calcUsAverage(avgUsd, qty, avgRate, buys) {
  var a = toNum(avgUsd), q = toNum(qty), r0 = toNum(avgRate);
  if (!isPos(a) || !isPos(q) || !isPos(r0)) return { ok: false, error: EMPTY_MSG };
  var usd = a * q, krw = usd * r0, total = q, used = [];
  (buys || []).forEach(function (b) {
    var p = toNum(b.price), n = toNum(b.qty), r = toNum(b.rate);
    if (isPos(p) && isPos(n) && isPos(r)) {
      usd += p * n; krw += p * n * r; total += n;
      used.push({ price: p, qty: n, rate: r, isBultagi: p > a });
    }
  });
  var na = usd / total;
  return {
    ok: true, oldAvg: a, oldQty: q, oldRate: r0, buys: used,
    totalQty: total, totalUsdRaw: usd, totalUsd: roundTo(usd, 2),
    totalKrwRaw: krw, totalKrw: Math.round(krw),
    newAvgRaw: na, newAvg: roundTo(na, 2),
    change: roundTo(na - a, 2), changePct: roundTo((na - a) / a * 100, 2),
    avgRate: roundTo(krw / usd, 2), avgKrwPerShare: roundTo(krw / total, 2),
    isBultagi: na > a
  };
}

// 평가손익(달러·원화), 주가/환율 손익 분리, 수수료 포함 본전가
function calcUsEval(totalUsd, totalKrw, totalQty, curPrice, curRate, buyFeePct, sellFeePct) {
  var U = toNum(totalUsd), K = toNum(totalKrw), q = toNum(totalQty), c = toNum(curPrice), rt = toNum(curRate);
  if (!isPos(U) || !isPos(K) || !isPos(q)) return { ok: false, error: EMPTY_MSG };
  function r(v) { var x = toNum(v); return isFinite(x) ? x / 100 : 0; }
  var bf = r(buyFeePct), sf = r(sellFeePct);
  if (bf < 0 || sf < 0 || sf >= 1) return { ok: false, error: '수수료 값을 확인하세요' };
  var avgRate = K / U;
  var res = {
    ok: true, hasPrice: isPos(c), hasRate: isPos(rt),
    breakEvenUsdRaw: U * (1 + bf) / (q * (1 - sf)),
    breakEvenUsd: roundTo(U * (1 + bf) / (q * (1 - sf)), 2)
  };
  if (res.hasRate) {
    res.breakEvenUsdAtRateRaw = K * (1 + bf) / (q * (1 - sf) * rt);
    res.breakEvenUsdAtRate = roundTo(res.breakEvenUsdAtRateRaw, 2);
  }
  if (res.hasPrice) {
    var ev = c * q;
    res.evalUsd = roundTo(ev, 2);
    res.pnlUsd = roundTo(ev - U, 2);
    res.pnlUsdPct = roundTo((ev - U) / U * 100, 2);
    res.riseToBreakEvenPct = roundTo(((res.hasRate ? res.breakEvenUsdAtRateRaw : res.breakEvenUsdRaw) / c - 1) * 100, 2);
    if (res.hasRate) {
      res.evalKrw = Math.round(ev * rt);
      res.pnlKrw = Math.round(ev * rt - K);
      res.pnlKrwPct = roundTo((ev * rt - K) / K * 100, 2);
      res.stockPnlKrw = Math.round((ev - U) * avgRate);
      res.fxPnlKrw = Math.round(ev * (rt - avgRate));
    }
  }
  return res;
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
const html = readFileSync(join(here, "..", "us/index.html"), "utf8");
const norm = (s) => s.replace(/\s+/g, " ").trim();

check("0) us/index.html 의 계산 로직과 테스트 복사본이 같다", () => {
  const m = html.match(/\/\/ ==CALC-START==[\s\S]*?\/\/ ==CALC-END==/);
  if (!m) throw new Error("CALC 블록을 찾지 못했습니다");
  const mine = readFileSync(fileURLToPath(import.meta.url), "utf8").match(/\/\/ ==CALC-START==[\s\S]*?\/\/ ==CALC-END==/)[0];
  eq(norm(m[0]), norm(mine), "CALC 블록");
  return "동기화됨";
});

const base = () => calcUsAverage(100, 10, 1300, [{ price: 80, qty: 10, rate: 1400 }]);

check("1) $100×10 (1,300원) + $80×10 (1,400원) → 달러 평단 $90, 원화 2,420,000원, 평균 환율 1,344.44원, 원화 평단 121,000원", () => {
  const r = base();
  eq(r.ok, true, "ok");
  eq(r.newAvg, 90, "달러 평단");
  eq(r.totalUsd, 1800, "달러 매입");
  eq(r.totalKrw, 2420000, "원화 매입");
  eq(r.avgRate, 1344.44, "평균 환율");
  eq(r.avgKrwPerShare, 121000, "원화 평단");
  eq(r.changePct, -10, "평단 변화율");
  return "$" + r.newAvg + ", " + krw(r.totalKrw) + "원, " + r.avgRate + "원/$";
});

check("2) 현재가 $95, 환율 1,350 → 원화 +145,000원(+5.99%) = 주가 +134,444 + 환율 +10,556", () => {
  const n = base();
  const e = calcUsEval(n.totalUsdRaw, n.totalKrwRaw, n.totalQty, 95, 1350, 0.25, 0.25);
  eq(e.evalUsd, 1900, "평가 달러");
  eq(e.pnlUsd, 100, "달러 손익");
  eq(e.pnlUsdPct, 5.56, "달러 수익률");
  eq(e.evalKrw, 2565000, "평가 원화");
  eq(e.pnlKrw, 145000, "원화 손익");
  eq(e.pnlKrwPct, 5.99, "원화 수익률");
  eq(e.stockPnlKrw, 134444, "주가 손익");
  eq(e.fxPnlKrw, 10556, "환율 손익");
  eq(e.stockPnlKrw + e.fxPnlKrw, e.pnlKrw, "분해 합계 = 원화 손익");
  return krw(e.pnlKrw) + "원 = " + krw(e.stockPnlKrw) + " + " + krw(e.fxPnlKrw);
});

check("3) 수수료 0.25% → 본전가 $90.45, 환율 1,350 기준 $90.08", () => {
  const n = base();
  const e = calcUsEval(n.totalUsdRaw, n.totalKrwRaw, n.totalQty, "", 1350, 0.25, 0.25);
  eq(e.breakEvenUsd, 90.45, "본전가");
  eq(e.breakEvenUsdAtRate, 90.08, "현재 환율 본전가");
  eq(e.hasPrice, false, "현재가 없음");
  return "$" + e.breakEvenUsd + " / $" + e.breakEvenUsdAtRate;
});

check("4) 현재가 $90, 환율 1,300 → 달러 본전, 원화 −80,000원 (전부 환율 손익)", () => {
  const n = base();
  const e = calcUsEval(n.totalUsdRaw, n.totalKrwRaw, n.totalQty, 90, 1300, 0, 0);
  eq(e.pnlUsd, 0, "달러 손익");
  eq(e.pnlKrw, -80000, "원화 손익");
  eq(e.stockPnlKrw, 0, "주가 손익");
  eq(e.fxPnlKrw, -80000, "환율 손익");
  return krw(e.pnlKrw) + "원";
});

check("5) 빈 입력 → 0원 대신 \"값을 입력하세요\"", () => {
  [calcUsAverage("", "", "", []), calcUsAverage(100, 10, "", []), calcUsEval("", "", "", "", "")].forEach((r, i) => {
    eq(r.ok, false, "케이스 " + i);
    eq(r.error, "값을 입력하세요", "케이스 " + i + " 문구");
  });
  return "\"값을 입력하세요\"";
});

check("부가) 추가 매수 없음·불완전 회차·불타기·소수점 수량", () => {
  const z = calcUsAverage(100, 10, 1300, []);
  eq(z.newAvg, 100, "추가 매수 없으면 그대로");
  eq(z.avgRate, 1300, "환율 그대로");
  eq(calcUsAverage(100, 10, 1300, [{ price: 80, qty: "", rate: 1400 }]).buys.length, 0, "수량 없는 회차 무시");
  eq(calcUsAverage(100, 10, 1300, [{ price: 120, qty: 10, rate: 1300 }]).isBultagi, true, "불타기");
  eq(calcUsAverage(100, 0.5, 1300, [{ price: 80, qty: 0.5, rate: 1300 }]).newAvg, 90, "소수점 수량");
  eq(calcUsEval(1000, 1300000, 10, 100, 1300, 0, 100).ok, false, "매도 수수료 100%");
  return "통과";
});

console.log("\n결과: " + passed + "개 통과, " + failed + "개 실패");
process.exit(failed ? 1 : 0);
