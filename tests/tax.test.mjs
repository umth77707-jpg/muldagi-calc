// 해외주식 양도소득세 계산기 — 계산 함수 단위 테스트
// 실행: node tests/tax.test.mjs
// tax/index.html 은 단일 파일로 배포하므로 계산 로직을 아래에 그대로 복사해 검증합니다.
// (복사본이 tax/index.html 과 달라지면 0번 테스트가 실패합니다.)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

/* eslint-disable no-var */
// ==CALC-START==
var EMPTY_MSG = '값을 입력하세요';
var TAX_DEDUCTION = 2500000; // 해외주식 양도소득 기본공제 (연 250만 원)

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

function feeRate(v) { var x = toNum(v); return isFinite(x) && x >= 0 ? x / 100 : 0; }

// 매매 1건의 원화 양도차익 (t: {buyPrice, qty, buyRate, sellPrice, sellRate}, 달러·원/달러)
function calcTradeGain(t, buyFeePct, sellFeePct) {
  var bp = toNum(t.buyPrice), q = toNum(t.qty), br = toNum(t.buyRate), sp = toNum(t.sellPrice), sr = toNum(t.sellRate);
  if (!isPos(bp) || !isPos(q) || !isPos(br) || !isPos(sp) || !isPos(sr)) return null;
  var buyKrw = bp * q * br, sellKrw = sp * q * sr;
  var fees = buyKrw * feeRate(buyFeePct) + sellKrw * feeRate(sellFeePct);
  return {
    buyKrw: buyKrw, sellKrw: sellKrw, fees: fees,
    stockGain: (sp - bp) * q * br,   // 주가 차익 (매수 환율 기준)
    fxGain: sp * q * (sr - br),      // 환차익
    gain: sellKrw - buyKrw - fees    // 양도차익 (수수료 = 필요경비 차감)
  };
}

// 연간 양도차익 합계 → 세금 (기본공제 250만 원, 양도소득세 20% + 지방소득세 = 양도소득세의 10%)
function calcOverseasTax(netGain) {
  var g = toNum(netGain);
  if (!isFinite(g)) return { ok: false, error: EMPTY_MSG };
  var base = Math.max(0, Math.floor(g) - TAX_DEDUCTION);
  var incomeTax = Math.floor(base * 0.2);
  var localTax = Math.floor(incomeTax * 0.1);
  var tax = incomeTax + localTax;
  return {
    ok: true, netGain: Math.floor(g), base: base,
    deductionUsed: Math.min(TAX_DEDUCTION, Math.max(0, Math.floor(g))),
    deductionLeft: Math.max(0, TAX_DEDUCTION - Math.max(0, Math.floor(g))),
    incomeTax: incomeTax, localTax: localTax, tax: tax,
    effectivePct: g > 0 ? roundTo(tax / g * 100, 2) : 0,
    afterTax: Math.floor(g) - tax
  };
}

// 여러 건 합산 (손익 통산)
function calcTaxFromTrades(trades, buyFeePct, sellFeePct) {
  var sum = { gain: 0, stockGain: 0, fxGain: 0, fees: 0, buyKrw: 0, sellKrw: 0 }, used = [];
  (trades || []).forEach(function (t) {
    var r = calcTradeGain(t, buyFeePct, sellFeePct);
    used.push(r);
    if (!r) return;
    for (var k in sum) sum[k] += r[k];
  });
  var n = used.filter(Boolean).length;
  if (!n) return { ok: false, error: EMPTY_MSG };
  var tax = calcOverseasTax(sum.gain);
  tax.count = n; tax.rows = used;
  tax.stockGain = Math.round(sum.stockGain); tax.fxGain = Math.round(sum.fxGain);
  tax.fees = Math.round(sum.fees); tax.buyKrw = Math.round(sum.buyKrw); tax.sellKrw = Math.round(sum.sellKrw);
  return tax;
}

// 간단 계산: 이익 합계 − 손실 합계 − 기타 필요경비
function calcTaxSimple(profit, loss, expense) {
  var p = toNum(profit), l = toNum(loss), e = toNum(expense);
  if (!isFinite(p) || p < 0) return { ok: false, error: EMPTY_MSG };
  l = isFinite(l) && l > 0 ? l : 0; e = isFinite(e) && e > 0 ? e : 0;
  var r = calcOverseasTax(p - l - e);
  r.profit = p; r.loss = l; r.expense = e;
  return r;
}

