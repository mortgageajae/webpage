// 기준 금리 [3년 고정, 5년 고정, 5년 변동]. 페이지를 열 때 금리진단 시트에서 새로 받는다.
// 아래 값은 받지 못했을 때 쓰는 예비값이다. 시트 금리가 크게 바뀌면 이것도 맞춰 둔다
(function (G) {
  const table = {
    HighRatio_LowLTV_Owner: [4.54, 4.64, 4.00],
    Insurable_Owner: [4.54, 4.64, 4.00],
    Uninsurable_Owner: [4.54, 4.74, 4.10],
    Uninsurable_Rental: [4.64, 4.84, 4.20],
  };
  // 상환 25년 초과, 집값 $1M 이상은 Uninsurable.
  // 2027-02-01 펀딩부터 첫 구매·신축은 집값 $1.5M 미만이면 30년 상환도 Insurable (재무부 2026-12-21 발표, 2026-12-22 확인)
  const RULE2027 = '2027-02-01', after2027 = () => new Date() >= new Date(RULE2027 + 'T00:00:00-08:00');
  const bucket = c => (c.fthbNew && after2027() ? c.price >= 1.5e6 : c.am > 25 || c.price >= 1e6) ? 'Uninsurable_Owner' : c.ltv <= .65 ? 'HighRatio_LowLTV_Owner' : 'Insurable_Owner';
  // ext: GDS 45 / TDS 50까지 보는 A 렌더에서 TDS 44%를 넘을 때의 가산 금리
  G.FitRates = { asOf: '2026-12-08', ext: .002, table, bucket, RULE2027, after2027, from: 'saved', ageDays: d => Math.floor((new Date(d) - new Date(G.FitRates.asOf)) / 864e5) };

  // 시트 금리 받기. 금리 숫자와 기준일만 오며 고객 정보는 보내지 않는다. 5초 안에 못 받거나 값이 이상하면 예비값을 쓴다
  const URL = 'https://script.google.com/macros/s/AKfycbwMIsYYOPnqUtDs_pJx4vZ1JG_yHEvj1uoLE4AgCU6DY88v-kgyPQ-bGqJr8qWi70NBiQ/exec?fit=rates';
  const ok = j => j && /^\d{4}-\d\d-\d\d$/.test(j.asOf) && j.table && Object.keys(table).every(k => Array.isArray(j.table[k]) && j.table[k].length === 3 && j.table[k].every(x => typeof x === 'number' && x > 1 && x < 15));
  let late = false;   // 5초가 지나 예비값으로 정한 뒤에 온 답은 쓰지 않는다 (같은 리포트 안에서 금리가 섞이지 않게)
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const load = fetch(URL, { signal: ctl && ctl.signal, credentials: 'omit' }).then(r => r.json()).then(j => {
    if (late || !ok(j)) return;
    Object.keys(table).forEach(k => { table[k] = j.table[k].slice(); });
    G.FitRates.asOf = j.asOf; G.FitRates.from = 'sheet';
  }).catch(() => { /* 예비값 사용 */ });
  G.FitRates.ready = Promise.race([load, new Promise(done => setTimeout(() => { late = true; if (ctl) ctl.abort(); done(); }, 5000))]);
})(window);
