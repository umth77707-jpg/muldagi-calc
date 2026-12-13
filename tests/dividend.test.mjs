// 배당금 계산기 — 계산 함수 단위 테스트
// 실행: node tests/dividend.test.mjs
// dividend/index.html 은 단일 파일로 배포하므로 계산 로직을 아래에 그대로 복사해 검증합니다.
// (복사본이 dividend/index.html 과 달라지면 0번 테스트가 실패합니다.)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

/* eslint-disable no-var */
// ==CALC-START==
var EMPTY_MSG = '값을 입력하세요';
var BIG_INCOME = 20000000; // 금융소득종합과세 기준 (이자+배당 연 2,000만 원)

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

function taxRate(v) { var x = toNum(v); return isFinite(x) && x >= 0 && x < 100 ? x / 100 : NaN; }

// 연 배당금 (mode 'y': 투자금×배당수익률, mode 'd': 보유수량×주당 연배당금), freq = 연 지급 횟수
function calcDividend(mode, amount, yieldPct, qty, dps, taxPct, freq) {
  var gross;
  if (mode === 'd') {
    var q = toNum(qty), d = toNum(dps);
    if (!isPos(q) || !isPos(d)) return { ok: false, error: EMPTY_MSG };
    gross = q * d;
  } else {
    var a = toNum(amount), y = toNum(yieldPct);
    if (!isPos(a) || !isPos(y)) return { ok: false, error: EMPTY_MSG };
    gross = a * y / 100;
  }
  var t = taxRate(taxPct);
  if (!isFinite(t)) return { ok: false, error: '세율을 확인하세요' };
  var f = [1, 2, 4, 12].indexOf(+freq) >= 0 ? +freq : 4;
  var g = Math.floor(gross), tax = Math.floor(g * t), net = g - tax;
  return {
    ok: true, gross: g, tax: tax, net: net, freq: f,
    perPayGross: Math.floor(g / f), perPayNet: Math.floor(net / f),
    monthlyNet: Math.floor(net / 12), overBig: g > BIG_INCOME
  };
}

// 목표 월 배당(세후)에 필요한 투자금
function calcNeededCapital(targetMonthlyNet, yieldPct, taxPct) {
  var m = toNum(targetMonthlyNet), y = toNum(yieldPct), t = taxRate(taxPct);
  if (!isPos(m) || !isPos(y)) return { ok: false, error: EMPTY_MSG };
  if (!isFinite(t)) return { ok: false, error: '세율을 확인하세요' };
  var annualNet = m * 12, gross = annualNet / (1 - t);
  return {
    ok: true, annualNet: Math.round(annualNet), annualGross: Math.ceil(gross - 1e-7),
    capital: Math.ceil(gross / (y / 100) - 1e-7), overBig: gross > BIG_INCOME
  };
}