// 올해 남은 기본공제 안에서 세금 없이 이익을 실현할 수 있는 수량
// realized: 올해 이미 실현한 순손익(원, 손실이면 음수)
function calcTaxFreeSell(realized, avgUsd, avgRate, curUsd, curRate, holdQty, buyFeePct, sellFeePct) {
  var z = toNum(realized), a = toNum(avgUsd), ar = toNum(avgRate), c = toNum(curUsd), cr = toNum(curRate), h = toNum(holdQty);
  if (!isFinite(z)) z = 0;
  if (!isPos(a) || !isPos(ar) || !isPos(c) || !isPos(cr) || !isPos(h)) return { ok: false, error: EMPTY_MSG };
  var perShare = c * cr * (1 - feeRate(sellFeePct)) - a * ar * (1 + feeRate(buyFeePct));
  var room = TAX_DEDUCTION - z;
  var res = { ok: true, room: Math.max(0, Math.floor(room)), perShare: roundTo(perShare, 2), holdQty: h };
  res.allGain = Math.floor(perShare * h);
  res.allTax = calcOverseasTax(z + perShare * h);
  if (perShare <= 0) { res.noGain = true; return res; }
  if (room <= 0) { res.qty = 0; res.qtyFrac = 0; res.gainAtQty = 0; return res; }
  var exact = room / perShare;
  res.qty = Math.min(h, Math.floor(exact + 1e-9));
  res.qtyFrac = Math.min(h, Math.floor(exact * 100 + 1e-7) / 100);
  res.gainAtQty = Math.floor(perShare * res.qty);
  res.canSellAll = exact >= h;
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
const html = readFileSync(join(here, "..", "tax/index.html"), "utf8");
const norm = (s) => s.replace(/\s+/g, " ").trim();

check("0) tax/index.html 의 계산 로직과 테스트 복사본이 같다", () => {
  const m = html.match(/\/\/ ==CALC-START==[\s\S]*?\/\/ ==CALC-END==/);
  if (!m) throw new Error("CALC 블록을 찾지 못했습니다");
  const mine = readFileSync(fileURLToPath(import.meta.url), "utf8").match(/\/\/ ==CALC-START==[\s\S]*?\/\/ ==CALC-END==/)[0];
  eq(norm(m[0]), norm(mine), "CALC 블록");
  return "동기화됨";
});

check("1) $100×10주(환율 1,300) → $120(환율 1,400) 매도, 수수료 0: 차익 380,000 = 주가 260,000 + 환차익 120,000", () => {
  const r = calcTradeGain({ buyPrice: 100, qty: 10, buyRate: 1300, sellPrice: 120, sellRate: 1400 }, 0, 0);
  eq(Math.round(r.buyKrw), 1300000, "원화 매수금액");
  eq(Math.round(r.sellKrw), 1680000, "원화 매도금액");
  eq(Math.round(r.gain), 380000, "양도차익");
  eq(Math.round(r.stockGain), 260000, "주가 차익");
  eq(Math.round(r.fxGain), 120000, "환차익");
  return "차익 " + krw(Math.round(r.gain)) + "원";
});

check("2) 같은 매매, 수수료 0.25%/0.25%: 필요경비 7,450원 → 차익 372,550", () => {
  const r = calcTradeGain({ buyPrice: 100, qty: 10, buyRate: 1300, sellPrice: 120, sellRate: 1400 }, 0.25, 0.25);
  eq(Math.round(r.fees), 7450, "수수료");
  eq(Math.round(r.gain), 372550, "양도차익");
  return "차익 " + krw(Math.round(r.gain)) + "원";
});

check("3) 연간 차익 1,000만 원 → 과세표준 750만, 양도세 150만 + 지방세 15만 = 165만", () => {
  const r = calcOverseasTax(10000000);
  eq(r.base, 7500000, "과세표준");
  eq(r.incomeTax, 1500000, "양도소득세");
  eq(r.localTax, 150000, "지방소득세");
  eq(r.tax, 1650000, "합계");
  eq(r.effectivePct, 16.5, "실효세율");
  return "세금 " + krw(r.tax) + "원";
});

check("4) 차익 200만 원 → 세금 0, 남은 공제 50만 / 손실 −100만 → 세금 0", () => {
  const a = calcOverseasTax(2000000);
  eq(a.tax, 0, "세금"); eq(a.deductionLeft, 500000, "남은 공제");
  const b = calcOverseasTax(-1000000);
  eq(b.tax, 0, "손실 세금"); eq(b.deductionLeft, 2500000, "손실 시 남은 공제");
  return "0원 / 0원";
});

check("5) 손익 통산: +500만 매매와 −100만 매매 → 순차익 400만, 세금 330,000", () => {
  const r = calcTaxFromTrades([
    { buyPrice: 100, qty: 100, buyRate: 1000, sellPrice: 150, sellRate: 1000 },
    { buyPrice: 50, qty: 100, buyRate: 1000, sellPrice: 40, sellRate: 1000 },
    { buyPrice: "", qty: "", buyRate: "", sellPrice: "", sellRate: "" }
  ], 0, 0);
  eq(r.count, 2, "계산된 건수");
  eq(r.netGain, 4000000, "순차익");
  eq(r.tax, 330000, "세금");
  return "세금 " + krw(r.tax) + "원";
});

check("6) 간단 계산: 이익 1,200만 − 손실 300만 → 세금 1,430,000", () => {
  const r = calcTaxSimple("12,000,000", "3,000,000", "");
  eq(r.netGain, 9000000, "순차익");
  eq(r.tax, 1430000, "세금");
  return "세금 " + krw(r.tax) + "원";
});

check("7) 비과세 한도: 올해 +100만 실현, 평단 $100(1,300) → $150(1,400), 100주 → 18주(18.75)", () => {
  const r = calcTaxFreeSell(1000000, 100, 1300, 150, 1400, 100, 0, 0);
  eq(r.perShare, 80000, "1주당 이익");
  eq(r.room, 1500000, "남은 공제");
  eq(r.qty, 18, "정수 수량");
  eq(r.qtyFrac, 18.75, "소수점 수량");
  eq(r.gainAtQty, 1440000, "그만큼 팔 때 이익");
  const m = calcTaxFreeSell(-500000, 100, 1300, 150, 1400, 100, 0, 0);
  eq(m.qty, 37, "손실 50만이면");
  return "18주 / 손실 50만이면 37주";
});

check("8) 빈 입력은 0원이 아니라 안내 문구", () => {
  eq(calcTaxFromTrades([{ buyPrice: "", qty: "", buyRate: "", sellPrice: "", sellRate: "" }], 0.25, 0.25).error, EMPTY_MSG, "종목별");
  eq(calcTaxSimple("", "", "").error, EMPTY_MSG, "간단");
  eq(calcTaxFreeSell("", "", "", "", "", "", 0, 0).error, EMPTY_MSG, "비과세 한도");
  return EMPTY_MSG;
});

console.log("\n결과: " + passed + "개 통과, " + failed + "개 실패");
process.exit(failed ? 1 : 0);
