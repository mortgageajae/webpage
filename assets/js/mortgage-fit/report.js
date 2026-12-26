// 판정 결과 → 리포트 화면과 요약 글. 한국어가 원문, 영어는 en.js
(function (G) {
  const $ = x => '$' + Math.round(x).toLocaleString('en-CA');
  const P = x => isFinite(x) ? (x * 100).toFixed(1) + '%' : T('계산 불가');
  const R2 = x => (x * 100).toFixed(2) + '%';
  const up100 = x => $(Math.ceil(x / 100) * 100);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const tag = (k, t) => `<span class="tag ${k}">${t}</span>`;
  const BK = { HighRatio_LowLTV_Owner: 'Insured', Insurable_Owner: 'Insurable', Uninsurable_Owner: 'Uninsurable', Uninsurable_Rental: T('Uninsurable (임대)') };
  const LV = [T('주의'), T('보통'), T('양호')];
  const OPT = (id, v) => { for (const s of G.STEPS) for (const q of s.q) if (q.id === id && q.o) { const o = q.o.find(o => o[0] === v); return o ? o[1] : ''; } return ''; };

  function risks(r) {
    const A = r.A, b = r.best, x = [], add = (n, l, i, f) => x.push({ n, l, i, f });   // l, i: 0 낮음 1 중간 2 높음
    const fam = r.life.some(k => ['baby', 'job', 'retire', 'care', 'split'].includes(k));
    if (r.worst) {
      const l = A.lose === '0' || A.lose === '1' || r.life.includes('baby') || r.life.includes('retire') ? 2 : A.lose === '3' && !fam ? 0 : 1;
      add(r.life.includes('baby') ? T('육아휴직 등으로 소득 감소') : T('소득 감소나 실직'), l, r.worst.ratio > .44 ? 2 : 1, r.needFund > 0 ? T`${up100(r.needFund)} 이상을 비상자금으로 따로 보관` : T('비상자금을 3~6개월치로 유지'));
    }
    if (r.delta !== null && r.delta > 0) add(T('갱신하면서 납입금 상승'), 2, r.delta > r.tol ? 2 : 1, T`지금보다 월 ${$(r.delta)} 증가. 만기 4~6개월 전부터 금리 비교`);
    if (b.v) add(T('금리 상승으로 납입금 증가'), 1, b.up > r.tol ? 2 : 1, T`+1%p면 월 ${$(b.up)} 증가. 고정으로 바꾸는 조건을 미리 확인`);
    else if (b.up > 0) add(T`${b.term}년 뒤 갱신 때 납입금 상승`, 1, b.up > r.tol ? 2 : 1, T('만기 전 금리 비교, 여유 있을 때 중도상환'));
    const soft = k => ['bfs', 'var', 'abroad'].includes(A[k]);
    if (soft('it1') || (r.inc2 > 0 && soft('it2'))) add(T('소득이 일부만 인정됨'), A.yr1 === '2' && !soft('it2') ? 1 : 2, r.incQ - r.minInc < r.incQ * .15 ? 2 : 1, T('2년치 세금 신고서(T1)와 NOA로 먼저 확인'));
    if (r.lv.spend === 0) add(T('생활비 부족으로 빚 증가'), A.short === '0' ? 2 : 1, 1, r.card > 0 ? T`카드·LOC ${$(r.card)}부터 상환` : T('월 예산을 정하고 비상자금을 따로 관리'));
    const sell = r.H < b.term || r.life.includes('split') || A.lump === 'big';
    if (!b.v && b.term) add(T('만기 전 해지로 위약금 발생'), sell ? 2 : 0, 1, T('이전(port) 조건과 위약금 계산 방식을 계약 전에 확인'));
    if (r.goal !== 'purchase' && ['12', '36', '60'].includes(A.mature) && (r.goal === 'refinance' || A.mature !== '12')) add(T('지금 바꾸면 위약금 발생'), 2, A.curtype === 'v' ? 1 : 2, A.curtype === 'v' ? T('변동은 보통 3개월치 이자. 절약액과 비교') : T('고정은 IRD가 클 수 있음. 현재 렌더에 금액 요청'));
    if (r.ltv > .65) add(T('집값 15% 하락'), 0, r.ltvDown > .95 ? 2 : 1, T`LTV ${P(r.ltvDown)}로 올라 재융자와 렌더 이동이 어려워짐`);
    if (r.rent > 0 || r.prent > 0) add(T('임대 공실'), 1, r.rental ? 2 : 1, T('임대료 3개월치를 따로 준비'));
    if (r.retire) add(T('은퇴 뒤까지 상환이 이어짐'), 2, 1, T('은퇴 시점의 잔액을 정하고 중도상환 계획을 세움'));
    if (A.ins === 'n' || A.ins === 'w') add(A.ins === 'n' ? T('사망·장애 때 상환할 보험 없음') : T('퇴사하면 단체보험이 사라짐'), 0, 2, T('모기지 보험과 개인 보험을 비교'));
    if (r.route === 'alt') add(T('Alt 만기 때 A로 못 옮김'), 1, 2, T('만기 6개월 전까지 신용과 소득 서류를 정리'));
    return x.sort((a, b) => (b.l + b.i) - (a.l + a.i) || b.i - a.i).slice(0, 7).map((k, i) => ({ ...k, id: 'R' + (i + 1) }));
  }

  function headline(r) {
    const [a, b] = headline0(r);
    return r.rent > 0 || r.prent > 0 ? [a, (b ? b + ' ' : '') + T('임대 소득은 렌더마다 인정하는 비율과 방식(오프셋·소득 가산)이 달라 이 결과는 참고용입니다. 최대 대출 금액은 임대 서류를 보고 렌더별로 검토해야 정할 수 있습니다.')] : [a, b];
  }
  function headline0(r) {
    const b = r.best, m = r.lim.t - b.tds;
    if (r.route === 'fix') return [T`지금 조건으로는 먼저 바꿔야 할 것이 있습니다.`, r.stops.map(s => T`${s.t}. 방법: ${s.fix}.`).join(' ')];
    if (r.route === 'alt') return [T('지금은 Alt 렌더가 현실적인 선택입니다.'), (r.badC ? T('최근 신용 문제 때문에 A 렌더 승인이 어려울 수 있습니다. ') : T('A 렌더의 부채비율 한도를 넘지만, Alt는 GDS·TDS 60%까지 보는 곳이 있습니다. ')) + T('1~2년 짧은 텀으로 시작하고, 조건을 갖춰 A 렌더로 옮기는 계획이 필요합니다.')];
    if (r.route === 'review') return [T('지금 조건으로는 승인이 어려워 보입니다.'), r.earn <= 0 && r.incQ <= 0 ? T('인정되는 소득이 없습니다. 자산이나 다른 방법은 상담에서 확인합니다.') : r.maxL > 0 && r.maxL < r.L ? T`A 렌더의 부채비율 기준으로는 대출이 약 ${$(Math.floor(r.maxL / 1000) * 1000)}까지 가능해 보입니다.` : r.maxL <= 0 ? T('지금 있는 부채만으로 한도에 가깝습니다. 부채를 먼저 줄여야 합니다.') : T('신용 문제가 있어 렌더별 확인이 필요합니다.')];
    if (r.route === 'stay') return [T('지금 렌더에서 갱신하는 조건을 먼저 확인하세요.'), T`${r.switchExt ? T('옮기려면 GDS 45%, TDS 50%까지 보는 일부 A 렌더를 찾아야 하고, 금리가 0.2%p 이상 높을 수 있습니다. 렌더에 따라 예외 승인이나 고자산(High Net Worth) 프로그램이 필요할 수 있습니다.') : T('다른 렌더로 옮길 때 심사를 통과하기 어려울 수 있습니다.')} 갱신 조건으로는 ${b.n}이 ${b.ok ? T('1순위 후보입니다') : T('가장 가까운 안입니다')}.`];
    if (!b.ok) return [T`모든 조건을 만족하는 안이 아직 없습니다.`, T`가장 가까운 안은 ${b.n}이며, 걸리는 점은 '${b.why.join(', ')}'입니다.`];
    const cr = r.m('bad').some(k => k !== 'no') ? T(' 다만 연체나 체납 기록 때문에 A 렌더 승인은 신용 보고서를 봐야 알 수 있습니다.') : '';
    return [T`1순위 후보는 ${b.n}입니다.`, (r.goal === 'renewal' ? (r.delta > 0 ? T`지금보다 월 ${$(r.delta)} 오를 수 있습니다.` : T('같은 조건의 렌더 이동도 비교할 만합니다.')) : b.ext ? T`표준 한도(39/44)는 넘지만 GDS 45%, TDS 50%까지 보는 일부 A 렌더에서 가능해 보입니다. 렌더에 따라 가산 금리가 붙거나, 예외 승인 또는 고자산(High Net Worth) 프로그램이 필요할 수 있습니다. ${b.add ? T`금리는 ${(b.add * 100).toFixed(1)}%p 높게 계산했습니다.` : T('TDS가 44% 이하라 가산 금리 없이 계산했습니다.')}` : m < .03 ? T('승인 비율 기준은 통과하지만 여유가 적습니다.') : m < .08 ? T('승인 비율 기준은 통과하고, 여유는 보통입니다.') : T('승인 비율 기준을 여유 있게 통과합니다.')) + cr];
  }

  function checks(r) {
    const A = r.A, b = r.best, c = [];
    const need = r.goal !== 'renewal';
    c.push([T('승인 기준'), r.route === 'fix' ? tag('no', T('미달')) : b.okRatio ? (r.badC || r.m('bad').some(k => k !== 'no') ? tag('wa', T('신용 확인')) : tag('ok', b.ext ? T('비율 기준 통과 (넓은 기준)') : T('비율 기준 통과'))) : tag(need ? 'no' : 'wa', need ? T('초과') : T('이동 때 주의')), T`${b.gds === null ? '' : T`GDS ${P(b.gds)} (한도 ${P(r.lim.g)}), `}TDS ${P(b.tds)} (한도 ${P(r.lim.t)})`]);
    if (r.delta !== null) c.push([T('이번 납입금 변화'), r.delta <= 0 ? tag('ok', T('감소')) : r.delta <= r.tol ? tag('ok', T('감당 가능')) : tag('wa', T('주의')), T`현재 ${$(r.old)}에서 ${$(b.p)}로 ${r.delta > 0 ? $(r.delta) + T(' 증가') : $(-r.delta) + T(' 감소')}`]);
    c.push([T('금리 변동'), b.up <= r.tol ? tag('ok', T('감당 가능')) : tag('wa', T('조건부')), T`${b.v ? T('금리가') : T`${b.term}년 뒤 갱신 때`} 1%p 오르면 월 ${$(b.up)} 증가. 감당 가능하다고 답한 금액은 ${r.tol === Infinity ? T('$1,000 이상') : $(r.tol)}`]);
    if (r.worst) c.push([T('소득 변동'), r.worst.ratio <= .44 ? tag('ok', T('양호')) : tag('wa', T('조건부')), T`${r.worst.n} 때 부담률 ${P(r.worst.ratio)}${r.needFund > 0 ? T`. 1년 버티려면 약 ${up100(r.needFund)} 필요` : ''}`]);
    c.push([T('현금 관리'), r.lv.spend === 0 ? tag('wa', T('주의')) : tag('ok', LV[r.lv.spend]), T`${OPT('spend', A.spend)}, 생활비 부족 ${OPT('short', A.short)}`]);
    return c;
  }

  function reasons(r) {
    const b = r.best, x = [], shaky = r.life.some(k => ['baby', 'job', 'retire', 'care', 'split'].includes(k));
    if (b.v) { x.push(T('만기 전에 바꿔도 위약금이 보통 3개월치 이자여서 계획이 달라져도 부담이 적습니다.')); x.push(T`금리가 1%p 오르면 월 ${$(b.up)} 늘지만, 감당할 수 있다고 답한 범위 안입니다.`); }
    else {
      x.push(T`${b.term}년 동안 납입금이 같습니다.${shaky && b.term === 5 ? T(' 소득이 바뀔 수 있는 시기에 금리까지 오르는 상황을 피합니다.') : ''}`);
      if (b.term === 3) x.push(T('5년보다 일찍 조건을 다시 고를 수 있습니다.'));
    }
    const t = r.O.find(o => o !== b && o.term === b.term && o.v === b.v && o.am !== b.am && o.ext === b.ext);
    if (t) x.push(b.am > t.am ? T`${t.am}년보다 월 ${$(t.p - b.p)} 적습니다. 여유가 생기면 중도상환으로 기간을 줄입니다.` : T`${t.am}년보다 월 ${$(b.p - t.p)} 많지만 5년 동안 원금을 ${$(b.princ - t.princ)} 더 갚습니다.`);
    if (!b.v && r.H < b.term) x.push(T`보유 계획(${r.H}년)보다 텀이 깁니다. 이전(port)이 안 되면 위약금이 생길 수 있습니다.`);
    return x;
  }

  function extra(r) {
    const A = r.A, b = r.best, x = [], v = r.O.find(o => o.v), f = r.O.filter(o => !o.v).sort((p, q) => q.total - p.total)[0];
    if (!b.v && v) { const d = b.interest - v.interest; x.push([T('변동금리'), (d > 0 ? T`금리가 그대로라면 5년 이자가 ${$(d)} 적습니다. ` : T('지금은 이자 차이가 크지 않습니다. ')) + (v.why.length ? T`이번에는 '${v.why.join(', ')}' 때문에 뺐습니다.` : T('우선순위 점수에서 밀렸습니다.'))]); }
    if (b.v && f) x.push([T('고정금리'), T`납입금이 변하지 않는 것이 더 중요해지면 ${f.n}을 선택할 수 있습니다. 월 ${$(Math.abs(f.p - b.p))} ${f.p > b.p ? T('많습니다') : T('적습니다')}.`]);
    if (r.insured) x.push([T('모기지 보험료'), T`${$(b.prem)} (대출의 ${R2(b.premRate)})를 대출에 더해 계산했습니다.`, 'prem']);
    if (A.need === 'yes' || A.need === 'may') x.push([T('HELOC 결합'), r.rental ? T('임대용 집은 렌더마다 조건이 달라 상담에서 확인합니다.') : r.ltv > .8 ? T('지금은 LTV가 80%를 넘어 함께 쓸 수 없습니다.') : r.lv.spend === 0 ? T('부족한 생활비를 빚으로 메울 위험이 있어 지금은 권하지 않습니다.') : r.ltv > .65 ? T('가능해도 쓸 수 있는 한도가 작습니다. HELOC는 집값의 65%까지이고, 모기지와 합쳐 보통 80%까지입니다.') : T('검토할 만합니다. HELOC는 집값의 65%까지이고, 모기지와 합쳐 보통 80%까지입니다.'), 'heloc']);
    if (r.payoff > 0) x.push([T('부채 통합'), T`카드·LOC ${$(r.payoff)}를 갚는 것으로 계산했습니다. 월 최소 상환액이 ${$(r.payoff * .03)} 줄지만, 갚는 기간은 길어집니다. <a href="${G.FitBase}/calculators/debt-consolidation/">부채통합 계산기</a>`, 'debt']);
    if (r.H <= 2 && r.buying) x.push([T('짧은 보유 계획'), T('2년 안에 팔면 구매·매각 비용이 커서 손해가 날 수 있습니다. 구매 시점부터 상담에서 다시 확인합니다.'), 'stay']);
    return x;
  }

  function holds(r) {
    const A = r.A, b = r.best, h = [], add = (a, c) => h.push([a, c]);
    add(T('소득 서류'), r.incQ > r.minInc ? T`인정 소득이 ${$(r.minInc)} 미만이면 한도 초과` : T`한도를 맞추려면 인정 소득 ${$(r.minInc)} 필요`);
    if (A.yr1 === '0' || A.yr1 === '1') add(T('현재 일을 시작한 시기와 경력'), T('수습 중이거나 2년 미만이면 일부만 인정될 수 있음'));
    add(T('신용 보고서'), A.score === '680' ? T('680점 미만이면 렌더 선택과 금리가 달라질 수 있음') : T('점수에 따라 렌더와 금리가 달라짐'));
    if (r.route === 'alt') add(T('Alt 금리로 다시 계산한 부채비율과 렌더의 신용점수·LTV 조건'), T('60%를 넘거나 조건이 안 맞으면 대출을 줄여야 함'));
    else if (b.ext || r.switchExt) add(T('부채비율을 넓게 보는 렌더의 가산 금리, 예외 승인·고자산 프로그램 여부, 신용점수·지역·LTV 조건'), T('조건이 안 맞으면 대출을 줄이거나 Alt를 검토'));
    if (r.m('bad').some(k => k !== 'no')) add(T('신용 문제의 시기와 해결 여부'), T('정리된 지 얼마나 됐는지에 따라 A/Alt가 갈림'));
    add(T('실제 금리와 렌더 조건'), T('금리 차이가 바뀌면 대안 비교를 다시 계산'));
    if (r.assumed.length) add(T('추정한 값: ') + r.assumed.join(', '), r.lim.t > b.tds ? T`월 ${$((r.lim.t - b.tds) * r.incQ / 12)} 넘게 늘면 TDS 초과` : T('실제 금액으로 다시 계산'));
    if (r.buying) {
      const s = r.m('downsrc'); if (s.includes('gift')) add(T('증여 확인서(Gift letter)와 입금 내역'), T('증빙이 안 되면 다운페이로 인정되지 않음'));
      if (s.includes('abroad')) add(T('해외 자금 이체 기록'), T('출처 증빙과 90일 내역이 필요할 수 있음'));
      if (s.includes('loan')) {
        if (r.insured && A.status !== 'pr') add(T('빌린 다운페이: CMHC는 영주권이 없으면 허용하지 않음'), T('저축·증여 등 다른 출처가 필요할 수 있음'));
        else add(T('빌린 다운페이 조건'), r.insured ? T('CMHC는 LTV 90% 초과, 1~2유닛, 신용 양호일 때만 허용') : T('렌더에 따라 허용되지 않음'));
      }
      if (!r.rental && !r.insured && r.ext30 && r.V < 1.5e6 && !G.FitRates.after2027() && r.O.some(o => o.bucket === 'Uninsurable_Owner'))
        add(T('2027년 2월 1일 이후 펀딩 여부'), T('그 뒤 펀딩이면 첫 구매·신축은 30년 상환과 $1.5M 미만 집도 Insurable 금리가 되어 금리가 낮아질 수 있음'));
      add(T('집의 위치, 상태, 감정가'), T('감정가가 낮으면 다운페이가 더 필요'));
    } else add(T('현재 모기지 계약서'), T('만기일, 위약금, 중도상환 한도에 따라 시기가 달라짐'));
    if (A.status !== 'pr') add(T('체류 신분과 만료일'), T('구매 가능 여부와 필요한 다운페이가 달라짐'));
    if (+A.props >= 2 || r.rent > 0 || r.prent > 0) add(T('임대 계약서와 부동산별 비용'), T('임대료 인정 비율이 렌더마다 다름'));
    if (+A.n > 2) add(T('신청인별 소득과 신용'), T('3명 이상은 개별 확인 필요'));
    if (A.it1 === 'abroad' || (r.inc2 > 0 && A.it2 === 'abroad')) add(T('해외 소득 증빙'), T('인정하는 렌더가 제한적'));
    add(T('생명·장애 보험'), T('보장이 부족하면 모기지 보험 검토'));
    return h.map((x, i) => ['H' + (i + 1), ...x]);
  }

  function chart(r) {
    const a = r.best, b = r.best.v ? r.O.find(o => !o.v) : r.O.find(o => o.v), ser = [[a, '#324CA8'], [b, '#C2680C']];
    const vals = ser.flatMap(([o]) => [o.p, o.p + o.up]), span = Math.max(...vals) - Math.min(...vals), st = [50, 100, 200, 250, 500, 1000, 2000].find(s => span / s <= 5) || 5000;
    const lo = Math.max(0, Math.floor(Math.min(...vals) / st - .4) * st), hi = Math.ceil(Math.max(...vals) / st + .4) * st, X = t => 56 + t / 7 * 620, Y = d => 200 - (d - lo) / (hi - lo) * 175;
    let g = ''; for (let d = lo; d <= hi; d += st) g += `<line x1="56" x2="676" y1="${Y(d)}" y2="${Y(d)}" stroke="#e5e7eb"/><text x="50" y="${Y(d) + 4}" font-size="11" text-anchor="end" fill="#4b5563">${d.toLocaleString()}</text>`;
    for (let t = 0; t <= 7; t++) g += `<text x="${X(t)}" y="222" font-size="11" text-anchor="middle" fill="#4b5563">${T`${t}년`}</text>`;
    const ln = ([o, c]) => `<path d="M${X(0)},${Y(o.p)}H${X(o.at / 12)}V${Y(o.p + o.up)}H${X(7)}" fill="none" stroke="${c}" stroke-width="2"><title>${o.n}: ${$(o.p)} → ${$(o.p + o.up)}</title></path>`;
    return `<h3>${T`금리가 첫해에 1%p 오르고 그대로 유지된다면`}</h3><p class="cap lg">${ser.map(([o, c]) => `<span><i style="background:${c}"></i>${T`${o.id}. ${o.n}: ${$(o.p)} → ${$(o.p + o.up)} (${o.at / 12}년 뒤)`}</span>`).join('')}</p><div class="w"><svg viewBox="0 0 690 232" role="img" aria-label="${T('금리가 1%p 오를 때 월 납입금 변화')}" style="width:100%;min-width:520px">${g}${ln(ser[1])}${ln(ser[0])}</svg></div><p class="cap">${T`월 납입금($). 세로축은 ${$(lo)}부터 시작합니다. 변동은 1년 뒤 한 번에, 고정은 만기 때 반영한 단순 계산입니다.`}</p>`;
  }

  function render(r, meta) {
    const A = r.A, b = r.best, [h1, h2] = headline(r), rk = risks(r), ref = ['alt', 'review', 'fix'].includes(r.route), age = G.FitRates.ageDays(meta.date);
    const mx = Math.max(.6, ...[b.gds || 0, b.tds].filter(isFinite).map(x => Math.min(x, 1.2) * 1.08)), sx = Math.max(.6, ...r.S.map(s => s.ratio).filter(isFinite).map(x => Math.min(x, 1.2) * 1.08));
    const bar = (n, note, v, max, lim) => `<div class="row"><div>${n}<small>${note}</small></div><div class="tr"><div class="fi" style="width:${Math.min(100, (isFinite(v) ? v : 9) / max * 100)}%"></div><span class="lim" style="left:${lim / max * 100}%"></span></div><b>${P(v)}</b></div>`;
    let no = 0; const sec = (t, h) => `<section><h2><i>${++no}</i>${t}</h2>${h}</section>`;
    const goal = { purchase: T('주택 구매'), renewal: T('모기지 갱신'), refinance: T('재융자') }[r.goal], use = OPT('use', A.use);
    const inRows = [[r.buying ? T('구매 가격') : T('집 시세'), $(r.V), T('고객')], r.buying ? [T('다운페이'), `${$(+A.down)} (${P(+A.down / r.V)})`, T('고객')] : [T('모기지 잔액'), $(+A.bal), T('고객')]];
    if (r.goal === 'refinance') inRows.push([T('추가 금액'), $(+A.more), T('고객')]);
    if (r.inc1) inRows.push([T`본인 소득 (${OPT('it1', A.it1)})`, $(r.inc1), T('고객')]); if (r.inc2) inRows.push([T`공동 소득 (${OPT('it2', A.it2)})`, $(r.inc2), T('고객')]);
    if (r.rent) inRows.push([T('이 집 임대료'), $(r.rent) + T('/월'), T('고객')]); if (r.prent) inRows.push([T('다른 부동산 임대료'), $(r.prent) + T('/월'), T('고객')]);
    inRows.push([T('부채와 다른 주거비'), $(r.debtsAll) + T('/월'), T('계산')]); inRows.push([T('재산세'), $(r.tax) + T('/년'), A.tax ? T('고객') : T('추정')]);
    if (r.strata) inRows.push([T('관리비'), $(r.strata) + T('/월'), A.strata ? T('고객') : T('추정')]); inRows.push([T('난방비'), $(r.heat) + T('/월'), T('추정')]); if (r.hasLiq) inRows.push([T('진행 후 남는 현금'), $(r.liq), T('고객')]);
    const top = sec(T('검토 결론'), `<p class="lead"><b>${h1}</b> ${h2}</p>${ref ? T('<p class="cap">아래 숫자는 A 렌더 기준 금리로 계산한 참고값입니다. Alt 금리는 이보다 높으며 상담에서 확인합니다.</p>') : ''}
<div class="st"><div><small>${T`대출 금액`}</small><b>${$(b.L)}</b><em>LTV ${P(r.ltv)}${r.insured ? T(', 보험료 포함') : ''}</em></div><div><small>${T`월 납입금${ref ? T(' (참고)') : ''}`}</small><b>${$(b.p)}</b><em>${T`기준 금리 ${R2(b.r)}`}</em></div><div><small>${T`TDS (스트레스 금리)`}</small><b>${P(b.tds)}</b><em>${T`한도 ${P(r.lim.t)}`}</em></div><div><small>${T`여유자금`}</small><b>${r.hasLiq ? r.runway.toFixed(1) + T('개월') : OPT('cush', A.cush)}</b><em>${r.hasLiq ? T('주거·부채 비용 기준') : T('생활비 포함, 고객 답')}</em></div></div>
<div class="w"><table><tr><th>${T`검토 항목`}</th><th>${T`판정`}</th><th>${T`근거`}</th></tr>${checks(r).map(c => `<tr><td>${c[0]}</td><td>${c[1]}</td><td>${c[2]}</td></tr>`).join('')}</table></div>`);
    const recBody = r.route === 'fix' ? `<p class="lead">${T`<b>먼저 해결할 것</b>`}</p><ol>${r.stops.map(s => `<li>${s.t}. <b>${s.fix}</b></li>`).join('')}</ol>`
      : r.route === 'alt' ? `<p class="lead">${T`<b>제안: Alt 렌더 1~2년 텀, 그다음 A 렌더로 이동</b>`}</p><ol><li>${T`짧은 텀으로 시작해 조건이 좋아지면 바로 옮길 수 있게 합니다.`}</li><li>${r.badC ? T('연체 없이 12개월 이상 기록을 쌓고 카드 사용률을 낮춥니다.') : T`부채비율을 GDS ${P(r.lim.g)}, TDS ${P(r.lim.t)} 아래로 낮춥니다. 지금 소득이면 대출 약 ${$(Math.floor(r.maxL / 1000) * 1000)}까지가 A 기준입니다.`}</li><li>${T`금리와 렌더 수수료를 합친 전체 비용은 상담에서 비교합니다.`}</li></ol>`
      : r.route === 'review' ? `<p class="lead">${T`<b>승인 가능성을 높이는 방법</b>`}</p><ol>${r.card > 0 ? `<li>${T`카드·LOC ${$(r.card)}를 갚으면 월 부채가 ${$(r.card * .03)} 줄어듭니다.`}</li>` : ''}<li>${r.buying ? T('다운페이를 늘리거나 가격을 낮춥니다.') : T('필요한 금액을 줄입니다.')}${r.maxL > 0 && r.maxL < r.L ? T` 대출 약 ${$(Math.floor(r.maxL / 1000) * 1000)}이 기준입니다.` : ''}</li><li>${T`공동 신청인이나 보증인을 추가하는 방법은 상담에서 확인합니다.`}</li></ol>`
      : `<p class="lead"><b>${b.ok ? T('1순위 후보') : T('가장 가까운 안')}: ${b.n}</b></p><ol>${reasons(r).map(x => `<li>${x}</li>`).join('')}</ol>`;
    const rec = sec(T('권고안 (초안)'), `<div class="rec">${recBody}${(r.route === 'fix' || r.route === 'review' || r.route === 'alt' ? extra(r).filter(x => r.route === 'fix' ? x[2] === 'stay' : x[2]) : extra(r)).map(x => `<p><b>${x[0]}:</b> ${x[1]}</p>`).join('')}</div>`);
    const body = [];
    body.push(sec(T('설계 조건'), `<p>${T`모든 계산은 아래 값에서 나옵니다. 값이 바뀌면 결론도 바뀔 수 있습니다.`}</p><div class="two"><div class="w"><table><tr><th>${T`입력값`}</th><th class="n">${T`값`}</th><th>${T`출처`}</th></tr>${inRows.map(x => `<tr><td>${x[0]}</td><td class="n">${x[1]}</td><td class="src">${x[2]}</td></tr>`).join('')}</table></div><div class="w"><table><tr><th>${T`적용 기준`}</th><th class="n">${T`값`}</th><th>${T`출처`}</th></tr><tr><td>${T`적격 금리`}</td><td class="n">${T`max(계약+2%, 5.25%)`}</td><td class="src">OSFI</td></tr><tr><td>${T`GDS / TDS 한도`}</td><td class="n">${P(r.lim.g)} / ${P(r.lim.t)}</td><td class="src">${b.ext ? T('일부 A 렌더*') : 'CMHC*'}</td></tr><tr><td>${T`관리비 / 임대료 반영`}</td><td class="n">50% / 50%</td><td class="src">CMHC</td></tr><tr><td>${T`카드 최소 상환`}</td><td class="n">${T`잔액의 3%`}</td><td class="src">CMHC</td></tr><tr><td>${T`기준 금리`}</td><td class="n">${G.FitRates.asOf}</td><td class="src">${T`금리진단 툴`}</td></tr></table><p class="cap">${b.ext ? T('*표준 한도는 39% / 44%입니다. 이를 넘어 일부 A 렌더의 넓은 한도를 썼습니다.') : T('*보험이 없는 대출도 A 렌더의 표준 한도로 같은 값을 썼습니다.')}</p>
<h3>${T`설문으로 본 고객 프로필`}</h3><table>${[[T('소득 안정성'), r.lv.income, T`${OPT('reg', A.reg)}. 줄 가능성: ${OPT('lose', A.lose)}`], [T('소비·관리'), r.lv.spend, OPT('spend', A.spend)], [T('비상 여유'), r.lv.cush, OPT('cush', A.cush)], [T('위험 성향'), r.lv.risk, OPT('r4', A.r4)]].map(x => `<tr><td>${x[0]}</td><td><b>${LV[x[1]]}</b>: ${x[2]}</td></tr>`).join('')}</table></div></div><p style="margin-top:12px">${r.lv.cap < r.lv.risk ? T('위험 성향보다 감당 능력이 낮습니다. 그래서 <b>감당 능력에 맞춰</b> 상품을 골랐습니다.') : r.lv.cap > r.lv.risk ? T('감당 능력은 있지만 변동을 편하게 느끼지 않습니다. 그래서 <b>성향에 맞춰</b> 상품을 골랐습니다.') : T('감당 능력과 위험 성향이 비슷한 수준입니다.')}</p>`));
    body.push(sec(T('승인 기준 검토'), `<p>${T`계약금리 대신 <b>${R2(b.q)}</b>로 갚는다고 가정한 결과입니다.${r.goal === 'renewal' ? T(' 지금 렌더에서 그대로 갱신하면 보통 다시 심사하지 않으므로, 다른 렌더로 옮길 때의 참고값입니다.') : ''}`}</p><div class="bars">${b.gds === null ? '' : bar('GDS', T('주거비 ÷ 총소득'), b.gds, mx, r.lim.g)}${bar('TDS', T('주거비 + 부채 ÷ 총소득'), b.tds, mx, r.lim.t)}</div><p class="cap">${T`점선은 한도입니다.`}</p><p>${r.incQ > r.minInc ? T`<b>소득 여유는 연 ${$(r.incQ - r.minInc)}입니다.</b> 인정 소득이 ${$(r.minInc)} 아래로 내려가면 한도를 넘습니다.` : T`<b>인정 소득이 연 ${$(r.minInc - r.incQ)} 부족합니다.</b> 한도를 맞추려면 ${$(r.minInc)}이 필요합니다.`}</p>`));
    body.push(sec(T('스트레스 시나리오'), `<p>${T`계약금리로 실제 나가는 주거비와 부채가 세전 소득의 몇 %인지 봅니다. 관리비와 임대료를 전액 넣어 승인용 TDS와 다릅니다.`}</p><div class="bars">${r.S.map(s => bar(s.id + ' ' + s.n, s.note, s.ratio, sx, .44)).join('')}</div><p class="cap">${T`점선 44%는 비교용 참고선입니다.`}</p><div class="w"><table><tr><th>${T`시나리오`}</th><th class="n">${T`월 지출`}</th><th class="n">${T`월 소득 (세전)`}</th><th class="n">${T`44% 초과분 (월)`}</th></tr>${r.S.map(s => `<tr><td>${s.id} ${s.n}</td><td class="n">${$(s.cost)}</td><td class="n">${$(s.inc / 12)}</td><td class="n">${s.gap > 0 ? $(s.gap) : T('없음')}</td></tr>`).join('')}</table></div>${r.needFund > 0 ? `<p style="margin-top:12px">${T`<b>'${r.worst.n}' 상황을 1년 버티려면 약 ${up100(r.needFund)}가 필요합니다.</b> ${r.hasLiq ? (r.liq >= r.needFund ? T`남는 현금 ${$(r.liq)} 안에 들어옵니다.` : T`남는 현금 ${$(r.liq)}로는 부족합니다.`) : ''}`}</p>` : ''}${chart(r)}`));
    const cell = (l, i) => `<div class="z${[1, 1, 2, 3, 3][l + i]}">${rk.filter(k => k.l === l && k.i === i).map(k => `<b>${k.id}</b>`).join('')}</div>`, W = [T('낮음'), T('중간'), T('높음')], I = [T('작음'), T('중간'), T('큼')];
    body.push(sec(T('리스크 등록부'), `<div class="w"><table><tr><th>${T`번호`}</th><th>${T`리스크`}</th><th>${T`가능성`}</th><th>${T`영향`}</th><th>${T`대응`}</th></tr>${rk.map(k => `<tr><td>${k.id}</td><td>${k.n}</td><td>${W[k.l]}</td><td>${I[k.i]}</td><td>${k.f}</td></tr>`).join('')}</table></div><h3>${T`가능성과 영향`}</h3><div class="mx"><div class="h"></div>${W.map(x => `<div class="h">${T`가능성 ${x}`}</div>`).join('')}${[2, 1, 0].map(i => `<div class="h">${T`영향 ${I[i]}`}</div>${[0, 1, 2].map(l => cell(l, i)).join('')}`).join('')}</div><p class="cap">${T`설문 답과 계산 결과로 정한 정성 평가입니다.`}</p>`));
    const crit = [['pay', T('월 납입금')], ['stable', T('납입금 안정성')], ['cost', T('5년 이자')], ['fast', T('원금 상환')], ['flex', T('유연성')]], hi = [...r.O].sort((x, y) => y.total - x.total)[0];
    body.push(sec(T('대안 비교'), `<p>${T`필수 조건을 먼저 보고, 그다음 고객의 우선순위로 점수를 매겼습니다.`}</p><div class="w"><table><tr><th>${T`대안`}</th><th>${T`금리 구분`}</th><th class="n">${T`기준 금리`}</th><th class="n">${T`월 납입금`}</th><th class="n">TDS</th><th class="n">${T`5년 이자`}</th><th class="n">${T`보유 중 오를 금액*`}</th><th>${T`필수 조건`}</th></tr>${r.O.map(o => `<tr class="${o === b ? 'pick' : ''}"><td>${o.id}. ${o.n}</td><td>${BK[o.bucket]}${o.ext ? T('<br>넓은 기준') + (o.add ? `, +${(o.add * 100).toFixed(1)}${G.FitLang === 'en' ? '%' : '%p'}` : '') : ''}</td><td class="n">${R2(o.r)}</td><td class="n">${$(o.p)}</td><td class="n">${P(o.tds)}</td><td class="n">${$(o.interest)}</td><td class="n">${o.shock > 0 ? '+' + $(o.shock) : T('없음')}</td><td>${o.ok ? tag('ok', T('통과')) : tag('no', o.why.join(', '))}</td></tr>`).join('')}</table></div><p class="cap">${T`*${r.H}년 안에 금리가 1%p 올랐을 때입니다. 5년 이자는 금리가 그대로라고 보고 계산했습니다.`}</p><h3>${T`가중 평가 (5점 만점)`}</h3><div class="w"><table><tr><th>${T`평가 항목`}</th><th class="n">${T`비중`}</th>${r.O.map(o => `<th class="n">${o.id}</th>`).join('')}</tr>${crit.map(([k, l]) => `<tr><td>${l}</td><td class="n">${r.w[k]}%</td>${r.O.map(o => `<td class="n">${o.s[k].toFixed(1)}</td>`).join('')}</tr>`).join('')}<tr class="pick"><td>${T`합계`}</td><td class="n">100%</td>${r.O.map(o => `<td class="n">${o.total.toFixed(2)}</td>`).join('')}</tr></table></div>${hi !== b && !hi.ok ? `<p style="margin-top:10px">${T`<b>총점은 ${hi.id}안이 가장 높지만 제외했습니다.</b> 필수 조건에서 '${hi.why.join(', ')}'에 걸렸습니다.`}</p>` : hi !== b && hi.ok && hi.add > b.add ? `<p style="margin-top:10px">${T`<b>총점은 ${hi.id}안이 가장 높지만 뒤로 뒀습니다.</b> 가산 금리가 붙는 안이라, 가산 없는 안을 먼저 골랐습니다.`}</p>` : ''}`));
    body.push(sec(T('상담에서 확정할 항목'), `<p>${T`아래 항목을 확인하면 이 초안을 <b>Rev. 0 (확정본)</b>으로 완성합니다.`}</p><div class="w"><table class="hold"><tr><th>${T`번호`}</th><th>${T`확인할 것`}</th><th>${T`결론이 바뀌는 조건`}</th><th>${T`확인`}</th></tr>${holds(r).map(h => `<tr><td>${h[0]}</td><td>${h[1]}</td><td>${h[2]}</td><td><span class="box"></span></td></tr>`).join('')}</table></div>${A.memo ? `<h3>${T`고객이 이야기하고 싶은 점`}</h3><p>${esc(A.memo)}</p>` : ''}`));
    body.push(sec(T('계산 방법과 한계'), `<ul><li>${T`소득과 설문은 고객이 입력한 값이며 서류로 확인하지 않았습니다.`}</li><li>${T`구매 비용과 세금은 넣지 않았습니다. <a href="${G.FitBase}/calculators/budget/">예산 계산기</a>에서 확인할 수 있습니다.`}</li><li>${T`금리 시나리오는 1%p 상승을 가정한 것이며 예측이 아닙니다.`}</li><li>${T`이 문서는 모기지 상담 자료이며, 대출 승인이나 공학 용역 결과물이 아닙니다.`}</li></ul><p class="cap">${T`기준 출처 (2026-12-16 확인): <a href="https://www.osfi-bsif.gc.ca/en/supervision/financial-institutions/banks/minimum-qualifying-rate-uninsured-mortgages">OSFI 적격 금리</a>, <a href="https://www.cmhc-schl.gc.ca/professionals/project-funding-and-mortgage-financing/mortgage-loan-insurance/calculating-gds-tds">CMHC GDS/TDS</a>, <a href="https://www.cmhc-schl.gc.ca/professionals/project-funding-and-mortgage-financing/mortgage-loan-insurance/mortgage-loan-insurance-homeownership-programs/purchase">CMHC 보험</a>, <a href="https://www.canada.ca/en/financial-consumer-agency/services/mortgages/borrow-home-equity.html">FCAC 집 담보 대출</a>`}</p>`));
    return `<div class="tb"><div class="ti"><div class="t1">${T`모기지 적합성<br>검토 보고서`}</div>${G.FitLang === "en" ? "" : "<span>Mortgage Suitability Review</span>"}</div><div><small>${T`문서 번호`}</small>${meta.no}</div><div><small>${T`개정`}</small>${T`Rev. A (상담 전 초안)`}</div><div><small>${T`검토 대상`}</small>${goal}, ${use}</div><div><small>${T`발행일`}</small>${meta.date}</div><div><small>${T`상태`}</small>${T`자동 계산, 브로커 검토 전`}</div><div><small>${T`담당 (검토 예정)`}</small>Justin Bae, M.Sc., P.Eng.<br>Mortgage Broker (BCFSA MB610304)</div></div>${age > 30 ? `<p class="ex">${T`<b>금리 기준일이 ${age}일 지났습니다.</b> 상담에서 현재 금리로 다시 계산합니다.`}</p>` : ''}${top}${rec}<div id="full-report">${body.join('')}</div><footer>${T`모기지아재 · Huntington Cross Mortgage · ${meta.no} Rev. A`}</footer>`;
  }

  function summary(r, meta) {
    const b = r.best, [h1, h2] = headline(r);
    return [T`[모기지 적합성 리포트 ${meta.no} Rev. A]`, T`${{ purchase: T('구매'), renewal: T('갱신'), refinance: T('재융자') }[r.goal]} / ${OPT('use', r.A.use)} / 대출 ${$(b.L)} / LTV ${P(r.ltv)}`, T`결론: ${h1} ${h2}`, T`월 납입금 ${$(b.p)} (기준 금리 ${R2(b.r)}, ${G.FitRates.asOf} 기준), TDS ${P(b.tds)}${b.ext ? (b.add > 0 ? T` (넓은 기준 45/50, 금리 +${(b.add * 100).toFixed(1)}%p 반영)` : T(' (넓은 기준 45/50, 가산 금리 없이 계산)')) : ''}`, T`프로필: 소득 안정성 ${LV[r.lv.income]}, 소비·관리 ${LV[r.lv.spend]}, 비상 여유 ${LV[r.lv.cush]}, 위험 성향 ${LV[r.lv.risk]}`, T`주요 리스크: ${risks(r).slice(0, 3).map(k => k.n).join(' / ')}`, r.A.memo ? T`메모: ${r.A.memo}` : ''].filter(Boolean).join('\n');
  }
  G.FitReport = { render, summary };
})(typeof window === 'undefined' ? globalThis : window);
