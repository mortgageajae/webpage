// 모기지 적합성 리포트: 입력 화면과 리포트 표시. 답은 브라우저 안에서만 쓰고, 상담 신청에 첨부할 때만 이 탭에 잠시 저장한다
(function () {
  let A = {}, cur = 0, seen = 0, result = null, meta = null;
  const S = window.STEPS, $ = i => document.getElementById(i), root = $('fit');
  const vis = q => !q.show || q.show(A), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const empty = q => A[q.id] === undefined || A[q.id] === '' || (Array.isArray(A[q.id]) && !A[q.id].length);
  const overDown = () => A.goal === 'purchase' && +A.down > 0 && +A.down >= +A.price;
  const bad = q => vis(q) && ((q.req && empty(q)) || (!empty(q) && (q.k === 'money' || q.k === 'num') && !(+A[q.id] >= 0)) || (['price', 'value'].includes(q.id) && !(+A[q.id] > 0)) || (q.id === 'down' && overDown()));
  const all = S.flatMap(s => s.q);

  function field(q) {
    const id = 'fit-' + q.id, star = q.req ? ' <span class="r" aria-hidden="true">*</span>' : '';
    if (q.o) {
      const type = q.k === 'multi' ? 'checkbox' : 'radio', on = [].concat(A[q.id] ?? []);
      return `<fieldset data-q="${q.id}"><legend>${q.l}${star}${q.k === 'multi' ? T(' (여러 개 가능)') : ''}</legend><div class="o">${q.o.map(([v, l]) => `<label><input type="${type}" name="${q.id}" value="${v}" ${on.includes(v) ? 'checked' : ''}>${l}</label>`).join('')}</div></fieldset>`;
    }
    const v = esc(A[q.id] ?? '');
    return `<fieldset data-q="${q.id}"><label class="lab" for="${id}">${q.l}${star}</label>${q.k === 'text' ? `<textarea id="${id}" name="${q.id}" rows="3" maxlength="500" placeholder="${q.ph}">${v}</textarea>` : `<div class="m">${q.k === 'money' ? '$' : ''}<input type="number" min="0" step="any" inputmode="decimal" id="${id}" name="${q.id}" value="${v}" placeholder="${q.ph || ''}"></div>`}</fieldset>`;
  }
  function draw() {
    const s = S[cur];
    $('fit-nav').innerHTML = S.map((x, i) => `<button type="button" data-i="${i}" class="${i === cur ? 'on' : ''}" ${i === cur ? 'aria-current="step"' : ''} ${i > seen ? 'disabled' : ''}>${i + 1}. ${x.t}</button>`).join('');
    $('fit-form').innerHTML = `<h2>${s.t}</h2><p class="d">${s.d}</p>${s.q.filter(vis).map(field).join('')}<p class="msg" role="alert"></p><div class="f">${cur ? `<button type="button" data-i="${cur - 1}">${T('이전')}</button>` : '<span></span>'}<button class="go">${cur === S.length - 1 ? T('리포트 보기') : T('다음')}</button></div>`;
  }
  const top = () => scrollTo(0, Math.max(0, root.getBoundingClientRect().top + scrollY - 84));
  const go = i => { cur = i; seen = Math.max(seen, i); draw(); $('fit-in').hidden = false; $('fit-out').hidden = true; top(); };

  $('fit-form').addEventListener('input', e => {
    const el = e.target, q = S[cur].q.find(q => q.id === el.name); if (!q) return;
    if (q.k === 'multi') { let v = [...root.querySelectorAll(`[name="${q.id}"]:checked`)].map(x => x.value); if (el.value === 'no' && el.checked) v = ['no']; else if (el.checked) v = v.filter(x => x !== 'no'); A[q.id] = v; } else A[q.id] = el.value;
    if (q.o) { draw(); const n = root.querySelector(`[name="${q.id}"][value="${el.value}"]`); if (n) n.focus({ preventScroll: true }); }
  });
  $('fit-form').addEventListener('submit', e => {
    e.preventDefault();
    root.querySelectorAll('.err').forEach(x => x.classList.remove('err'));
    const b = S[cur].q.filter(bad);
    if (b.length) {
      b.forEach(q => root.querySelector(`[data-q="${q.id}"]`).classList.add('err'));
      root.querySelector('.msg').textContent = b.length === 1 && b[0].id === 'down' && overDown() ? T('다운페이는 구매 가격보다 적어야 합니다.') : T('빨간색 질문에 답해 주세요.');
      root.querySelector('.err').scrollIntoView({ block: 'center' }); return;
    }
    if (cur < S.length - 1) return go(cur + 1);
    const i = S.findIndex(s => s.q.some(bad)); if (i >= 0) { go(i); $('fit-form').requestSubmit(); return; }
    show();
  });
  const clean = () => { const c = {}; all.filter(vis).forEach(q => { if (!empty(q)) c[q.id] = A[q.id]; }); return c; };   // 숨은 질문의 옛 답은 쓰지 않는다
  async function show() {
    await FitRates.ready;   // 시트 금리를 아직 받는 중이면 기다린다 (최대 5초)
    const d = new Date(), z = x => String(x).padStart(2, '0'), day = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
    meta = { date: day, no: `MSR-${day.slice(2).replace(/-/g, '')}-${z(d.getHours())}${z(d.getMinutes())}` };
    result = FitCore.assess(clean()); $('fit-report').innerHTML = FitReport.render(result, meta);
    $('fit-report').classList.remove('open'); $('fit-more').textContent = T('전체 보고서 펼치기'); $('fit-more').setAttribute('aria-expanded', 'false'); $('fit-in').hidden = true; $('fit-out').hidden = false; top();
  }

  // 리포트 코드: 상담 때 같은 답으로 리포트를 다시 열기 위한 글자. 메모는 넣지 않는다
  const toCode = a => 'MF1;' + Object.keys(a).filter(k => k !== 'memo').map(k => k + '=' + [].concat(a[k]).join(',')).join(';');
  function fromCode(s) {
    const m = /MF1;([a-z0-9=,.;]+)/i.exec(s.replace(/\s/g, '')), a = {}; if (!m) return null;
    m[1].split(';').forEach(p => {
      const [k, v] = p.split('='), q = all.find(q => q.id === k); if (!q || !v || q.k === 'text') return;
      if (q.k === 'multi') { const x = v.split(',').filter(x => q.o.some(o => o[0] === x)); if (x.length) a[k] = x; }
      else if (q.o ? q.o.some(o => o[0] === v) : +v >= 0) a[k] = v;
    });
    return a;
  }
  $('fit-open').addEventListener('submit', e => {
    e.preventDefault(); const a = fromCode($('fit-code').value), note = $('fit-code-msg');
    if (!a) { note.textContent = T('코드를 읽을 수 없습니다. MF1; 로 시작하는 줄을 그대로 붙여 주세요.'); return; }
    note.textContent = ''; A = a; seen = S.length - 1; const i = S.findIndex(s => s.q.some(bad)); if (i >= 0) { go(i); $('fit-form').requestSubmit(); } else show();
  });

  document.addEventListener('click', e => { const b = e.target.closest('#fit [data-i]'); if (b && !b.disabled) go(+b.dataset.i); });
  $('fit-more').onclick = () => { const o = $('fit-report').classList.toggle('open'); $('fit-more').textContent = o ? T('전체 보고서 접기') : T('전체 보고서 펼치기'); $('fit-more').setAttribute('aria-expanded', o); };
  $('fit-pdf').onclick = () => window.print();
  $('fit-edit').onclick = () => go(0);
  $('fit-book').onclick = () => {
    const a = clean();
    try { sessionStorage.setItem('mortgageFit', JSON.stringify({ text: FitReport.summary(result, meta), code: toCode(a), a: { goal: a.goal, use: a.use, ptype: a.ptype, price: a.price, down: a.down, value: a.value, bal: a.bal, more: a.more, rent: a.rent, it1: a.it1, inc1: a.inc1 } })); } catch (_) { /* 저장이 막힌 브라우저: 첨부 없이 이동 */ }
    location.href = FitBase + '/consultation/';
  };
  draw();
})();