// 배당 재투자 시뮬레이션 (매월: 적립 → 주가 변동 → 세후 배당 재투자)
function calcReinvest(initial, monthlyAdd, yieldPct, growthPct, years, taxPct, reinvest) {
  var P = toNum(initial), M = toNum(monthlyAdd), y = toNum(yieldPct), g = toNum(growthPct), n = toNum(years), t = taxRate(taxPct);
  P = isPos(P) ? P : 0; M = isPos(M) ? M : 0; g = isFinite(g) ? g : 0;
  if ((!P && !M) || !isPos(y) || !isPos(n)) return { ok: false, error: EMPTY_MSG };
  if (!isFinite(t)) return { ok: false, error: '세율을 확인하세요' };
  n = Math.min(50, Math.floor(n));
  if (n < 1) return { ok: false, error: EMPTY_MSG };
  if (g <= -100) return { ok: false, error: '주가 상승률을 확인하세요' };
  var gm = Math.pow(1 + g / 100, 1 / 12), dm = y / 100 / 12 * (1 - t);
  var asset = P, contributed = P, cash = 0, divTotal = 0, rows = [], divYear = 0, lastDiv = 0;
  for (var i = 1; i <= n * 12; i++) {
    asset += M; contributed += M;
    asset *= gm;
    lastDiv = asset * dm;
    divTotal += lastDiv; divYear += lastDiv;
    if (reinvest === false) cash += lastDiv; else asset += lastDiv;
    if (i % 12 === 0) {
      rows.push({ year: i / 12, contributed: Math.round(contributed), asset: Math.round(asset), divYear: Math.round(divYear), total: Math.round(asset + cash) });
      divYear = 0;
    }
  }
  return {
    ok: true, years: n, rows: rows, contributed: Math.round(contributed), asset: Math.round(asset), cash: Math.round(cash),
    total: Math.round(asset + cash), divTotal: Math.round(divTotal), lastMonthlyDiv: Math.round(lastDiv),
    gain: Math.round(asset + cash - contributed)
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
const html = readFileSync(join(here, "..", "dividend/index.html"), "utf8");
const norm = (s) => s.replace(/\s+/g, " ").trim();

check("0) dividend/index.html 의 계산 로직과 테스트 복사본이 같다", () => {
  const m = html.match(/\/\/ ==CALC-START==[\s\S]*?\/\/ ==CALC-END==/);
  if (!m) throw new Error("CALC 블록을 찾지 못했습니다");
  const mine = readFileSync(fileURLToPath(import.meta.url), "utf8").match(/\/\/ ==CALC-START==[\s\S]*?\/\/ ==CALC-END==/)[0];
  eq(norm(m[0]), norm(mine), "CALC 블록");
  return "동기화됨";
});

check("1) 1억 원 × 배당수익률 4%, 15.4%, 분기 지급 → 세전 400만, 세금 616,000, 세후 3,384,000", () => {
  const r = calcDividend("y", "100,000,000", 4, "", "", 15.4, 4);
  eq(r.gross, 4000000, "세전");
  eq(r.tax, 616000, "세금");
  eq(r.net, 3384000, "세후");
  eq(r.perPayNet, 846000, "1회 세후");
  eq(r.monthlyNet, 282000, "월평균 세후");
  eq(r.overBig, false, "2,000만 초과 여부");
  return "세후 " + krw(r.net) + "원, 월 " + krw(r.monthlyNet) + "원";
});

check("2) 100주 × 주당 1,000원 → 세전 100,000, 세후 84,600", () => {
  const r = calcDividend("d", "", "", 100, "1,000", 15.4, 1);
  eq(r.gross, 100000, "세전"); eq(r.tax, 15400, "세금"); eq(r.net, 84600, "세후");
  return "세후 " + krw(r.net) + "원";
});

check("3) 미국 배당 15%: 1억 × 3.5% → 세금 525,000, 세후 2,975,000", () => {
  const r = calcDividend("y", 100000000, 3.5, "", "", 15, 12);
  eq(r.tax, 525000, "세금"); eq(r.net, 2975000, "세후");
  return "세후 " + krw(r.net) + "원";
});

check("4) 5억 × 5% = 세전 2,500만 → 금융소득종합과세 안내 대상", () => {
  const r = calcDividend("y", 500000000, 5, "", "", 15.4, 4);
  eq(r.gross, 25000000, "세전"); eq(r.overBig, true, "2,000만 초과");
  return "2,000만 원 초과";
});

check("5) 세후 월 100만 원 목표, 수익률 5%, 15.4% → 필요 투자금 283,687,944원", () => {
  const r = calcNeededCapital("1,000,000", 5, 15.4);
  eq(r.annualNet, 12000000, "연 세후");
  eq(r.annualGross, 14184398, "연 세전");
  eq(r.capital, 283687944, "필요 투자금");
  return krw(r.capital) + "원";
});

check("6) 재투자: 1,000만 원, 월 1%(연 12%), 세금·주가변동 0, 1년 → 11,268,250원", () => {
  const r = calcReinvest(10000000, 0, 12, 0, 1, 0, true);
  eq(r.asset, 11268250, "1년 후 자산");
  eq(r.divTotal, 1268250, "받은 배당");
  const s = calcReinvest(10000000, 0, 12, 0, 1, 0, false);
  eq(s.total, 11200000, "재투자 안 하면 자산+현금");
  return krw(r.asset) + "원 (재투자 안 하면 " + krw(s.total) + "원)";
});

check("7) 적립만: 월 100만 원 × 2년, 배당·주가 거의 0 → 원금 2,400만", () => {
  const r = calcReinvest(0, 1000000, 0.0000001, 0, 2, 15.4, true);
  eq(r.contributed, 24000000, "원금");
  eq(r.rows.length, 2, "연도 행 수");
  eq(r.asset, 24000000, "자산");
  return krw(r.asset) + "원";
});

check("8) 빈 입력은 0원이 아니라 안내 문구", () => {
  eq(calcDividend("y", "", "", "", "", 15.4, 4).error, EMPTY_MSG, "배당금");
  eq(calcNeededCapital("", "", 15.4).error, EMPTY_MSG, "필요 투자금");
  eq(calcReinvest("", "", "", "", "", 15.4, true).error, EMPTY_MSG, "재투자");
  return EMPTY_MSG;
});

console.log("\n결과: " + passed + "개 통과, " + failed + "개 실패");
process.exit(failed ? 1 : 0);
