// 상담 신청 화면: 적합성 리포트에서 넘어온 요약을 보여주고, 고객이 원하면 신청 내용에 붙인다
(function () {
  const KEY = 'mortgageFit', en = document.documentElement.lang === 'en';
  let d = null;
  try { d = JSON.parse(sessionStorage.getItem(KEY)); } catch (_) { /* 저장 공간을 못 쓰는 브라우저 */ }
  const ok = d && typeof d.text === 'string' && typeof d.code === 'string' && d.a;
  const full = ok ? `${d.text}\n${en ? 'Report code' : '리포트 코드'}: ${d.code}` : '';
  let box = null;
  window.FitAttach = {
    text: () => box && box.querySelector('input').checked ? '\n\n' + full : '',
    done: () => { try { sessionStorage.removeItem(KEY); } catch (_) { /* 위와 같음 */ } if (box) box.remove(); box = null; },
  };
  if (!ok) return;

  function start() {
    const form = document.getElementById('form-initial'), $ = n => form.querySelector(`[name="${n}"]`), a = d.a;
    box = document.createElement('div');
    box.style.cssText = 'border:2px solid #324CA8;background:#EEF0F8;border-radius:12px;padding:14px 16px;margin-bottom:24px;font-size:15px;line-height:1.6';
    box.innerHTML = `<label style="display:flex;gap:10px;align-items:flex-start;font-weight:700;cursor:pointer"><input type="checkbox" checked style="width:18px;height:18px;margin-top:3px;flex:none"><span>${en ? 'Attach my mortgage suitability report' : '모기지 적합성 리포트를 함께 보내기'}</span></label>
      <p style="margin:4px 0 6px 28px">${en ? 'The summary and your answers below go to Justin Bae with this request. Uncheck to leave them out.' : '아래 요약과 답이 이 신청과 함께 Justin Bae에게 전달됩니다. 원하지 않으면 체크를 빼 주세요.'}</p>
      <details style="margin-left:28px"><summary style="cursor:pointer;color:#324CA8">${en ? 'See what will be sent' : '보낼 내용 보기'}</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere;font-family:inherit;font-size:13px;line-height:1.6;margin:8px 0 0"></pre></details>`;
    box.querySelector('pre').textContent = full;
    form.prepend(box);

    // 이미 답한 내용은 채워 준다. 고객이 고칠 수 있다
    const fill = (n, v) => { const el = $(n); if (el && !el.value && +v > 0) el.value = +v; };
    const sel = document.getElementById('purpose-select');
    sel.value = a.goal === 'purchase' && a.use === 'rental' ? 'investment' : a.goal; sel.dispatchEvent(new Event('change'));
    fill('budget_purchase_price', a.price); fill('budget_downpayment', a.down); fill('budget_expected_rent', a.rent);
    fill('budget_current_value', a.value); fill('budget_loan_amount', a.goal === 'refinance' ? +a.bal + +a.more : a.bal);
    const want = { condo: /콘도|Condo/, town: /타운|Townhouse/ }[a.ptype], pt = $('property_type');
    if (want && pt) { const o = [...pt.options].find(o => want.test(o.text)); if (o) pt.value = o.value; }
    const inc = form.querySelector(a.it1 === 'bfs' ? '.app-self' : '.app-employed');
    if (inc && !inc.value && ['sal', 'var', 'bfs'].includes(a.it1) && +a.inc1 > 0) inc.value = +a.inc1;
  }
  // 신청인 칸은 화면이 준비된 뒤 만들어지므로 그다음에 채운다
  document.addEventListener('DOMContentLoaded', start);
})();
