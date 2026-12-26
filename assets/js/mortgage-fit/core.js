// 고객 답 → 판정. 화면 문구는 report.js, 금리는 rates.js, 이자 계산은 engine.js
(function (G) {
  const { pay, bal } = G.FitEngine;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const scale = (x, best, worst) => worst === best ? 5 : clamp(5 - 4 * (x - best) / (worst - best), 1, 5);
  const E = 1e-9;
  // CMHC Purchase(25년) / Home Start(30년) 보험료. 2026-12-16 확인
  const PREM = { 25: [[.85, .028], [.90, .031], [.95, .04]], 30: [[.85, .03], [.90, .033], [.95, .042]] };
  const minDown = (p, rental) => rental || p >= 1.5e6 ? p * .2 : p <= 5e5 ? p * .05 : 25000 + (p - 5e5) * .1;
  const STD = { g: .39, t: .44 }, EXT = { g: .45, t: .50 }, ALT = .60, RISE = .01;   // 표준 한도 / 넓게 보는 A 렌더 한도 / Alt 한도(GDS·TDS 같음) / 금리 상승 가정.
  const money = x => '$' + Math.ceil(x).toLocaleString('en-CA');

  function assess(A) {
    const n = k => +A[k] || 0, m = k => [].concat(A[k] || []), given = k => A[k] !== undefined && A[k] !== '';
    const goal = A.goal, rental = A.use === 'rental', buying = goal === 'purchase';
    const V = buying ? n('price') : n('value');
    const L = buying ? n('price') - n('down') : goal === 'refinance' ? n('bal') + n('more') : n('bal');
    const ltv = L / V, insured = buying && !rental && ltv > .8 + E;
    const ext30 = A.fthb === 'y' || A.newb === 'y';
    const borrowed = buying && m('downsrc').includes('loan') ? n('borrow') : 0;
    const assumed = [], stops = [];

    // 1. 구조 조건
    if (!(L > 0)) stops.push({ t: T('대출이 필요 없는 금액입니다'), fix: T('금액을 다시 확인해 주세요') });
    if (buying && L > 0) {
      const md = minDown(V, rental);
      if (n('down') < md - 1) stops.push({ t: rental ? T('임대용 집은 다운페이가 20% 이상 필요합니다') : V >= 1.5e6 ? T('$1.5M 이상인 집은 다운페이가 20% 이상 필요합니다') : T('최소 다운페이에 못 미칩니다'), fix: T`다운페이를 ${money(md - n('down'))} 더 마련` });
      if (insured && A.score === '599') stops.push({ t: T('모기지 보험은 신용점수 600점부터 가능합니다'), fix: T('다운페이를 20% 이상으로 늘리거나 신용을 먼저 회복') });
      if (A.status === 'nr') stops.push({ t: T('비거주자는 외국인 주택 구매 제한 대상일 수 있습니다'), fix: T('예외에 해당하는지 먼저 확인') });
    }
    if (goal === 'refinance' && ltv > .8 + E) stops.push({ t: T('재융자는 보통 집값의 80%까지입니다'), fix: T`대출 금액을 ${money(L - V * .8)} 줄이기` });

    // 2. 비용과 소득
    const condo = A.ptype === 'condo', town = A.ptype === 'town';
    const tax = given('tax') ? n('tax') : V * .003; if (!given('tax')) assumed.push(T('재산세(집값의 0.3%)'));
    const heat = condo ? 100 : 150; assumed.push(T`난방비(월 $${heat})`);
    let strata = 0;
    if (condo || town) { strata = given('strata') ? n('strata') : condo ? 450 : 350; if (!given('strata')) assumed.push(T`관리비(월 $${strata})`); }
    const inc1 = A.it1 === 'none' ? 0 : n('inc1'), inc2 = +A.n > 1 && A.it2 !== 'none' ? n('inc2') : 0;
    const hasP = +A.props > 0, rent = A.use === 'owner' ? 0 : n('rent'), prent = hasP ? n('prent') : 0;
    const payoff = goal === 'refinance' && m('refiwhy').includes('debt') ? Math.min(n('card'), n('more')) : 0, card = n('card') - payoff;
    const pcost = hasP ? n('pcost') : 0, pNet = prent * .8 - pcost, debt0 = n('loan') + card * .03 + n('support') + borrowed * .03 + (rental ? n('myhome') : 0);
    const debts = debt0 + Math.max(0, -pNet), debtsAll = debt0 + pcost;
    const incM = (inc1 + inc2) / 12 + (A.use === 'suite' ? rent : 0) + Math.max(0, pNet), incQ = incM * 12, incR = inc1 + inc2 + (rent + prent) * 12;
    const badC = A.score === '599' || m('bad').includes('cp') || m('bad').includes('bk');
    const canExt = !insured && ltv <= .8 + E && !badC;
    const fixedCost = tax / 12 + heat + strata * .5, rCost = tax / 12 + heat + strata;
    // 스트레스 납입금 ps에서 GDS/TDS
    const qual = ps => {
      const net = rental ? rent * .8 - ps - rCost : 0, inc = incM + Math.max(0, net), dv = x => inc > 0 ? x / inc : Infinity;
      return rental ? { gds: null, tds: dv(debts + Math.max(0, -net)) } : { gds: dv(ps + fixedCost), tds: dv(ps + fixedCost + debts) };
    };

    // 3. 대안
    let y = 25;
    if (goal === 'renewal') { if (given('amleft')) y = clamp(Math.round(n('amleft')), 1, 40); else assumed.push(T('남은 상환기간(25년)')); }
    const O = [], add = (term, v, am, refi) => O.push({ term, v, am, refi: !!refi });
    if (goal === 'renewal') { add(5, false, y); add(3, false, y); add(5, true, y); if (A.insnow !== 'y' && ltv <= .8 + E && y < 30) add(5, false, 30, true); }
    else if (insured && !ext30) { add(5, false, 25); add(3, false, 25); add(5, true, 25); }
    else { add(5, false, 30); add(5, false, 25); add(3, false, 30); add(5, true, 30); }
    const bucket = o => rental ? 'Uninsurable_Rental' : buying ? (insured ? 'HighRatio_LowLTV_Owner' : G.FitRates.bucket({ ltv, price: V, am: o.am, fthbNew: ext30 })) : goal === 'renewal' && A.insnow === 'y' ? 'HighRatio_LowLTV_Owner' : 'Uninsurable_Owner';
    const H = { 2: 2, 4: 4 }[A.stay] || 5, tol = +A.r1 >= 1000 ? Infinity : n('r1');

    // 4. 감당 능력과 성향 (0 주의, 1 보통, 2 양호). 낮은 쪽을 기준으로 쓴다
    const lv = {};
    lv.income = inc1 + inc2 <= 0 || A.reg === '0' || A.lose === '0' || A.lose === '1' ? 0 : A.reg === '2' && A.lose === '3' ? 2 : 1;
    lv.spend = A.short === '0' || A.spend === '0' || (A.short === '1' && (A.how === 'card' || A.how === 'late')) ? 0 : A.spend === '2' && A.short === '2' ? 2 : 1;
    lv.cush = +A.cush <= 1 ? 0 : +A.cush - 1;
    const ra = (+A.r2 + +A.r3 + +A.r4) / 3;
    lv.risk = ra < .67 ? 0 : ra < 1.34 ? 1 : 2;
    lv.cap = Math.min(lv.income, lv.spend, lv.cush);
    lv.eff = Math.min(lv.cap, lv.risk);
    const w = { pay: 20, stable: 25, cost: 20, fast: 15, flex: 20 };
    w[A.prio] += 20;
    if (lv.eff === 0) w.stable += 15;
    if (lv.eff === 2) w.stable -= 10;
    if (H === 2) w.flex += 15;
    if (A.lump === 'big') w.flex += 10;
    const ws = Object.values(w).reduce((a, b) => a + b, 0); let left = 100;
    Object.keys(w).forEach((k, i, a) => { w[k] = i === a.length - 1 ? left : Math.round(w[k] / ws * 100); left -= w[k]; });

    O.forEach((o, i) => {
      o.id = 'ABCD'[i]; o.n = o.v ? T`${o.term}년 변동 · ${o.am}년 상환` : T`${o.term}년 고정 · ${o.am}년 상환`;
      o.bucket = bucket(o); o.r = G.FitRates.table[o.bucket][o.v ? 2 : o.term === 3 ? 0 : 1] / 100;
      let pr = 0;
      if (insured && ltv <= .95 + E) { pr = PREM[o.am].find(x => ltv <= x[0] + E)[1]; if (ltv > .9 + E && borrowed > 0) pr += .005; }
      o.premRate = pr; o.prem = L * pr; o.L = L + o.prem; o.lim = STD; o.ext = false; o.add = 0;
      const ratio = () => {
        o.p = pay(o.L, o.r, o.am, o.v); o.q = Math.max(o.r + .02, .0525); o.ps = pay(o.L, o.q, o.am, o.v);
        const q = qual(o.ps); o.gds = q.gds; o.tds = q.tds;
        o.okRatio = (o.gds === null || o.gds <= o.lim.g + E) && o.tds <= o.lim.t + E;
      };
      ratio();
      // 표준 한도를 넘으면 넓게 보는 A 렌더 기준으로 다시 계산. GDS만 넘고 TDS가 44% 이하면 가산 금리가 없다. 지금 렌더에서 하는 갱신은 심사가 없으므로 제외
      if (!o.okRatio && canExt && (goal !== 'renewal' || o.refi)) { o.ext = true; o.lim = EXT; if (o.tds > STD.t) o.add = G.FitRates.ext; o.r += o.add; ratio(); }
      const M = Math.min(60, o.am * 12), bT = M >= o.am * 12 ? 0 : bal(o.L, o.r, o.am, M, o.v);
      o.princ = o.L - bT; o.interest = o.p * M - o.princ;
      o.at = o.v ? 12 : o.term * 12;
      o.up = o.at < o.am * 12 ? pay(bal(o.L, o.r, o.am, o.at, o.v), o.r + RISE, o.am - o.at / 12, o.v) - o.p : 0;
      o.shock = o.at < H * 12 ? o.up : 0;
      o.flex = o.v ? 5 : H < o.term ? 1 : o.term === 3 ? 3 : 2;
      o.why = [];
      if ((goal !== 'renewal' || o.refi) && !o.okRatio) o.why.push(T('비율 초과'));
      if (o.shock > tol) o.why.push(T('허용치 초과'));
      if (o.v && lv.eff === 0) o.why.push(T('감당 여력 부족'));
      o.ok = !o.why.length;
    });
    const mn = k => Math.min(...O.map(o => o[k])), mxp = Math.max(...O.map(o => o.princ));
    O.forEach(o => {
      o.s = { pay: scale(o.p, mn('p'), mn('p') * 1.2), stable: scale(o.shock, 0, Math.max(1, mn('p') * .11)), cost: scale(o.interest, mn('interest'), mn('interest') * 1.2), fast: scale(-o.princ, -mxp, -mxp / 2), flex: o.flex };
      o.total = Object.keys(w).reduce((t, k) => t + o.s[k] * w[k], 0) / 100;
    });
    const best = [...O].sort((a, b) => b.ok - a.ok || (a.ok ? a.add - b.add : 0) || (b.ok ? b.total - a.total : a.why.length - b.why.length || a.tds - b.tds))[0], lim = best.lim;
    let switchExt = false;
    if (goal === 'renewal' && canExt && !best.okRatio) {
      const q = qual(pay(best.L, Math.max(best.r + G.FitRates.ext + .02, .0525), best.am, best.v));
      switchExt = (q.gds === null || q.gds <= EXT.g + E) && q.tds <= EXT.t + E;
    }

    // 5. 경로: A / alt / review(비율 초과) / stay(갱신, 기존 렌더 우선) / fix(구조 조건 미달)
    const altOk = !insured && ltv <= .8 + E && O.some(o => (o.gds === null || o.gds <= ALT) && o.tds <= ALT);
    const route = stops.length ? 'fix' : goal === 'renewal' ? (badC || !best.okRatio ? 'stay' : 'A') : badC ? (altOk ? 'alt' : 'review') : O.some(o => o.okRatio) ? 'A' : altOk ? 'alt' : 'review';

    // 6. 시나리오: 계약금리로 실제 나가는 돈 (관리비와 임대료 전액)
    const life = m('life'), base = best.p + tax / 12 + heat + strata + debtsAll, S = [];
    const sc = (name, cost, inc, note) => { const s = { id: 'S' + S.length, n: name, cost, inc, ratio: inc > 0 ? cost / (inc / 12) : Infinity, note, gap: Math.max(0, cost - .44 * inc / 12) }; S.push(s); return s; };
    const earn = inc1 + inc2, two = inc1 > 0 && inc2 > 0, cut = two ? inc2 : earn * .4; let worst = null;
    sc(T('현재 조건'), base, incR, T('후보안, 계약금리'));
    if (earn > 0) sc(two ? T('본인 소득 20% 감소') : T('소득 20% 감소'), base, incR - (two ? inc1 : earn) * .2, T('이직, 근무시간 축소'));
    sc(best.v ? T('금리 +1%p') : T`${best.term}년 뒤 갱신 금리 +1%p`, base + best.up, incR, T('소득과 다른 지출은 그대로'));
    if (earn > 0) {
      worst = sc(two ? T('공동 신청인 소득 중단') : T('소득 40% 감소'), base, incR - cut, life.includes('baby') ? T('육아휴직 등. EI 급여는 넣지 않음') : T('실직, 휴직 등. EI 급여는 넣지 않음'));
      sc(T('금리 +1%p와 소득 감소'), base + best.up, incR - cut * .5, two ? T('공동 소득 50% 감소와 동시') : T('소득 20% 감소와 동시'));
    }
    if (rent > 0) sc(T('이 집 임대료가 끊김'), base, incR - rent * 12, T('공실, 세입자 교체'));
    const old = buying ? 0 : n('curpay') || (goal === 'renewal' && n('currate') ? pay(n('bal'), n('currate') / 100, y, A.curtype === 'v') : 0);
    const avail = rental ? lim.t * incM - debts + rent * .8 - rCost : Math.min(lim.t * incM - debts, lim.g * incM) - fixedCost;
    const need = rental ? best.ps + rCost - rent * .8 : best.ps + fixedCost;
    return {
      A, m, goal, buying, rental, V, L, ltv, insured, ext30, borrowed, stops, assumed, tax, heat, strata, inc1, inc2, earn, rent, prent, incQ, incR, debts, debtsAll, pcost, card, payoff, lim, switchExt,
      O, best, route, badC, altOk, H, tol, lv, w, S, base, worst, two, life,
      needFund: worst ? worst.gap * 12 : 0, old, delta: old ? best.p - old : null, maxL: best.ps > 0 ? Math.max(0, L * avail / best.ps) : 0,
      minInc: Math.max(0, (Math.max(0, need) + debts) / lim.t, rental ? 0 : need / lim.g) * 12,
      hasLiq: given('liq'), liq: n('liq'), runway: given('liq') ? n('liq') / base : null,
      ltvDown: best.L / (V * .85), retire: +A.age + best.am > 65,
    };
  }
  G.FitCore = { assess, minDown };
})(typeof window === 'undefined' ? globalThis : window);
