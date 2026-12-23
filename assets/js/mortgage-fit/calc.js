// 문구 번역(T)과 이자 계산. 영어 페이지는 en.js 를 먼저 불러온다
(function (G) {
  const EN = G.FIT_EN;
  G.FitLang = EN ? 'en' : 'kr'; G.FitBase = '/' + G.FitLang;
  // T('문구') 또는 T`문구 ${값}`: 한국어가 원문이자 번역 열쇠
  G.T = (s, ...a) => {
    const key = Array.isArray(s) ? s.reduce((t, x, i) => t + '{' + (i - 1) + '}' + x) : s;
    return ((EN && EN[key]) || key).replace(/\{(\d)\}/g, (_, i) => a[i]);
  };
  const rate = (r, v) => v ? r / 12 : Math.pow(1 + r / 2, 1 / 6) - 1;   // 고정: 반기 복리, 변동: 월 복리
  const pay = (P, r, y, v) => { const i = rate(r, v); return P * i / (1 - Math.pow(1 + i, -y * 12)); };
  const bal = (P, r, y, m, v) => { const i = rate(r, v), g = Math.pow(1 + i, m); return P * g - pay(P, r, y, v) * (g - 1) / i; };
  G.FitEngine = { pay, bal };
})(window);
