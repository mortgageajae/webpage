/* 렌탈 투자 타당성 계산 엔진 (화면과 분리된 순수 계산). window.RF 로 노출.
   모든 금리는 % 단위 숫자(예: 4.79)로 받는다. */
(function (root) {
  'use strict';

  // ---- 기본 수학 ----
  // 월 유효이자율: 고정은 캐나다식 반기 복리, 변동은 단순 월 복리
  function monthlyRate(ratePct, variable) {
    var r = (+ratePct || 0) / 100;
    return variable ? r / 12 : Math.pow(1 + r / 2, 1 / 6) - 1;
  }
  function pmt(loan, rm, n) {
    if (loan <= 0 || n <= 0) return 0;
    if (rm === 0) return loan / n;
    var f = Math.pow(1 + rm, n);
    return loan * rm * f / (f - 1);
  }
  // 월 상환액 P로 갚을 수 있는 대출원금 (PMT 역산)
  function pv(payment, rm, n) {
    if (payment <= 0 || n <= 0) return 0;
    if (rm === 0) return payment * n;
    return payment * (1 - Math.pow(1 + rm, -n)) / rm;
  }
  function balance(loan, rm, payment, k) {
    if (rm === 0) return Math.max(0, loan - payment * k);
    var f = Math.pow(1 + rm, k);
    return Math.max(0, loan * f - payment * (f - 1) / rm);
  }
  // IRR (연 단위 현금흐름, 이분법)
  function irr(flows) {
    function npv(r) { var s = 0; for (var i = 0; i < flows.length; i++) s += flows[i] / Math.pow(1 + r, i); return s; }
    var lo = -0.99, hi = 1.0, flo = npv(lo), fhi = npv(hi);
    if (!(flo * fhi < 0)) return null;
    for (var i = 0; i < 200; i++) {
      var mid = (lo + hi) / 2, fm = npv(mid);
      if (Math.abs(fm) < 1e-7) return mid;
      if (flo * fm < 0) { hi = mid; } else { lo = mid; flo = fm; }
    }
    return (lo + hi) / 2;
  }

  // ---- BC Property Transfer Tax ----
  // 1% ~$200k, 2% ~$2M, 3% 초과분, 주거용 $3M 초과분 추가 2%.
  // pbrExempt: 목적형 임대주택 면제. 2025-01-01~2030-12-31 등록분은 PTT 전액 면제
  //   (신축·비스트라타·4세대 이상·재매각 아님·10년 임대 약정). 2024년 등록분은 $3M 초과 추가 2%만 면제였음.
  //   출처: gov.bc.ca purpose-built-rental-exemption (2026-12-18 확인)
  function ptt(price, opt) {
    opt = opt || {};
    var p = Math.max(0, +price || 0);
    var t1 = Math.min(p, 200000) * 0.01;
    var t2 = Math.max(0, Math.min(p, 2000000) - 200000) * 0.02;
    var t3 = Math.max(0, p - 2000000) * 0.03;
    var surtax = opt.residential === false ? 0 : Math.max(0, p - 3000000) * 0.02;
    var exempt = opt.pbrExempt ? t1 + t2 + t3 + surtax : 0;
    return { base: t1 + t2 + t3, surtax: surtax, exempt: exempt, total: t1 + t2 + t3 + surtax - exempt };
  }

  // ---- CMHC 보험료 ----
  // table: [{max: LTV상한(%), rate: %}] 오름차순. 상각 할증·MLI 점수 할인 적용.
  function premiumRate(ltvPct, table) {
    for (var i = 0; i < table.length; i++) if (ltvPct <= table[i].max + 1e-9) return table[i].rate;
    return null; // 표 범위를 넘으면 보험 불가
  }
  function amortSurcharge(years, perFive) {
    var extra = Math.max(0, years - 25);
    return Math.ceil(extra / 5 - 1e-9) * perFive;
  }
  // 보험료가 대출에 합산될 때: LTV 한도(기본 대출 기준)와 DSCR 한도(합산 대출 기준)를 함께 만족하는 최대 대출
  function insuredMaxLoan(o) {
    // o: value, ltvPct, noi, dscr, rm, n, table, amortYears, surchargePer5, discountPct, premiumOverride
    var ltvLoan = o.value * o.ltvPct / 100;
    var dsLoan = pv(o.noi / o.dscr / 12, o.rm, o.n); // 합산 대출(기본+보험료) 상한
    // 보험료율은 LTV 구간마다 계단식이라, 대출을 반복해서 줄이고 늘리는 방식은 구간 경계에서 오락가락하다
    // DSCR 한도를 넘는 값에 멈출 수 있다 (2026-12-22 발견·수정). 그래서 구간마다 그 구간 보험료율로
    // 가능한 최대 기본 대출을 구하고, 실제로 그 구간 안에 들어가는 값 중 가장 큰 것을 고른다.
    var base = 0, binding = 'LTV', prevMax = 0, prem;
    for (var k = 0; k < o.table.length; k++) {
      var top = Math.min(o.table[k].max, o.ltvPct);
      if (top <= prevMax) break;
      var pr = premiumOf(top, o);
      if (pr === null) break;
      var bLtv = o.value * top / 100, bDs = dsLoan / (1 + pr / 100), b = Math.min(bLtv, bDs);
      if ((prevMax === 0 || b > o.value * prevMax / 100 + 1e-6) && b > base) { base = b; binding = bDs < bLtv ? 'DSCR' : 'LTV'; }
      prevMax = o.table[k].max;
    }
    if (base === 0 && premiumOf(0, o) === null) return null;
    if (binding === 'LTV' && base < ltvLoan - 0.5) binding = 'DSCR';
    prem = premiumOf(o.value > 0 ? base / o.value * 100 : 0, o);
    return { base: Math.max(0, base), premiumRate: prem, premium: Math.max(0, base) * prem / 100,
      total: Math.max(0, base) * (1 + prem / 100), ltvLoan: ltvLoan, dsLoanTotal: dsLoan, binding: binding };
  }
  function premiumOf(ltv, o) {
    var baseRate = o.premiumOverride > 0 ? o.premiumOverride : premiumRate(ltv, o.table);
    if (baseRate === null || baseRate === undefined) return null;
    var r = baseRate + amortSurcharge(o.amortYears, o.surchargePer5);
    return r * (1 - (o.discountPct || 0) / 100);
  }

  // ---- 보유기간 전망 (연 단위) ----
  // p: equity0(투입 현금), value0(시작 가치), basis(매입가·총사업비, 없으면 value0), loan, payment, rm,
  //    egi0, opex0, rentG, expG, apprG, hold, sellPct
  // 이익 분해: 현금흐름 + 원금상환 + 가치상승 + 개발이익(value0-basis) - 매도비용 - 회수 안 되는 취득비용
  function project(p) {
    var basis = p.basis > 0 ? p.basis : p.value0;
    var sunk = p.equity0 - (basis - p.loan);   // 다운페이 외에 들어간 돈(PTT·클로징·실사비 등)
    var creation = p.value0 - basis;
    var years = [], cum = 0, flows = [-p.equity0];
    for (var t = 1; t <= p.hold; t++) {
      var egi = p.egi0 * Math.pow(1 + p.rentG / 100, t - 1);
      var opex = p.opex0 * Math.pow(1 + p.expG / 100, t - 1);
      var noi = egi - opex, ds = p.payment * 12, cf = noi - ds;
      cum += cf;
      var bal = balance(p.loan, p.rm, p.payment, t * 12);
      var value = p.value0 * Math.pow(1 + p.apprG / 100, t);
      years.push({ t: t, egi: egi, opex: opex, noi: noi, ds: ds, cf: cf, cumCF: cum, bal: bal, value: value,
        principal: p.loan - bal, appreciation: value - p.value0,
        equity: value - bal, totalReturn: cum + (p.loan - bal) + (value - p.value0) + creation - sunk });
      flows.push(cf);
    }
    var last = years[years.length - 1];
    var sellCost = last.value * p.sellPct / 100;
    var netSale = last.value - sellCost - last.bal;
    flows[flows.length - 1] += netSale;
    var profit = last.cumCF + netSale - p.equity0;
    var res = { years: years, sellCost: sellCost, netSale: netSale, profit: profit,
      roi: p.equity0 > 0 ? profit / p.equity0 : null, irr: irr(flows), flows: flows,
      parts: { cf: last.cumCF, principal: last.principal, appreciation: last.appreciation, creation: creation, sellCost: -sellCost, sunk: -sunk } };
    if (p.tax) res.tax = afterTax(p, res);
    return res;
  }

  // ---- 세후 계산 (추정) ----
  // tx: mode('personal'|'corp'), marg(개인 한계세율 %), corpRate(법인 투자소득세율 %), refund(배당 시 환급 %p),
  //     divRate(주주 비적격배당 세율 %), incl(자본이득 포함률 %), acb(취득원가 합계), depBase(감가상각 대상 건물 원가),
  //     ccaRate(%), firstFactor(첫해 배수), finCost(5년 균등 공제하는 금융비용)
  // 가정: 개인은 임대 적자를 다른 소득에서 공제(한계세율만큼 절세). 법인은 적자를 이월하고,
  //       이익은 배당한다고 보아 환급(refund)을 반영한 뒤 주주 배당세를 더한다. CCA는 적자를 만들지 않는 만큼만 청구.
  // 누진세: br = [[구간 상한, 한계세율 %], ...] (마지막 상한 Infinity). x 이하 소득의 세금 합계(공제 전).
  function incomeTax(x, br) {
    var t = 0, lo = 0;
    for (var i = 0; i < br.length && x > lo; i++) { var hi = br[i][0]; t += (Math.min(x, hi) - lo) * br[i][1] / 100; lo = hi; }
    return t;
  }
  function margAt(x, br) { for (var i = 0; i < br.length; i++) if (x < br[i][0]) return br[i][1]; return br[br.length - 1][1]; }

  function afterTax(p, P) {
    var tx = p.tax, corp = tx.mode === 'corp';
    // 개인: 본인 소득(tx.income)이 있으면 '소득+임대 과세소득'의 누진세 − '소득만'의 누진세로 계산
    var useInc = !corp && tx.income != null && tx.brackets;
    // 공동명의: tx.owners = [[소득, 지분(0~1)], ...]. 임대 과세소득·매도 과세분을 지분대로 나눠 각자 소득에 더한다.
    var owners = tx.owners || [[tx.income, 1]];
    function persTax(base, add) { return incomeTax(Math.max(0, base + add), tx.brackets) - incomeTax(Math.max(0, base), tx.brackets); }
    function sumTax(addYear, addSale) {
      return owners.reduce(function (a, o) { var b = o[0] + o[1] * addYear; return a + persTax(b, o[1] * addSale); }, 0);
    }
    var rMarg = tx.marg / 100, rNet = (tx.corpRate - tx.refund) / 100, rDiv = tx.divRate / 100, incl = tx.incl / 100;
    var ucc = Math.max(0, tx.depBase), ccaSum = 0, lossCF = 0, prevBal = p.loan, cum = 0, flows = [-p.equity0], rows = [];
    function corpTax(ti) { var c = ti * rNet; return { corp: c, div: (ti - c) * rDiv }; }
    P.years.forEach(function (y) {
      var interest = y.ds - (prevBal - y.bal); prevBal = y.bal;
      var fin = y.t <= 5 ? tx.finCost / 5 : 0;
      var pre = y.noi - interest - fin;
      var cca = pre > 0 ? Math.min(ucc * tx.ccaRate / 100 * (y.t === 1 ? tx.firstFactor : 1), pre) : 0;
      ucc -= cca; ccaSum += cca;
      var taxable = pre - cca, tax, ct = 0, dt = 0, ti = taxable;
      if (!corp) tax = useInc ? sumTax(0, taxable) : taxable * rMarg;
      else {
        if (taxable < 0) { lossCF -= taxable; ti = 0; } else { var use = Math.min(lossCF, taxable); lossCF -= use; ti = taxable - use; }
        var k = corpTax(ti); ct = k.corp; dt = k.div; tax = ct + dt;
      }
      var cfAT = y.cf - tax; cum += cfAT; flows.push(cfAT);
      rows.push({ t: y.t, interest: interest, fin: fin, cca: cca, ucc: ucc, taxable: taxable, tax: tax, corpTax: ct, divTax: dt, cfAT: cfAT, cumAT: cum, lossCF: lossCF });
    });
    var last = P.years[P.years.length - 1];
    var finRem = tx.finCost * Math.max(0, 5 - P.years.length) / 5;
    var proceeds = last.value - P.sellCost;
    var share = tx.acb > 0 ? Math.min(1, tx.depBase / tx.acb) : 0;
    var pB = proceeds * share, pL = proceeds - pB, costB = tx.depBase, costL = tx.acb - tx.depBase;
    var recapture = 0, terminal = 0, cgB = 0;
    if (pB >= costB) { recapture = costB - ucc; cgB = pB - costB; }
    else if (pB >= ucc) recapture = pB - ucc;
    else terminal = ucc - pB;
    var cg = cgB + (pL - costL), taxableCG = Math.max(0, cg) * incl;
    var saleIncome = recapture - terminal + taxableCG - finRem, saleTax, sct = 0, sdt = 0;
    if (!corp) saleTax = useInc ? sumTax(rows[rows.length - 1].taxable, saleIncome) : saleIncome * rMarg;
    else {
      var ti2 = Math.max(0, saleIncome - lossCF);
      var k2 = corpTax(ti2); sct = k2.corp; sdt = k2.div; saleTax = sct + sdt;
    }
    var netSaleAT = P.netSale - saleTax;
    flows[flows.length - 1] += netSaleAT;
    var profit = cum + netSaleAT - p.equity0;
    return { rows: rows, ccaSum: ccaSum, ucc: ucc, proceeds: proceeds, share: share, recapture: recapture, terminal: terminal,
      capGain: cg, taxableCG: taxableCG, saleIncome: saleIncome, saleTax: saleTax, saleCorpTax: sct, saleDivTax: sdt,
      netSaleAT: netSaleAT, cumAT: cum, profit: profit, roi: p.equity0 > 0 ? profit / p.equity0 : null, irr: irr(flows), flows: flows,
      totalTax: rows.reduce(function (a, r) { return a + r.tax; }, 0) + saleTax };
  }

  root.RF = { monthlyRate: monthlyRate, pmt: pmt, pv: pv, balance: balance, irr: irr, ptt: ptt,
    premiumRate: premiumRate, amortSurcharge: amortSurcharge, insuredMaxLoan: insuredMaxLoan, project: project, afterTax: afterTax, incomeTax: incomeTax, margAt: margAt };
})(typeof window !== 'undefined' ? window : this);
