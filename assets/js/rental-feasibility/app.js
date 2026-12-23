/* 렌탈 투자 타당성 계산기 화면. 계산은 calc.js(RF), 규정은 rules.js(RF_RULES) */
(function () {
  'use strict';
  var RF = window.RF, R = window.RF_RULES;
  var $ = function (s, el) { return (el || document).querySelector(s); };

  // ---------- 표시 형식 ----------
  function money(x, d) {
    if (x === null || x === undefined || !isFinite(x)) return '—';
    var s = Math.abs(x).toLocaleString('en-CA', { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 });
    return (x < 0 ? '-$' : '$') + s;
  }
  function pct(x, d) { return x === null || x === undefined || !isFinite(x) ? '—' : (x * 100).toFixed(d === undefined ? 2 : d) + '%'; }
  function times(x) { return isFinite(x) && x > 0 ? x.toFixed(2) + 'x' : '—'; }
  function sign(x) { return x < 0 ? 'neg' : 'pos'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var TAXD = R.tax.defaults;
  // ---------- 입력 정의 ----------
  // [id, 라벨, 기본값, 옵션] 옵션: step, hint, sel:[[값,표시]], chk:true
  var CASES = {
    res: {
      title: '레지덴셜 렌탈 (콘도·1~4유닛)',
      groups: [
        ['매입', [
          ['price', '매입가 ($)', 663600, { step: 5000, hint: 'GVR 아파트 벤치마크 $663,600 (2026-11)' }],
          ['units', '유닛 수', 1, { sel: [[1, '1 (콘도·단독)'], [2, '2유닛'], [3, '3유닛'], [4, '4유닛']] }],
          ['dpPct', '다운페이 (%)', 20, { step: 1, hint: '투자용은 최소 20%' }],
          ['legal', '변호사·공증 ($)', 1800, { step: 100 }],
          ['appraisal', '감정평가 ($)', 450, { step: 50 }],
          ['inspect', '인스펙션 ($)', 600, { step: 50 }],
          ['otherClose', '기타 (타이틀보험·조정 등, $)', 500, { step: 100 }]
        ]],
        ['금융', [
          ['rate', '모기지 금리 (%)', 4.84, { step: 0.01, hint: '무보험 5년 고정: nesto 4.75% (2026-12-22), RBC 4.84% (2026-12-09). 렌탈은 렌더에 따라 더 높을 수 있음' }],
          ['rateType', '금리 유형', 'fixed', { sel: [['fixed', '고정 (반기 복리)'], ['variable', '변동 (월 복리)']] }],
          ['amort', '상각기간 (년)', 25, { sel: [[25, '25년'], [30, '30년']] }]
        ]],
        ['임대 수입', [
          ['rent', '월 임대료 합계 ($)', 2960, { step: 50, hint: 'CMHC 밴쿠버 콘도 아파트 2BR 평균 $2,960 (2026-10 조사)' }],
          ['vac', '공실률 (%)', 3, { step: 0.5, hint: 'CMHC 밴쿠버 콘도 아파트 공실률 2.9% (2026-10 조사)' }]
        ]],
        ['운영 비용', [
          ['strata', 'Strata fee (월, $)', 470, { step: 10, hint: '중간값 $0.59/sq.ft/월 × 800 sq.ft (MLS 매물 8,319건, 2026-11)' }],
          ['tax', '재산세 (연, $)', 2200, { step: 50, hint: '밴쿠버 2026 주거용 세율 약 3.31/1,000 × 매입가 (메트로밴쿠버 부과분 제외)' }],
          ['ins', '보험료 (연, $)', 600, { step: 50, hint: '예시값 (견적으로 바꾸세요)' }],
          ['util', '집주인 부담 공과금 (월, $)', 0, { step: 10 }],
          ['maintPct', '수선유지비 (임대료의 %)', 5, { step: 0.5 }],
          ['mgmtPct', '관리회사 수수료 (%)', 0, { step: 0.5, hint: '직접 관리면 0, 보통 7~10%' }]
        ]],
        ['성장 가정', [
          ['rentG', '임대료 상승 (연 %)', 2.3, { step: 0.1, hint: '기존 세입자 상한 2026 2.3%, 2027 2.2%' }],
          ['expG', '비용 상승 (연 %)', 3, { step: 0.1, hint: '가정값' }],
          ['apprG', '집값 상승 (연 %)', 3, { step: 0.1, hint: '가정값. 최근 1년 GVR 벤치마크는 하락 (타운하우스 −6.8%)' }],
          ['hold', '보유기간', 5, { sel: [[5, '5년'], [10, '10년']] }],
          ['sellPct', '매도 비용 (%)', 3.5, { step: 0.1, hint: '중개수수료·법무비 등' }]
        ]],
        ['렌더 임대소득 인정 (참고)', [
          ['addback', 'Add-back 인정 비율 (%)', 50, { step: 5 }],
          ['offset', 'Offset 인정 비율 (%)', 80, { step: 5 }]
        ]],
        ['세금 (추정 · 세무 자문 아님)', [
          ['owner', '보유 형태', 'personal', { sel: [['personal', '개인 명의'], ['corp', '법인 명의']] }],
          ['income', '본인 연 과세소득 (임대 제외, $)', TAXD.income, { step: 5000, show: 'personal', out: true, hint: '근로·사업소득 등 (T1 과세소득). 임대소득을 더해 2026 BC+연방 누진세율로 계산' }],
          ['joint', '부부 공동명의', false, { chk: true, show: 'personal', hint: '임대소득·매도 차익을 지분대로 나눠 각자 소득에 더해 계산' }],
          ['share', '본인 지분 (%)', 50, { step: 5, show: 'personal', showChk: 'joint', hint: '등기 지분 (실제로는 각자 낸 돈 비율대로 신고해야 함)' }],
          ['income2', '공동명의자 연 과세소득 (임대 제외, $)', 80000, { step: 5000, show: 'personal', showChk: 'joint', out: true }],
          ['corpRate', '법인 투자소득세율 (%)', TAXD.corpRate, { step: 0.01, show: 'corp', hint: 'BC 비상장 법인의 수동 임대소득 (연방 38.67% + BC 12%)' }],
          ['refund', '배당 시 환급 (%p)', TAXD.refund, { step: 0.01, show: 'corp', hint: '배당하면 돌려받는 부분. 이익은 배당한다고 가정' }],
          ['divRate', '주주 배당소득 세율 (비적격, %)', TAXD.divRate, { step: 0.1, show: 'corp', hint: '받는 사람 소득 구간에 따라 다름. 예: $117k~$140k 31.4%' }],
          ['bldgPct', '건물분 비율 (토지 제외, %)', 50, { step: 1, hint: '부부 지분이 아니라 집값 중 건물 몫. BC Assessment 고지서의 Improvements ÷ Total Value. 감가상각·매도 시 세금 계산에 사용' }],
          ['ccaOn', '감가상각(CCA) 청구', false, { chk: true, hint: '소형 주거용은 보통 청구하지 않음: 팔 때 전액 다시 과세(recapture)되고, 나중에 본인 거주로 바꿀 때 불리할 수 있음' }],
          ['ccaRate', '건물 감가상각률 CCA (%)', 4, { step: 0.5, showChk: 'ccaOn', hint: '주거용 임대건물 Class 1은 4%' }]
        ]]
      ],
      presets: {
        'GVR 벤치마크 콘도': { price: 663600, units: 1, rent: 2960, strata: 470, tax: 2200, ins: 600, util: 0, mgmtPct: 0, maintPct: 3, rate: 4.84 },
        '프레이저밸리 벤치마크 타운하우스': { price: 737900, units: 1, rent: 2190, strata: 400, tax: 2450, ins: 700, util: 0, mgmtPct: 0, maintPct: 5, rate: 4.84 },
        'GVR 단독 + 스위트 (2유닛)': { price: 1767800, units: 2, rent: 5550, strata: 0, tax: 5850, ins: 2400, util: 120, mgmtPct: 0, maintPct: 7, rate: 4.84 }
      }
    },
    ex: {
      title: '커머셜 기존 건물 + 레노 (5유닛+)',
      groups: [
        ['매입·레노베이션', [
          ['units', '총 유닛 수', 12, { step: 1, min: 5 }],
          ['price', '매입가 ($)', 3380000, { step: 10000, hint: '예시: 메트로밴쿠버 중위 유닛당 $281,818 × 12 (Colliers, 2026-04~10 거래)' }],
          ['capex', '레노·에너지 개보수 예산 ($)', 600000, { step: 10000, hint: '예시값 (BCA·견적으로 바꾸세요)' }],
          ['lendValue', '렌더 인정 가치 ($)', 0, { step: 10000, hint: '0이면 매입가+레노 비용. 감정가가 낮으면 감정가 입력' }],
          ['closeDays', '클로징까지 남은 기간 (일)', 120, { step: 5 }],
          ['pbr', 'PTT 목적형 임대주택 면제', false, { chk: true, hint: '2025~2030 신축·재매각 아닌 4세대+ 임대건물만. 기존 건물 매입은 보통 해당 없음' }]
        ]],
        ['임대 수입·운영', [
          ['curRent', '현재 월 임대료 (유닛당 평균, $)', 1670, { step: 25, hint: '추정: 매입가 기준 캡레이트 4.5%(밴쿠버 중위)가 되도록 역산한 오래된 건물 평균 임대료' }],
          ['newRent', '개보수 후 월 임대료 (유닛당 평균, $)', 2100, { step: 25, hint: '버나비 1BR 신규 임대 호가 $2,103 (Rentals.ca, 2026-11)' }],
          ['rentBasis', '대출 심사에 쓸 임대료', 'new', { sel: [['new', '개보수 후 (안정화 기준)'], ['cur', '현재 임대료']] }],
          ['vac', '공실률 (%)', 3.6, { step: 0.5, hint: 'CMHC 밴쿠버 CMA 임대아파트 공실률 3.6% (2026-10 조사)' }],
          ['expRatio', '운영비율 (유효임대수입의 %)', 32, { step: 1, hint: '가정값 (재산세·보험·관리·수선·공과금). CMHC 2026 BC 벤치마크 표는 확인 못 함' }],
          ['reserve', '대체적립금 (유닛당 연, $)', 450, { step: 50, hint: '가정값' }]
        ]],
        ['3자 실사·수수료', [
          ['appraisalC', '감정평가 ($)', 6000, { step: 500 }],
          ['esa', 'Phase I ESA ($)', 3500, { step: 500 }],
          ['bca', '건물상태평가 BCA ($)', 5000, { step: 500 }],
          ['audit', '에너지 감사 ($)', 3500, { step: 500 }],
          ['legalC', '법률비 ($)', 15000, { step: 1000 }],
          ['brokerFee', '브로커 수수료 (대출의 %)', 1.5, { step: 0.25, hint: '보통 1~2%. 브리지·사모는 렌더 수수료 포함 합계 2~5%' }]
        ]],
        ['컨벤셔널 커머셜 조건', [
          ['cLtv', '최대 LTV (%)', 75, { step: 1 }],
          ['cRate', '금리 (%)', 5.1, { step: 0.05, hint: '5년 국채 3.44% (2026-12-21) + 스프레드 1.30~2.00%p (Avison Young 2026 3분기) ≈ 4.75~5.45%' }],
          ['cType', '금리 유형', 'fixed', { sel: [['fixed', '고정'], ['variable', '변동']] }],
          ['cAmort', '상각 (년)', 25, { step: 1 }],
          ['cDscr', '최소 DSCR', 1.25, { step: 0.05, hint: '렌더 기준(정책마다 1.20~1.30)' }],
          ['cFee', '렌더 수수료 (대출의 %)', 1, { step: 0.25 }]
        ]],
        ['CMHC 일반 멀티유닛 보험 (Standard Rental) 조건', [
          ['sOn', '비교에 포함', true, { chk: true, hint: '저렴 임대 의무 없음. 보험료 할인 없음. 순자산 대출의 25%' }],
          ['sLtv', '최대 LTV (%)', 85, { step: 1, hint: 'CMHC 최대 85%' }],
          ['sRate', '금리 (%)', 4.2, { step: 0.05, hint: 'CMHC 보험 대출이라 MLI Select와 같은 금리대로 가정 (국채 + 0.55~1.00%p)' }],
          ['sType', '금리 유형', 'fixed', { sel: [['fixed', '고정'], ['variable', '변동']] }],
          ['sAmort', '상각 (년)', 40, { step: 1, hint: 'CMHC 최대: 기존 40년, 신축 50년. 25년 넘으면 5년마다 보험료 +0.25%' }],
          ['sTerm', '만기', 5, { sel: [[5, '5년 (10년 미만)'], [10, '10년 이상']] }],
          ['sPurpose', '거래 종류', 'purchase', { sel: [['purchase', '매입'], ['refi', '재융자']] }],
          ['sDscr', '최소 DSCR (0 = 자동)', 0, { step: 0.05, out: true, hint: '자동: 7유닛 이상은 만기 10년 이상 1.20, 10년 미만 1.30. 5~6유닛은 매입 1.10, 재융자 1.20. 업계 자료(2017 CMHC 안내와 같음) 기준이며 CMHC 공식 확인 필요. 렌더가 더 높게 볼 수 있음. 2027-02부터 새 5~50유닛 보험 기준은 1.15(5년)·1.10(10년)' }],
          ['sFee', '렌더 수수료 (대출의 %)', 0.5, { step: 0.25, hint: 'CMHC 신청 수수료는 따로 자동 계산' }]
        ]],
        ['CMHC MLI Select 조건', [
          ['aff', '저렴한 임대 유닛 비율', 50, { sel: [[0, '없음 (0점)'], [50, '40% 유닛 (50점)'], [70, '60% 유닛 (70점)'], [100, '80% 유닛 (100점)']] }],
          ['aff20', '20년 이상 약정 (+30점)', false, { chk: true }],
          ['energy', '에너지 사용 감소', 0, { sel: [[0, '없음 (0점)'], [20, '15% 감소 (20점)'], [35, '25% 감소 (35점)'], [50, '40% 감소 (50점)']] }],
          ['access', '접근성', 0, { sel: [[0, '기본 (0점)'], [20, '20점 기준'], [30, '30점 기준']] }],
          ['gapPct', '저렴 유닛 임대료 할인폭 (%)', 15, { step: 1, hint: '시장 임대료보다 얼마나 낮게 받아야 하는지' }],
          ['mRate', '금리 (%)', 4.2, { step: 0.05, hint: '5년 국채 3.44% + 스프레드 0.55~1.00%p (Avison Young 2026 3분기) ≈ 4.0~4.45%. 10년 고정은 약 4.7%' }],
          ['mType', '금리 유형', 'fixed', { sel: [['fixed', '고정'], ['variable', '변동']] }],
          ['mAmort', '상각 (년, 0=등급 최대)', 0, { step: 1 }],
          ['mLtv', 'LTV (%, 0=등급 최대)', 0, { step: 1 }],
          ['mDscr', '최소 DSCR', 1.10, { step: 0.05 }],
          ['mFee', '렌더 수수료 (대출의 %)', 0.5, { step: 0.25, hint: 'CMHC 신청 수수료는 따로 자동 계산' }],
          ['premOverride', '보험료율 직접 입력 (%, 0=표 사용)', 0, { step: 0.05 }]
        ]],
        ['차입자·전망', [
          ['netWorth', '차입자 순자산 ($)', 3500000, { step: 50000, hint: '총자산 − 총부채 (보증인 포함, 부동산 지분 포함)' }],
          ['liquid', '유동자산 ($, 매입 전)', 2300000, { step: 50000, hint: '현금·예금·주식·채권 등. 필요 자기자본도 여기서 나간다고 보고 클로징 후 남는 돈을 점검' }],
          ['convNwPct', '컨벤셔널 순자산 기준 (대출의 %)', 100, { step: 5, hint: '업계 관행: 대출액 이상. 공개 기준 없음, 렌더마다 다름' }],
          ['convLiqPct', '컨벤셔널 클로징 후 유동자산 기준 (대출의 %)', 10, { step: 1, hint: '업계 관행: 대출의 약 10%. 공개 기준 없음, 렌더마다 다름' }],
          ['rentG', '임대료 상승 (연 %)', 2.3, { step: 0.1 }],
          ['expG', '비용 상승 (연 %)', 3, { step: 0.1 }],
          ['apprG', '가치 상승 (연 %)', 3, { step: 0.1 }],
          ['hold', '보유기간', 10, { sel: [[5, '5년'], [10, '10년']] }],
          ['sellPct', '매도 비용 (%)', 2.5, { step: 0.1 }]
        ]],
        ['세금 (추정 · 세무 자문 아님)', [
          ['owner', '보유 형태', 'corp', { sel: [['personal', '개인 명의'], ['corp', '법인 명의']] }],
          ['income', '본인 연 과세소득 (임대 제외, $)', TAXD.income, { step: 5000, show: 'personal', out: true, hint: '근로·사업소득 등 (T1 과세소득). 임대소득을 더해 2026 BC+연방 누진세율로 계산' }],
          ['joint', '부부 공동명의', false, { chk: true, show: 'personal', hint: '임대소득·매도 차익을 지분대로 나눠 각자 소득에 더해 계산' }],
          ['share', '본인 지분 (%)', 50, { step: 5, show: 'personal', showChk: 'joint', hint: '등기 지분 (실제로는 각자 낸 돈 비율대로 신고해야 함)' }],
          ['income2', '공동명의자 연 과세소득 (임대 제외, $)', 80000, { step: 5000, show: 'personal', showChk: 'joint', out: true }],
          ['corpRate', '법인 투자소득세율 (%)', TAXD.corpRate, { step: 0.01, show: 'corp', hint: 'BC 비상장 법인의 수동 임대소득 (연방 38.67% + BC 12%)' }],
          ['refund', '배당 시 환급 (%p)', TAXD.refund, { step: 0.01, show: 'corp', hint: '배당하면 돌려받는 부분. 이익은 배당한다고 가정' }],
          ['divRate', '주주 배당소득 세율 (비적격, %)', TAXD.divRate, { step: 0.1, show: 'corp', hint: '받는 사람 소득 구간에 따라 다름. 예: $117k~$140k 31.4%' }],
          ['bldgPct', '건물분 비율 (토지 제외, %)', 50, { step: 1, hint: '부부 지분이 아니라 집값 중 건물 몫. BC Assessment 고지서의 Improvements ÷ Total Value. 감가상각·매도 시 세금 계산에 사용' }],
          ['ccaOn', '감가상각(CCA) 청구', true, { chk: true, hint: '커머셜은 보통 청구 (세금을 매도 때로 미룸)' }],
          ['ccaRate', '건물 감가상각률 CCA (%)', 4, { step: 0.5, showChk: 'ccaOn', hint: '주거용 임대건물 Class 1은 4%' }]
        ]]
      ],
      presets: {
        '버나비 12유닛 저층': { units: 12, price: 3380000, capex: 600000, curRent: 1670, newRent: 2100, vac: 3.6, expRatio: 32, closeDays: 120 },
        '빅토리아 8유닛 (1970년대)': { units: 8, price: 1985000, capex: 350000, curRent: 1650, newRent: 1950, vac: 3.1, expRatio: 32, closeDays: 75 },
        '켈로나 6유닛 (레노 소규모)': { units: 6, price: 1385000, capex: 150000, curRent: 1600, newRent: 1800, vac: 6.4, expRatio: 33, closeDays: 45 }
      }
    },
    nb: {
      title: '커머셜 신축 (5유닛+ Build-to-Rent)',
      groups: [
        ['토지·공사비', [
          ['land', '토지 매입가 ($)', 2400000, { step: 10000, hint: '서리 승인 토지 거래 유닛당 약 $200k × 12 (2026-03 RENX)' }],
          ['units', '유닛 수', 12, { step: 1, min: 5 }],
          ['sqft', '총 연면적 (sq.ft)', 10800, { step: 100 }],
          ['hardPsf', '직접 공사비 ($/sq.ft)', 340, { step: 5, hint: 'Altus 2026 밴쿠버 목조 6층 이하 $255~360 (부대공사 제외), 사니치 $342~378 (2026-01), BC 멀티플렉스 서리 $325~400 (2024)' }],
          ['softPct', '간접비 (직접공사비의 %)', 15, { step: 1, hint: '설계·인허가·컨설턴트·관리 12~17% (사니치·나나이모 2026 보고서). DCC·ACC 부과금은 미포함이니 그만큼 올리세요' }],
          ['contPct', '예비비 (%)', 5, { step: 1, hint: '사니치 2026 보고서 5%. 초기 단계(설계 전)면 7.5~10%' }],
          ['months', '공사기간 (개월)', 18, { step: 1, hint: '소규모 목조 12~18개월, 규모 따라 14~25개월 (나나이모·사니치 2026). 인허가 기간 별도' }],
          ['cRateC', '공사 대출 금리 (%)', 6.2, { step: 0.05, hint: '프라임 4.95% (2026-12-10) + 0.5~2.0%p (신협·은행, 브로커 자료 2026-09)' }],
          ['cLtcC', '공사 대출 비율 (%)', 75, { step: 1, hint: '공사 중 이자 예비비 추정용' }],
          ['drawPct', '평균 인출률 (%)', 50, { step: 5, hint: '공사 기간 평균으로 대출의 몇 %가 나가 있는지' }]
        ]],
        ['완공 후 임대', [
          ['rent', '월 시장 임대료 (유닛당, $)', 2400, { step: 25, hint: '랭리 2BR 신규 임대 호가 $2,399 (Rentals.ca, 2026-11). 신축은 더 받을 수 있음 (빅토리아 5년 미만 약 20% 높음, CMHC)' }],
          ['vac', '공실률 (%)', 3.6, { step: 0.5, hint: 'CMHC 밴쿠버 CMA 공실률 3.6% (2026-10 조사)' }],
          ['expRatio', '운영비율 (%)', 28, { step: 1, hint: '가정값 (신축은 수선비가 낮음)' }],
          ['reserve', '대체적립금 (유닛당 연, $)', 300, { step: 50 }],
          ['exitCap', '출구 캡레이트 (%)', 4.5, { step: 0.05, hint: '밴쿠버 아파트 거래 중위 캡레이트 4.5% (Colliers, 2026-04~10). 완공 가치 = NOI ÷ 캡레이트' }]
        ]],
        ['수수료', [
          ['brokerFee', '브로커 수수료 (대출의 %)', 1.5, { step: 0.25, hint: '보통 1~2%' }],
          ['legalC', '법률·기타 ($)', 25000, { step: 1000 }]
        ]],
        ['컨벤셔널 건설·텀론 조건', [
          ['cLtv', '최대 LTC (%)', 75, { step: 1 }],
          ['cRate', '텀론 금리 (%)', 5.1, { step: 0.05, hint: '5년 국채 3.44% (2026-12-21) + 1.30~2.00%p (Avison Young 2026 3분기)' }],
          ['cType', '금리 유형', 'fixed', { sel: [['fixed', '고정'], ['variable', '변동']] }],
          ['cAmort', '상각 (년)', 30, { step: 1 }],
          ['cDscr', '최소 DSCR', 1.25, { step: 0.05 }],
          ['cFee', '렌더 수수료 (대출의 %)', 2, { step: 0.25, hint: '건설 대출은 보통 1~2%' }]
        ]],
        ['CMHC 일반 멀티유닛 보험 (Standard Rental) 조건', [
          ['sOn', '비교에 포함', true, { chk: true, hint: '저렴 임대 의무 없음. 보험료 할인 없음. 순자산 대출의 25%' }],
          ['sLtv', '최대 LTC (%)', 85, { step: 1, hint: 'CMHC: 공사 중 대출 기준가치의 85%까지' }],
          ['sRate', '금리 (%)', 4.2, { step: 0.05, hint: 'CMHC 보험 대출이라 MLI Select와 같은 금리대로 가정 (국채 + 0.55~1.00%p)' }],
          ['sType', '금리 유형', 'fixed', { sel: [['fixed', '고정'], ['variable', '변동']] }],
          ['sAmort', '상각 (년)', 50, { step: 1, hint: 'CMHC 최대: 기존 40년, 신축 50년. 25년 넘으면 5년마다 보험료 +0.25%' }],
          ['sTerm', '만기', 5, { sel: [[5, '5년 (10년 미만)'], [10, '10년 이상']] }],
          ['sPurpose', '거래 종류', 'refi', { sel: [['purchase', '매입'], ['refi', '재융자 (완공 후 텀론 전환)']] }],
          ['sDscr', '최소 DSCR (0 = 자동)', 0, { step: 0.05, out: true, hint: '자동: 7유닛 이상은 만기 10년 이상 1.20, 10년 미만 1.30. 5~6유닛은 매입 1.10, 재융자 1.20. 업계 자료(2017 CMHC 안내와 같음) 기준이며 CMHC 공식 확인 필요. 렌더가 더 높게 볼 수 있음. 2027-02부터 새 5~50유닛 보험 기준은 1.15(5년)·1.10(10년)' }],
          ['sFee', '렌더 수수료 (대출의 %)', 1, { step: 0.25, hint: 'CMHC 신청 수수료는 따로 자동 계산' }]
        ]],
        ['CMHC MLI Select 신축 조건', [
          ['aff', '저렴한 임대 유닛 비율', 50, { sel: [[0, '없음 (0점)'], [50, '10% 유닛 (50점)'], [70, '15% 유닛 (70점)'], [100, '25% 유닛 (100점)']] }],
          ['aff20', '20년 이상 약정 (+30점)', false, { chk: true }],
          ['energy', '에너지 (2020 NBC Tier 1 대비)', 20, { sel: [[0, '기본 (0점)'], [20, '20% 개선 (20점)'], [35, '40% 개선 (35점)'], [50, '70% 개선 (50점)']] }],
          ['energyCost', '에너지 등급 추가 공사비 (직접공사비의 %)', 2.6, { step: 0.5, hint: 'BC Step Code 저층 아파트 Step 4 +2.6% (BC 정부 2018 연구, 최신 자료 없음)' }],
          ['access', '접근성', 0, { sel: [[0, '기본 (0점)'], [20, '20점 기준'], [30, '30점 기준']] }],
          ['gapPct', '저렴 유닛 임대료 할인폭 (%)', 20, { step: 1 }],
          ['mRate', '금리 (%)', 4.2, { step: 0.05, hint: '5년 국채 3.44% + 0.55~1.00%p (Avison Young 2026 3분기)' }],
          ['mType', '금리 유형', 'fixed', { sel: [['fixed', '고정'], ['variable', '변동']] }],
          ['mAmort', '상각 (년, 0=등급 최대)', 0, { step: 1 }],
          ['mLtv', 'LTC (%, 0=95%)', 0, { step: 1 }],
          ['mDscr', '최소 DSCR', 1.10, { step: 0.05 }],
          ['mFee', '렌더 수수료 (대출의 %)', 1, { step: 0.25 }],
          ['premOverride', '보험료율 직접 입력 (%, 0=표 사용)', 0, { step: 0.05 }]
        ]],
        ['차입자·전망', [
          ['netWorth', '차입자 순자산 ($)', 6000000, { step: 50000, hint: '총자산 − 총부채 (보증인 포함, 부동산 지분 포함)' }],
          ['liquid', '유동자산 ($, 매입 전)', 4800000, { step: 50000, hint: '현금·예금·주식·채권 등. 필요 자기자본도 여기서 나간다고 보고 클로징 후 남는 돈을 점검' }],
          ['convNwPct', '컨벤셔널 순자산 기준 (대출의 %)', 100, { step: 5, hint: '업계 관행: 대출액 이상. 공개 기준 없음, 렌더마다 다름' }],
          ['convLiqPct', '컨벤셔널 클로징 후 유동자산 기준 (대출의 %)', 10, { step: 1, hint: '업계 관행: 대출의 약 10%. 공개 기준 없음, 렌더마다 다름' }],
          ['rentG', '임대료 상승 (연 %)', 2.5, { step: 0.1, hint: '신축(2017년 이후 사용승인)도 기존 세입자 인상 상한 적용' }],
          ['expG', '비용 상승 (연 %)', 3, { step: 0.1 }],
          ['apprG', '가치 상승 (연 %)', 2.5, { step: 0.1 }],
          ['hold', '보유기간 (완공 후)', 10, { sel: [[5, '5년'], [10, '10년']] }],
          ['sellPct', '매도 비용 (%)', 2.5, { step: 0.1 }]
        ]],
        ['세금 (추정 · 세무 자문 아님)', [
          ['owner', '보유 형태', 'corp', { sel: [['personal', '개인 명의'], ['corp', '법인 명의']] }],
          ['income', '본인 연 과세소득 (임대 제외, $)', TAXD.income, { step: 5000, show: 'personal', out: true, hint: '근로·사업소득 등 (T1 과세소득). 임대소득을 더해 2026 BC+연방 누진세율로 계산' }],
          ['joint', '부부 공동명의', false, { chk: true, show: 'personal', hint: '임대소득·매도 차익을 지분대로 나눠 각자 소득에 더해 계산' }],
          ['share', '본인 지분 (%)', 50, { step: 5, show: 'personal', showChk: 'joint', hint: '등기 지분 (실제로는 각자 낸 돈 비율대로 신고해야 함)' }],
          ['income2', '공동명의자 연 과세소득 (임대 제외, $)', 80000, { step: 5000, show: 'personal', showChk: 'joint', out: true }],
          ['corpRate', '법인 투자소득세율 (%)', TAXD.corpRate, { step: 0.01, show: 'corp', hint: 'BC 비상장 법인의 수동 임대소득 (연방 38.67% + BC 12%)' }],
          ['refund', '배당 시 환급 (%p)', TAXD.refund, { step: 0.01, show: 'corp', hint: '배당하면 돌려받는 부분. 이익은 배당한다고 가정' }],
          ['divRate', '주주 배당소득 세율 (비적격, %)', TAXD.divRate, { step: 0.1, show: 'corp', hint: '받는 사람 소득 구간에 따라 다름. 예: $117k~$140k 31.4%' }],
          ['ccaOn', '감가상각(CCA) 청구', true, { chk: true, hint: '커머셜은 보통 청구 (세금을 매도 때로 미룸)' }],
          ['ccaRate', '건물 감가상각률 CCA (%)', 10, { step: 0.5, showChk: 'ccaOn', hint: '신규 목적형 임대(2024-04-16~2030 착공, 4세대+) 10%, 아니면 4%' }],
          ['gstReb', '신축 임대 GST 100% 환급 적용', true, { chk: true, hint: '끄면 완공 가치의 5% GST(self-supply)를 자기자본에 더함' }]
        ]]
      ],
      presets: {
        '랭리 12유닛 저층 임대': { land: 2400000, units: 12, sqft: 10800, hardPsf: 340, rent: 2400, vac: 3.6, exitCap: 4.5 },
        '켈로나 6플렉스 (최소 규모)': { land: 430000, units: 6, sqft: 5400, hardPsf: 375, rent: 2120, vac: 6.4, exitCap: 5 },
        '서리 20유닛 (오래 보유한 토지)': { land: 1500000, units: 20, sqft: 17500, hardPsf: 340, rent: 2190, vac: 3.6, exitCap: 4.5 }
      }
    }
  };

  // ---------- 폼 만들기 ----------
  function fieldHtml(c, f) {
    var id = c + '-' + f[0], o = f[3] || {}, h = o.hint ? '<small class="hint" style="display:block">' + esc(o.hint) + '</small>' : '';
    if (o.out) h += '<small class="hint" style="display:block;font-weight:600" id="' + id + '-out"></small>';
    var lab = '<label' + (o.show ? ' data-show="' + o.show + '"' : '') + (o.showChk ? ' data-showchk="' + o.showChk + '"' : '');
    var att = (o.show ? ' data-show="' + o.show + '"' : '') + (o.showChk ? ' data-showchk="' + o.showChk + '"' : '');
    if (o.chk) return '<label class="chk" style="grid-column:1/-1"' + att + '><input type="checkbox" id="' + id + '" data-k="' + f[0] + '"' + (f[2] ? ' checked' : '') + '><span>' + esc(f[1]) + h + '</span></label>';
    if (o.sel) return lab + '>' + esc(f[1]) + '<select id="' + id + '" data-k="' + f[0] + '">' + o.sel.map(function (s) {
      return '<option value="' + s[0] + '"' + (String(s[0]) === String(f[2]) ? ' selected' : '') + '>' + esc(s[1]) + '</option>'; }).join('') + '</select>' + h + '</label>';
    return lab + '>' + esc(f[1]) + '<input type="number" inputmode="decimal" id="' + id + '" data-k="' + f[0] + '" value="' + f[2] + '" step="' + (o.step || 1) + '"' + (o.min !== undefined ? ' min="' + o.min + '"' : '') + '>' + h + '</label>';
  }
  function buildForm(c) {
    var C = CASES[c], html = '';
    C.groups.forEach(function (g) {
      html += '<fieldset><legend>' + esc(g[0]) + '</legend><div class="f">' + g[1].map(function (f) { return fieldHtml(c, f); }).join('') + '</div></fieldset>';
    });
    $('#rf-form-' + c).innerHTML = html;
    var p = $('#rf-presets-' + c);
    p.innerHTML = '<span>샘플로 바로 보기:</span>' + Object.keys(C.presets).map(function (k) { return '<button type="button" data-p="' + esc(k) + '">' + esc(k) + '</button>'; }).join('') +
      '<button type="button" data-p="" style="background:#fff;box-shadow:inset 0 0 0 2px #14161F">기본값</button>';
    p.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      applyPreset(c, b.getAttribute('data-p'));
    });
    $('#rf-form-' + c).addEventListener('input', function () { run(c); });
    $('#rf-form-' + c).addEventListener('change', function () { run(c); });
  }
  function applyPreset(c, name) {
    var C = CASES[c], ov = name ? C.presets[name] : {};
    C.groups.forEach(function (g) { g[1].forEach(function (f) {
      var el = $('#' + c + '-' + f[0]), v = ov.hasOwnProperty(f[0]) ? ov[f[0]] : f[2];
      if (el.type === 'checkbox') el.checked = !!v; else el.value = v;
    }); });
    run(c);
  }
  function read(c) {
    var v = {};
    document.querySelectorAll('#rf-form-' + c + ' [data-k]').forEach(function (el) {
      var k = el.getAttribute('data-k');
      if (el.type === 'checkbox') v[k] = el.checked;
      else if (el.tagName === 'SELECT' && isNaN(+el.value)) v[k] = el.value;
      else v[k] = +el.value || 0;
    });
    return v;
  }

  // ---------- 그래프 (SVG) ----------
  function barsChart(items) { // 가로 막대: [[이름, 값, 색]] — 음수는 0선 왼쪽
    var W = 640, rowH = 30, H = items.length * rowH + 10, lab = 110, pos = 0, neg = 0;
    items.forEach(function (i) { if (i[1] > 0) pos = Math.max(pos, i[1]); else neg = Math.max(neg, -i[1]); });
    var avail = W - lab - 95 - (neg ? 80 : 0), tot = pos + neg || 1, sc = avail / tot, zero = lab + (neg ? 80 : 0) + neg * sc;
    var s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="수익 구성">';
    items.forEach(function (it, i) {
      var y = 5 + i * rowH, w = Math.abs(it[1]) * sc, x = it[1] < 0 ? zero - w : zero;
      s += '<text x="0" y="' + (y + 19) + '" font-size="13" fill="#14161F">' + esc(it[0]) + '</text>';
      s += '<rect x="' + x.toFixed(1) + '" y="' + (y + 4) + '" width="' + Math.max(1, w).toFixed(1) + '" height="20" rx="3" fill="' + it[2] + '"/>';
      var tx = it[1] < 0 ? x - 6 : x + w + 6;
      s += '<text x="' + tx.toFixed(1) + '" y="' + (y + 19) + '" font-size="12.5" fill="#14161F"' + (it[1] < 0 ? ' text-anchor="end"' : '') + '>' + money(it[1]) + '</text>';
    });
    s += '<line x1="' + zero + '" x2="' + zero + '" y1="0" y2="' + H + '" stroke="#9aa0ad"/></svg>';
    return s;
  }
  function lineChart(series, labels, fmt) { // series: [{name,color,data}]
    var W = 640, H = 240, L = 70, T = 12, B = 28, Rr = 12, all = [];
    series.forEach(function (s) { all = all.concat(s.data); });
    var mn = Math.min.apply(null, all.concat([0])), mx = Math.max.apply(null, all.concat([0]));
    if (mx === mn) mx = mn + 1;
    var x = function (i) { return L + (W - L - Rr) * (labels.length === 1 ? 0.5 : i / (labels.length - 1)); };
    var y = function (v) { return T + (H - T - B) * (1 - (v - mn) / (mx - mn)); };
    var s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="연도별 비교">';
    for (var k = 0; k <= 4; k++) {
      var gv = mn + (mx - mn) * k / 4;
      s += '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + y(gv).toFixed(1) + '" y2="' + y(gv).toFixed(1) + '" stroke="#eceef3"/>';
      s += '<text x="' + (L - 6) + '" y="' + (y(gv) + 4).toFixed(1) + '" font-size="11" text-anchor="end" fill="#5b6170">' + fmt(gv) + '</text>';
    }
    s += '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + y(0).toFixed(1) + '" y2="' + y(0).toFixed(1) + '" stroke="#9aa0ad"/>';
    labels.forEach(function (l, i) { s += '<text x="' + x(i).toFixed(1) + '" y="' + (H - 8) + '" font-size="11" text-anchor="middle" fill="#5b6170">' + l + '</text>'; });
    series.forEach(function (sr) {
      s += '<polyline fill="none" stroke="' + sr.color + '" stroke-width="2.5" points="' + sr.data.map(function (v, i) { return x(i).toFixed(1) + ',' + y(v).toFixed(1); }).join(' ') + '"/>';
      sr.data.forEach(function (v, i) { s += '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="3" fill="' + sr.color + '"/>'; });
    });
    return s + '</svg><div class="legend">' + series.map(function (sr) { return '<span><i style="background:' + sr.color + '"></i>' + esc(sr.name) + '</span>'; }).join('') + '</div>';
  }

  // ---------- 계산 과정 표 ----------
  function stepsHtml(steps) {
    return '<details class="steps"><summary>계산 과정 자세히 보기 (단계별 공식과 숫자)</summary><div class="body scroll"><table><thead><tr><th>항목</th><th>공식</th><th>값</th></tr></thead><tbody>' +
      steps.map(function (s) { return s.length === 1 ? '<tr><td colspan="3" style="background:#EEF0F8;font-weight:700">' + esc(s[0]) + '</td></tr>' :
        '<tr><td>' + esc(s[0]) + '</td><td>' + esc(s[1]) + '</td><td>' + s[2] + '</td></tr>'; }).join('') + '</tbody></table></div></details>';
  }
  function kpi(label, val, cls, main) { return '<div class="kpi' + (main ? ' main' : '') + '"><p>' + esc(label) + '</p><div class="big ' + (cls || '') + '">' + val + '</div></div>'; }

  // ---------- 세금 (추정) ----------
  function taxParams(v, acb, depBase, finCost) {
    var sh = Math.min(100, Math.max(0, v.share)) / 100;
    return { mode: v.owner, income: v.income, brackets: R.tax.brackets, joint: !!v.joint, share: sh, income2: v.income2,
      owners: v.joint ? [[v.income, sh], [v.income2, 1 - sh]] : [[v.income, 1]], marg: RF.margAt(v.income, R.tax.brackets),
      corpRate: v.corpRate, refund: v.refund, divRate: v.divRate, incl: R.tax.inclusion,
      acb: acb, depBase: depBase, ccaOn: !!v.ccaOn, ccaRate: v.ccaOn ? v.ccaRate : 0, firstFactor: R.tax.firstFactor, finCost: finCost };
  }
  function ownerWord(v) { return v.owner === 'corp' ? '법인 명의' : v.joint ? '부부 공동명의' : '개인 명의'; }
  function taxSteps(S, label, tx, P, v) {
    var T = P.tax, r1 = T.rows[0], n = P.years.length, corp = tx.mode === 'corp';
    S.push([label]);
    S.push(['보유 형태', corp ? '법인: 세율 ' + tx.corpRate + '% − 배당 시 환급 ' + tx.refund + '%p, 배당 받은 뒤 주주 세율 ' + tx.divRate + '%. 적자는 이월' : '개인: 본인 소득에 임대 과세소득을 더해 누진세율 적용. 임대 적자는 다른 소득에서 공제', ownerWord(v)]);
    if (!corp) S.push(['본인 한계세율', '과세소득 ' + money(tx.income) + ' 기준 2026 BC+연방 구간. 매년 세금 = 누진세(소득 + 임대 과세소득) − 누진세(소득)', tx.marg.toFixed(2) + '%']);
    if (!corp && tx.joint) S.push(['공동명의', '본인 ' + (tx.share * 100).toFixed(0) + '% / 공동명의자 ' + ((1 - tx.share) * 100).toFixed(0) + '% (소득 ' + money(tx.income2) + ', 한계세율 ' + RF.margAt(tx.income2, R.tax.brackets).toFixed(2) + '%). 임대 과세소득·매도 과세분을 지분대로 나눠 각자 누진세 증가분을 더함', '2명']);
    S.push(['취득원가 (ACB)', tx.acbLabel, money(tx.acb)]);
    S.push(['감가상각 대상 건물 원가', tx.depLabel, money(tx.depBase)]);
    S.push(['1년차 이자', '연 원리금 − 1년간 원금 상환분', money(r1.interest)]);
    if (tx.finCost) S.push(['1년차 금융비용 공제', '수수료·CMHC 보험료 ' + money(tx.finCost) + ' ÷ 5년', money(r1.fin)]);
    S.push(['1년차 CCA', tx.ccaOn ? 'min(건물 원가 × ' + tx.ccaRate + '% × 첫해 ' + tx.firstFactor + '배, 공제 전 소득) — CCA로 적자를 만들지 않음' : '청구 안 함 (선택)', money(r1.cca)]);
    S.push(['1년차 과세소득', 'NOI − 이자 − 금융비용 − CCA', money(r1.taxable)]);
    S.push(['1년차 세금', corp ? '(과세소득 − 이월 적자) × ' + (tx.corpRate - tx.refund).toFixed(2) + '% + 남은 이익 × 배당세 ' + tx.divRate + '%' : (tx.joint ? '각자 [누진세(본인 소득 + 과세소득 × 지분) − 누진세(본인 소득)]의 합 (음수면 절세)' : '누진세(' + money(tx.income) + ' + 과세소득) − 누진세(' + money(tx.income) + ') (음수면 절세)'), money(r1.tax)]);
    S.push(['1년차 세후 현금흐름', '세전 현금흐름 − 세금', money(r1.cfAT)]);
    S.push([n + '년 후 매도: 건물 몫', '(매도가 − 매도비용) × 건물 원가 비율 ' + (T.share * 100).toFixed(1) + '%', money(T.proceeds * T.share)]);
    S.push(['CCA 회수 (recapture)', '받은 감가상각 합계 ' + money(T.ccaSum) + ' 중 매도가로 회수된 만큼 전액 과세', money(T.recapture) + (T.terminal ? ' / terminal loss ' + money(-T.terminal) : '')]);
    S.push(['자본이득', '(매도가 − 매도비용) − ACB (건물 몫은 원가 초과분만)', money(T.capGain)]);
    S.push(['과세 대상 자본이득', '자본이득 × ' + R.tax.inclusion + '% (손실이면 0)', money(T.taxableCG)]);
    S.push(['매도 시 세금', corp ? '(recapture + 과세 자본이득 − 이월 적자) × ' + (tx.corpRate - tx.refund).toFixed(2) + '% + 배당세. 자본이득의 나머지 50%는 자본배당(CDA)으로 비과세' : (tx.joint ? '각자 매도 해 소득(본인 소득 + 그 해 임대 과세소득 × 지분)에 (recapture + 과세 자본이득) × 지분을 더한 누진세 증가분의 합' : '매도 해 소득(' + money(tx.income) + ' + 그 해 임대 과세소득)에 (recapture + 과세 자본이득)을 더한 누진세 증가분. 큰 금액이면 높은 구간까지 올라감'), money(-T.saleTax)]);
    S.push(['세후 총 이익', 'Σ 세후 현금흐름 + (매도 회수액 − 매도 세금) − 투입 현금', money(T.profit)]);
    S.push(['세후 ROI / IRR', '세후 총 이익 ÷ 투입 현금 / 세후 현금흐름의 내부수익률', pct(T.roi, 1) + ' / ' + pct(T.irr, 1)]);
  }
  function taxNote(v) {
    return '<p class="hint">' + (v.owner === 'corp' ?
      '법인: 수동 임대소득에 ' + v.corpRate + '%를 내고, 배당하면 ' + v.refund + '%p를 돌려받습니다. 이익은 배당한다고 보고 주주 배당세(' + v.divRate + '%)를 더했습니다. 적자는 이월해 다음 이익과 상계합니다.' :
      '개인: 본인 과세소득(' + money(v.income) + ', 한계세율 ' + RF.margAt(v.income, R.tax.brackets).toFixed(2) + '%)에 임대 순이익을 더해 2026 BC+연방 누진세율로 계산했습니다.' + (v.joint ? ' 공동명의: 본인 ' + v.share + '% / 공동명의자 ' + (100 - v.share) + '%(소득 ' + money(v.income2) + ')로 나눠 각자 계산해 더했습니다. 지분은 실제로 낸 돈 비율에 맞춰 신고해야 합니다.' : '') + ' 임대 적자는 근로소득 등에서 공제됩니다. 매도 차익도 그 해 소득에 더해지므로 구간이 올라갈 수 있습니다.') +
      (v.ccaOn ? ' 감가상각(CCA)은 적자를 만들지 않는 만큼만 받았고 팔 때 되돌려 과세(recapture)합니다. 첫해는 연방 가속 감가상각(RII)으로 ' + R.tax.firstFactor + '배를 적용했습니다.' : ' 감가상각(CCA)은 청구하지 않는 것으로 계산했습니다.') + ' 이자·금융비용은 공제되지만 원금은 아닙니다. 세무 자문이 아니므로 실제 신고는 회계사와 확인하세요.</p>';
  }

  // ========== Case 1: 레지덴셜 ==========
  function calcRes(v) {
    var o = { v: v, steps: [] }, S = o.steps;
    o.dp = v.price * v.dpPct / 100; o.loan = v.price - o.dp;
    o.ptt = RF.ptt(v.price);
    o.closing = o.ptt.total + v.legal + v.appraisal + v.inspect + v.otherClose;
    o.cash = o.dp + o.closing;
    o.variable = v.rateType === 'variable';
    o.rm = RF.monthlyRate(v.rate, o.variable); o.n = v.amort * 12;
    o.pmt = RF.pmt(o.loan, o.rm, o.n);
    o.gsr = v.rent * 12; o.vacLoss = o.gsr * v.vac / 100; o.egi = o.gsr - o.vacLoss;
    o.mgmt = o.egi * v.mgmtPct / 100; o.maint = o.gsr * v.maintPct / 100;
    o.fixed = v.strata * 12 + v.tax + v.ins + v.util * 12;
    o.opex = o.fixed + o.mgmt + o.maint; o.noi = o.egi - o.opex;
    o.ds = o.pmt * 12; o.cf = o.noi - o.ds;
    o.cap = o.noi / v.price; o.coc = o.cf / o.cash; o.dscr = o.noi / o.ds;
    var k = 12 * ((1 - v.vac / 100) * (1 - v.mgmtPct / 100) - v.maintPct / 100);
    o.beRent = k > 0 ? (o.fixed + o.ds) / k : null;
    // 스트레스 테스트
    o.qRate = Math.max(v.rate + R.stress.add, R.stress.floor);
    o.qPmt = RF.pmt(o.loan, RF.monthlyRate(o.qRate, false), o.n);
    o.pith = o.qPmt + v.tax / 12 + v.strata * 0.5;
    o.addbackInc = v.rent * v.addback / 100;
    o.offsetNet = v.rent * v.offset / 100 - o.pith;
    // 전망
    function proj(h) { return RF.project({ equity0: o.cash, value0: v.price, basis: v.price, loan: o.loan, payment: o.pmt, rm: o.rm,
      egi0: o.egi, opex0: o.opex, rentG: v.rentG, expG: v.expG, apprG: v.apprG, hold: h, sellPct: v.sellPct, tax: o.tx }); }
    o.tx = taxParams(v, v.price + o.closing, (v.price + o.closing) * v.bldgPct / 100, 0);
    o.tx.acbLabel = '매입가 + 클로징 비용';
    o.tx.depLabel = '(매입가 + 클로징 비용) × 건물 비율 ' + v.bldgPct + '%';
    o.p5 = proj(5); o.p10 = proj(10); o.p = v.hold === 10 ? o.p10 : o.p5;
    // 민감도
    o.sens = { rates: [-1, 0, 1, 2].map(function (d) { return v.rate + d; }), vacs: [0, 3, 5, 10] };
    o.sens.grid = o.sens.rates.map(function (r) {
      var pm = RF.pmt(o.loan, RF.monthlyRate(Math.max(0.01, r), o.variable), o.n);
      return o.sens.vacs.map(function (vc) {
        var egi = o.gsr * (1 - vc / 100), opex = o.fixed + egi * v.mgmtPct / 100 + o.maint;
        return (egi - opex) / 12 - pm;
      });
    });
    S.push(['1. 필요 현금']);
    S.push(['다운페이', '매입가 × ' + v.dpPct + '%', money(o.dp)]);
    S.push(['대출금', '매입가 − 다운페이', money(o.loan)]);
    S.push(['PTT', '1%×$200k + 2%×($200k~$2M) + 3%×($2M 초과) + 주거용 $3M 초과분 2%', money(o.ptt.total)]);
    S.push(['클로징 비용 합계', 'PTT + 변호사 + 감정 + 인스펙션 + 기타', money(o.closing)]);
    S.push(['총 필요 현금', '다운페이 + 클로징 비용', money(o.cash)]);
    S.push(['2. 모기지']);
    S.push(['월 유효이자율', o.variable ? '연이율 ÷ 12' : '(1 + 연이율/2)^(1/6) − 1  (반기 복리)', (o.rm * 100).toFixed(5) + '%']);
    S.push(['월 상환액', '대출 × r(1+r)^n ÷ ((1+r)^n − 1), n=' + o.n, money(o.pmt, 2)]);
    S.push(['3. 수입·비용 (1년차)']);
    S.push(['총 임대수입 (GSR)', '월 임대료 × 12', money(o.gsr)]);
    S.push(['공실 손실', 'GSR × ' + v.vac + '%', money(-o.vacLoss)]);
    S.push(['유효 임대수입 (EGI)', 'GSR − 공실', money(o.egi)]);
    S.push(['고정 비용', 'strata×12 + 재산세 + 보험 + 공과금×12', money(-o.fixed)]);
    S.push(['수선유지비', 'GSR × ' + v.maintPct + '%', money(-o.maint)]);
    S.push(['관리 수수료', 'EGI × ' + v.mgmtPct + '%', money(-o.mgmt)]);
    S.push(['NOI', 'EGI − 운영비 (모기지 제외)', money(o.noi)]);
    S.push(['연 원리금', '월 상환액 × 12', money(-o.ds)]);
    S.push(['연 현금흐름', 'NOI − 연 원리금', money(o.cf)]);
    S.push(['4. 지표']);
    S.push(['Cap rate', 'NOI ÷ 매입가', pct(o.cap)]);
    S.push(['Cash-on-cash', '연 현금흐름 ÷ 총 필요 현금', pct(o.coc)]);
    S.push(['DSCR', 'NOI ÷ 연 원리금', times(o.dscr)]);
    S.push(['손익분기 월 임대료', '(고정비 + 연 원리금) ÷ (12 × ((1−공실)(1−관리%) − 수선%))', money(o.beRent)]);
    S.push(['5. 스트레스 테스트']);
    S.push(['적격 금리', 'max(계약금리 + 2%, 5.25%)', o.qRate.toFixed(2) + '%']);
    S.push(['적격 금리 월 상환액', '같은 공식, 반기 복리', money(o.qPmt, 2)]);
    S.push(['Offset 순액', '임대료×' + v.offset + '% − (적격 상환액 + 재산세/12 + strata×50%)', money(o.offsetNet)]);
    S.push(['6. ' + v.hold + '년 보유 후 매도 가정']);
    var P = o.p, last = P.years[P.years.length - 1];
    S.push(['연도별 임대수입·비용', 'EGI×(1+' + v.rentG + '%)^(t−1), 비용×(1+' + v.expG + '%)^(t−1)', '']);
    S.push(['누적 현금흐름', 'Σ 연 현금흐름 (금리는 보유기간 내내 같다고 가정)', money(last.cumCF)]);
    S.push(['남은 대출 잔액', '대출×(1+r)^k − 상환액×((1+r)^k−1)/r, k=' + v.hold * 12, money(last.bal)]);
    S.push(['원금 상환분', '대출 − 잔액', money(last.principal)]);
    S.push(['예상 집값', '매입가 × (1+' + v.apprG + '%)^' + v.hold, money(last.value)]);
    S.push(['매도 비용', '예상 집값 × ' + v.sellPct + '%', money(-P.sellCost)]);
    S.push(['매도 후 회수액', '집값 − 매도 비용 − 잔액', money(P.netSale)]);
    S.push(['총 이익', '누적 현금흐름 + 회수액 − 총 필요 현금', money(P.profit)]);
    S.push(['총 ROI', '총 이익 ÷ 총 필요 현금', pct(P.roi, 1)]);
    S.push(['IRR (연)', '−필요 현금, 연 현금흐름…, 마지막 해 + 회수액 의 내부수익률', pct(P.irr, 2)]);
    taxSteps(S, '7. 세후 (추정)', o.tx, P, v);
    return o;
  }
  function renderRes(o) {
    var v = o.v, P = o.p, h = '';
    h += '<div class="kpis">' + kpi('월 현금흐름', money(o.cf / 12), sign(o.cf), true) + kpi('총 필요 현금', money(o.cash)) + kpi('월 모기지 상환액', money(o.pmt)) +
      kpi('Cap rate', pct(o.cap)) + kpi('Cash-on-cash', pct(o.coc), sign(o.coc)) + kpi('DSCR', times(o.dscr), o.dscr < 1 ? 'neg' : '') + '</div>';
    if (v.dpPct < 20) h += '<div class="warn">투자용(비거주) 주택은 다운페이 최소 20%입니다.</div>';
    h += '<div class="info"><p><b>손익분기 월 임대료:</b> ' + money(o.beRent) + ' (현재 ' + money(v.rent) + ')</p><p><b>클로징 비용:</b> PTT ' + money(o.ptt.total) + ' 포함 ' + money(o.closing) +
      '. 투자용은 첫 주택·신축 PTT 면제 대상이 아닙니다(거주 요건).</p></div>';
    h += '<h3>스트레스 테스트와 렌더 임대소득 인정 (참고)</h3><div class="scroll"><table><tbody>' +
      '<tr><td>적격 금리 max(계약+2%, 5.25%)</td><td>' + o.qRate.toFixed(2) + '%</td></tr>' +
      '<tr><td>적격 금리 월 상환액</td><td>' + money(o.qPmt) + '</td></tr>' +
      '<tr><td>Add-back ' + v.addback + '%: 소득에 더해지는 월 임대소득</td><td>' + money(o.addbackInc) + '<br><small>상환액·재산세·strata 50%는 부채로 계산</small></td></tr>' +
      '<tr><td>Offset ' + v.offset + '%: 임대료×' + v.offset + '% − (상환액+재산세+strata 50%)</td><td class="' + sign(o.offsetNet) + '">' + money(o.offsetNet) + '<br><small>' + (o.offsetNet >= 0 ? '흑자 — 렌더에 따라 소득에 가산' : '적자 — 부채로 잡힘') + '</small></td></tr>' +
      '</tbody></table></div><p class="hint">렌더마다 인정 비율과 방식(Add-back/Offset, 재산세·난방 포함 여부)이 다릅니다. 본인 소득·부채와 합친 실제 승인 여부는 상담에서 렌더별로 계산해 드립니다.' +
      (v.units >= 2 ? ' 2~4유닛 투자용은 CMHC Income Property 보험(최대 LTV 80%, 25년)도 가능합니다.' : '') + '</p>';
    h += '<h3>' + v.hold + '년 보유 후 매도 시 총수익</h3><div class="kpis">' + kpi('총 이익', money(P.profit), sign(P.profit), true) + kpi('총 ROI', pct(P.roi, 1), sign(P.profit)) + kpi('IRR (연)', pct(P.irr, 1)) + '</div>';
    h += barsChart([['누적 현금흐름', P.parts.cf, '#324CA8'], ['원금 상환', P.parts.principal, '#6B83D6'], ['집값 상승', P.parts.appreciation, '#FACC15'],
      ['매도 비용', P.parts.sellCost, '#E58B8B'], ['클로징 비용', P.parts.sunk, '#B91C1C']]);
    h += '<div class="scroll"><table><thead><tr><th>기간</th><th>누적 현금흐름</th><th>원금 상환</th><th>집값 상승</th><th>총 이익</th><th>ROI</th><th>IRR</th></tr></thead><tbody>' +
      [o.p5, o.p10].map(function (p, i) { var l = p.years[p.years.length - 1];
        return '<tr><td>' + (i ? 10 : 5) + '년</td><td>' + money(l.cumCF) + '</td><td>' + money(l.principal) + '</td><td>' + money(l.appreciation) + '</td><td class="' + sign(p.profit) + '">' + money(p.profit) + '</td><td>' + pct(p.roi, 1) + '</td><td>' + pct(p.irr, 1) + '</td></tr>'; }).join('') +
      '</tbody></table></div>';
    var T = P.tax, t1 = T.rows[0].tax;
    h += '<h3>세후 수익 (추정 · ' + ownerWord(v) + ')</h3><div class="kpis">' + kpi('1년차 세금', t1 < 0 ? '절세 ' + money(-t1) : money(t1), t1 < 0 ? 'pos' : '') +
      kpi('세후 월 현금흐름 (1년차)', money(T.rows[0].cfAT / 12), sign(T.rows[0].cfAT), true) + kpi(v.hold + '년 세후 총 이익', money(T.profit), sign(T.profit), true) + kpi('세후 IRR (연)', pct(T.irr, 1)) + '</div>';
    h += '<div class="scroll"><table><thead><tr><th>기간</th><th>세전 이익</th><th>보유 중 세금 (−는 절세)</th><th>매도 시 세금</th><th>세후 이익</th><th>세후 ROI</th><th>세후 IRR</th></tr></thead><tbody>' +
      [o.p5, o.p10].map(function (p, i) { var t = p.tax;
        return '<tr><td>' + (i ? 10 : 5) + '년</td><td>' + money(p.profit) + '</td><td>' + money(t.totalTax - t.saleTax) + '</td><td>' + money(t.saleTax) + '</td><td class="' + sign(t.profit) + '">' + money(t.profit) + '</td><td>' + pct(t.roi, 1) + '</td><td>' + pct(t.irr, 1) + '</td></tr>'; }).join('') +
      '</tbody></table></div>' + taxNote(v);
    h += '<h3>민감도: 금리·공실에 따른 월 현금흐름</h3><div class="scroll"><table><thead><tr><th>금리 \\ 공실</th>' + o.sens.vacs.map(function (x) { return '<th>' + x + '%</th>'; }).join('') + '</tr></thead><tbody>' +
      o.sens.grid.map(function (row, i) { return '<tr><td>' + o.sens.rates[i].toFixed(2) + '%' + (i === 1 ? ' (현재)' : '') + '</td>' + row.map(function (c) { return '<td class="' + sign(c) + '">' + money(c) + '</td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table></div><p class="hint">5년 뒤 재계약 금리가 오르면 이 표의 아래 줄을 보세요.</p>';
    h += stepsHtml(o.steps);
    return h;
  }

  // ========== Case 2·3 공통: 컨벤셔널 vs MLI ==========
  function mliPoints(v) {
    var pts = v.aff + (v.aff20 && v.aff > 0 ? R.mli.bonus20yr || R.mli.affordability.bonus20yr : 0) + v.energy + v.access;
    var tier = pts >= 100 ? 100 : pts >= 70 ? 70 : pts >= 50 ? 50 : 0;
    return { pts: pts, tier: tier };
  }
  function appFee(units) {
    var a = R.mli.appFee;
    return Math.min(a.cap, Math.min(units, 100) * a.first100 + Math.max(0, units - 100) * a.after);
  }
  // opt: {name, value(LTV 기준가치), ltvPct, rate, variable, amort, dscr, noi, insured, table, discount, premOverride}
  function financeOption(opt) {
    var rm = RF.monthlyRate(opt.rate, opt.variable), n = opt.amort * 12, r = { rm: rm, n: n };
    if (opt.noi <= 0) { r.base = 0; r.total = 0; r.premium = 0; r.premiumRate = 0; r.ltvLoan = opt.value * opt.ltvPct / 100; r.dsLoan = 0; r.binding = 'DSCR'; }
    else if (opt.insured) {
      var q = RF.insuredMaxLoan({ value: opt.value, ltvPct: opt.ltvPct, noi: opt.noi, dscr: opt.dscr, rm: rm, n: n, table: opt.table,
        amortYears: opt.amort, surchargePer5: R.premium.surchargePer5, discountPct: opt.discount, premiumOverride: opt.premOverride });
      if (!q) return null;
      r.base = q.base; r.premium = q.premium; r.premiumRate = q.premiumRate; r.total = q.total; r.ltvLoan = q.ltvLoan; r.dsLoan = q.dsLoanTotal; r.binding = q.binding;
    } else {
      r.ltvLoan = opt.value * opt.ltvPct / 100; r.dsLoan = RF.pv(opt.noi / opt.dscr / 12, rm, n);
      r.base = Math.min(r.ltvLoan, r.dsLoan); r.total = r.base; r.premium = 0; r.premiumRate = 0;
      r.binding = r.dsLoan < r.ltvLoan ? 'DSCR' : 'LTV';
    }
    r.pmt = RF.pmt(r.total, rm, n); r.ds = r.pmt * 12;
    r.dscr = r.ds > 0 ? opt.noi / r.ds : null;
    r.ltvActual = opt.value > 0 ? r.base / opt.value : 0;
    return r;
  }
  function compareTable(o, ltvWord) {
    var A = o.conv, B = o.mli, C = o.std, rows = [];
    function badge(x) { return x.binding === 'DSCR' ? '<span class="badge dscr">DSCR 제한</span>' : '<span class="badge ltv">' + ltvWord + ' 제한</span>'; }
    function nw(x) { return (o.v.netWorth >= x.nwReq ? '<span class="badge ok">충족</span>' : '<span class="badge no">부족</span>') + '<br><small>필요 ' + money(x.nwReq) + (x.insured ? ' (CMHC 25%, 최소 $100k)' : ' (업계 관행 ' + o.v.convNwPct + '%)') + '</small>'; }
    function liq(x) {
      var b = x.postLiq < 0 ? '<span class="badge no">자기자본 부족</span>' : x.liqReq > 0 ? (x.postLiq >= x.liqReq ? '<span class="badge ok">충족</span>' : '<span class="badge no">부족</span>') : '';
      return money(x.postLiq) + ' ' + b + '<br><small>' + (x.postLiq < 0 ? '유동자산이 필요 자기자본보다 ' + money(-x.postLiq) + ' 모자람' : x.liqReq > 0 ? '필요 ' + money(x.liqReq) + ' (업계 관행 ' + o.v.convLiqPct + '%)' : 'CMHC 공개 기준 없음 · 렌더 재량') + '</small>';
    }
    var cols = o.v.sOn ? [A, C, B] : [A, B];
    function row(label, f) { rows.push('<tr><td>' + label + '</td>' + cols.map(function (x) { return '<td>' + (x ? f(x) : '—') + '</td>'; }).join('') + '</tr>'); }
    row(ltvWord + ' / 상각 / 금리', function (x) { return x.ltvPct + '% / ' + x.amort + '년 / ' + x.rate.toFixed(2) + '%'; });
    row('심사 NOI (연)', function (x) { return money(x.noi); });
    row(ltvWord + ' 기준 한도', function (x) { return money(x.f.ltvLoan); });
    row('DSCR 기준 한도', function (x) { return money(x.f.dsLoan) + '<br><small>NOI ÷ ' + x.dscrMin.toFixed(2) + ' 으로 갚을 수 있는 금액' + (x.dscrNote ? '<br>DSCR ' + x.dscrNote : '') + '</small>'; });
    row('<b>최대 대출 (기본)</b>', function (x) { return '<b>' + money(x.f.base) + '</b> ' + badge(x.f); });
    row('CMHC 보험료 (대출에 합산)', function (x) { return x.insured ? money(x.f.premium) + '<br><small>' + x.f.premiumRate.toFixed(3) + '%</small>' : '없음'; });
    row('총 대출', function (x) { return money(x.f.total); });
    row('렌더·브로커·CMHC 수수료', function (x) { return money(x.fees) + '<br><small>렌더 ' + x.lenderFee + '% + 브로커 ' + o.v.brokerFee + '%' + (x.insured ? ' + CMHC 신청' : '') + '</small>'; });
    row('월 상환액', function (x) { return money(x.f.pmt); });
    row('실제 DSCR', function (x) { return times(x.f.dscr) + ' ' + (x.f.dscr >= x.dscrMin - 1e-6 ? '<span class="badge ok">통과</span>' : '<span class="badge no">미달</span>'); });
    row('<b>필요 자기자본</b>', function (x) { return '<b>' + money(x.equity) + '</b>'; });
    row('월 현금흐름 (1년차)', function (x) { return '<span class="' + sign(x.cf) + '">' + money(x.cf / 12) + '</span>'; });
    row('Cash-on-cash (1년차)', function (x) { return pct(x.coc); });
    row('차입자 순자산 요건', nw);
    row('클로징 후 유동자산', liq);
    row('5년 총 이익 / ROI', function (x) { return money(x.p5.profit) + '<br><small>ROI ' + pct(x.p5.roi, 1) + ' · IRR ' + pct(x.p5.irr, 1) + '</small>'; });
    row('10년 총 이익 / ROI', function (x) { return money(x.p10.profit) + '<br><small>ROI ' + pct(x.p10.roi, 1) + ' · IRR ' + pct(x.p10.irr, 1) + '</small>'; });
    row('<b>세금 1년차 (' + ownerWord(o.v) + ')</b>', function (x) { var t = x.p10.tax.rows[0].tax; return t < 0 ? '절세 ' + money(-t) : money(t); });
    row('세후 월 현금흐름 (1년차)', function (x) { var c = x.p10.tax.rows[0].cfAT; return '<span class="' + sign(c) + '">' + money(c / 12) + '</span>'; });
    row('세후 5년 이익 / IRR', function (x) { var t = x.p5.tax; return money(t.profit) + '<br><small>ROI ' + pct(t.roi, 1) + ' · IRR ' + pct(t.irr, 1) + '</small>'; });
    row('<b>세후 10년 이익 / IRR</b>', function (x) { var t = x.p10.tax; return '<b>' + money(t.profit) + '</b><br><small>ROI ' + pct(t.roi, 1) + ' · IRR ' + pct(t.irr, 1) + ' · 매도 시 세금 ' + money(t.saleTax) + '</small>'; });
    var cn = '<p class="hint"><b>순자산·유동자산 기준:</b> CMHC가 공개한 것은 순자산 대출의 25%(최소 $100,000)뿐입니다. 컨벤셔널의 순자산 ' + o.v.convNwPct + '%·클로징 후 유동자산 ' + o.v.convLiqPct + '%는 업계 관행이고 렌더마다 다릅니다. 캐나다 커머셜 대출은 대부분 개인 보증이 붙어 보증인의 자산도 함께 봅니다 (OSFI 커머셜 부동산 대출 지침).</p>';
    return '<div class="scroll"><table><thead><tr><th>항목</th><th>컨벤셔널</th>' + (o.v.sOn ? '<th>CMHC 일반 보험</th>' : '') + '<th>MLI Select' + (B ? ' (' + o.mp.tier + '점 등급)' : '') + '</th></tr></thead><tbody>' + rows.join('') + '</tbody></table></div>' + cn + taxNote(o.v);
  }
  function compareCharts(o) {
    var A = o.conv, B = o.mli, C = o.std, H = o.v.hold, labels = [];
    for (var t = 0; t <= H; t++) labels.push(t + '년');
    function series(x) {
      var p = H === 10 ? x.p10 : x.p5;
      return [0].concat(p.years.map(function (y) { return y.cumCF; }));
    }
    function roiSeries(x) {
      var p = H === 10 ? x.p10 : x.p5;
      return [0].concat(p.years.map(function (y) { return x.equity > 0 ? y.totalReturn / x.equity * 100 : 0; }));
    }
    var s = [{ name: '컨벤셔널', color: '#14161F', data: series(A) }], s2 = [{ name: '컨벤셔널', color: '#14161F', data: roiSeries(A) }];
    if (C) { s.push({ name: 'CMHC 일반', color: '#B07A2A', data: series(C) }); s2.push({ name: 'CMHC 일반', color: '#B07A2A', data: roiSeries(C) }); }
    if (B) { s.push({ name: 'MLI Select', color: '#324CA8', data: series(B) }); s2.push({ name: 'MLI Select', color: '#324CA8', data: roiSeries(B) }); }
    var h = '<h3>누적 현금흐름 비교</h3>' + lineChart(s, labels, function (v) { return Math.abs(v) >= 1e6 ? '$' + (v / 1e6).toFixed(1) + 'M' : '$' + Math.round(v / 1000) + 'k'; });
    h += '<h3>투입 자기자본 대비 누적 수익률 (세전, 매도 전, 원금상환·가치상승 포함)</h3>' + lineChart(s2, labels, function (v) { return v.toFixed(0) + '%'; });
    if (B) {
      var pa = H === 10 ? A.p10 : A.p5, pb = H === 10 ? B.p10 : B.p5, cross = null;
      for (var i = 0; i < H; i++) if (pb.years[i].cumCF >= pa.years[i].cumCF) { cross = i + 1; break; }
      h += '<div class="info"><p><b>현금흐름 손익분기:</b> ' + (cross ? 'MLI Select의 누적 현금흐름이 ' + cross + '년차에 컨벤셔널을 앞섭니다.' :
        H + '년 안에 MLI Select의 누적 현금흐름이 컨벤셔널을 앞서지 못합니다 (대출이 커서 상환액이 크거나, 저렴 임대료 손실이 큼).') +
        '</p><p>MLI Select는 보험료와 저렴 임대료 손실이 있지만, 자기자본이 적게 들어 같은 돈으로 수익률이 높아지는 구조입니다. 두 그래프를 함께 보세요.</p></div>';
    }
    return h;
  }
  function optionSteps(S, label, x, ltvWord, o2v) {
    S.push([label]);
    if (!x) { S.push(['MLI Select', '점수 50점 미만', '대상 아님']); return; }
    S.push(['월 유효이자율', x.variable ? '연이율 ÷ 12' : '(1 + ' + x.rate + '%/2)^(1/6) − 1', (x.f.rm * 100).toFixed(5) + '%']);
    S.push([ltvWord + ' 기준 한도', '기준가치 × ' + x.ltvPct + '%', money(x.f.ltvLoan)]);
    if (x.dscrNote) S.push(['최소 DSCR', x.dscrNote, x.dscrMin.toFixed(2)]);
    S.push(['DSCR 기준 월 상환 한도', 'NOI ÷ ' + x.dscrMin.toFixed(2) + ' ÷ 12', money(x.noi / x.dscrMin / 12, 2)]);
    S.push(['DSCR 기준 대출 한도', '월 상환 한도 × (1 − (1+r)^−n) ÷ r, n=' + x.f.n + (x.insured ? ' (보험료 포함 총대출 기준)' : ''), money(x.f.dsLoan)]);
    if (x.insured) {
      S.push(['보험료율', '기본율(LTV ' + (x.f.ltvActual * 100).toFixed(1) + '% 구간) + 상각 할증 ' + RF.amortSurcharge(x.amort, R.premium.surchargePer5).toFixed(2) + '%, × (1 − 할인 ' + x.discount + '%)', x.f.premiumRate.toFixed(3) + '%']);
      S.push(['기본 대출', 'min(' + ltvWord + ' 한도, DSCR 한도 ÷ (1+보험료율))', money(x.f.base) + ' (' + (x.f.binding === 'DSCR' ? 'DSCR' : ltvWord) + ' 제한)']);
      S.push(['보험료', '기본 대출 × 보험료율 (대출에 합산)', money(x.f.premium)]);
    } else {
      S.push(['최대 대출', 'min(' + ltvWord + ' 한도, DSCR 한도)', money(x.f.base) + ' (' + (x.f.binding === 'DSCR' ? 'DSCR' : ltvWord) + ' 제한)']);
    }
    S.push(['월 상환액', '총 대출 × r(1+r)^n ÷ ((1+r)^n − 1)', money(x.f.pmt, 2)]);
    S.push(['수수료', '기본 대출 × (렌더 ' + x.lenderFee + '% + 브로커 ' + o2v.brokerFee + '%)' + (x.insured ? ' + CMHC 신청 수수료' : ''), money(x.fees)]);
    S.push(['필요 자기자본', x.equityFormula, money(x.equity)]);
    S.push(['연 현금흐름', 'NOI − 월 상환액×12', money(x.cf)]);
    S.push(['Cash-on-cash', '연 현금흐름 ÷ 필요 자기자본', pct(x.coc)]);
    S.push(x.insured ? ['순자산 요건 (CMHC)', 'max(총 대출 × 25%, $100,000)', money(x.nwReq)] : ['순자산 요건 (업계 관행)', '총 대출 × ' + o2v.convNwPct + '%', money(x.nwReq)]);
    S.push(['클로징 후 유동자산', '유동자산 ' + money(o2v.liquid) + ' − 필요 자기자본', money(x.postLiq)]);
    if (x.liqReq > 0) S.push(['유동자산 기준 (업계 관행)', '총 대출 × ' + o2v.convLiqPct + '%', money(x.liqReq)]);
    var p = x.p10, l = p.years[9];
    S.push(['10년 후 가치', '기준가치 × (1+가치상승률)^10', money(l.value)]);
    S.push(['10년 총 이익', '누적 현금흐름 + (가치 − 매도비용 − 잔액) − 자기자본', money(p.profit)]);
  }
  function projectOpt(x, value0, basis, v) {
    var base = { equity0: x.equity, value0: value0, basis: basis, loan: x.f.total, payment: x.f.pmt, rm: x.f.rm,
      egi0: x.egi, opex0: x.opex, rentG: v.rentG, expG: v.expG, apprG: v.apprG, sellPct: v.sellPct, tax: x.tx };
    x.p5 = RF.project(Object.assign({ hold: 5 }, base)); x.p10 = RF.project(Object.assign({ hold: 10 }, base));
  }

  // ========== Case 2: 기존 건물 ==========
  function calcEx(v) {
    var o = { v: v, steps: [] }, S = o.steps;
    v.units = Math.max(5, Math.round(v.units));
    o.value = v.lendValue > 0 ? v.lendValue : v.price + v.capex;
    o.basis = v.price + v.capex;
    o.ptt = RF.ptt(v.price, { pbrExempt: v.pbr });
    o.dd = v.appraisalC + v.esa + v.bca + v.audit + v.legalC;
    var rent = v.rentBasis === 'cur' ? v.curRent : v.newRent;
    o.gsr = v.units * rent * 12;
    o.mp = mliPoints(v);
    var tier = R.mli.tiers[o.mp.tier];
    o.affShare = o.mp.tier && v.aff ? R.mli.affordability.existing[v.aff] / 100 : 0;
    function ops(gsr) { var egi = gsr * (1 - v.vac / 100), opex = egi * v.expRatio / 100 + v.reserve * v.units; return { egi: egi, opex: opex, noi: egi - opex }; }
    var c = ops(o.gsr);
    o.conv = { insured: false, lenderFee: v.cFee, ltvPct: v.cLtv, rate: v.cRate, variable: v.cType === 'variable', amort: v.cAmort, dscrMin: v.cDscr, egi: c.egi, opex: c.opex, noi: c.noi };
    o.conv.f = financeOption({ value: o.value, ltvPct: v.cLtv, rate: v.cRate, variable: o.conv.variable, amort: v.cAmort, dscr: v.cDscr, noi: c.noi });
    finishOpt(o.conv, o, v, 0);
    if (v.sOn) {
      var sl = Math.min(v.sLtv, 85);
      o.std = { insured: true, lenderFee: v.sFee, ltvPct: sl, rate: v.sRate, variable: v.sType === 'variable', amort: v.sAmort, dscrMin: stdDscr(v), dscrNote: stdDscrNote(v), discount: 0, egi: c.egi, opex: c.opex, noi: c.noi };
      o.std.f = financeOption({ value: o.value, ltvPct: sl, rate: v.sRate, variable: o.std.variable, amort: v.sAmort, dscr: stdDscr(v), noi: c.noi, insured: true,
        table: R.premium.other, discount: 0, premOverride: 0 });
      if (o.std.f) finishOpt(o.std, o, v, appFee(v.units)); else o.std = null;
    }
    if (tier) {
      o.mliLoss = o.gsr * o.affShare * v.gapPct / 100;
      var m = ops(o.gsr - o.mliLoss);
      var amort = v.mAmort > 0 ? Math.min(v.mAmort, tier.amort) : tier.amort, ltv = v.mLtv > 0 ? Math.min(v.mLtv, tier.ltvExisting) : tier.ltvExisting;
      o.mli = { insured: true, lenderFee: v.mFee, ltvPct: ltv, rate: v.mRate, variable: v.mType === 'variable', amort: amort, dscrMin: v.mDscr, discount: tier.discount, egi: m.egi, opex: m.opex, noi: m.noi };
      o.mli.f = financeOption({ value: o.value, ltvPct: ltv, rate: v.mRate, variable: o.mli.variable, amort: amort, dscr: v.mDscr, noi: m.noi, insured: true,
        table: R.premium.other, discount: tier.discount, premOverride: v.premOverride });
      if (o.mli.f) finishOpt(o.mli, o, v, appFee(v.units)); else o.mli = null;
    }
    [o.conv, o.std, o.mli].forEach(function (x) { if (x) {
      x.equityFormula = '매입가 + 레노 + 실사비 + PTT + 수수료 − 기본 대출';
      var acq = v.price + o.ptt.total + o.dd;
      x.tx = taxParams(v, acq + v.capex, acq * v.bldgPct / 100 + v.capex, x.fees + x.f.premium);
      x.tx.acbLabel = '매입가 + PTT + 실사·법률비 + 레노 비용';
      x.tx.depLabel = '(매입가 + PTT + 실사비) × 건물 비율 ' + v.bldgPct + '% + 레노 비용';
      projectOpt(x, o.value, o.basis, v); } });
    o.nwReqLabel = true;
    S.push(['1. 공통']);
    S.push(['렌더 인정 가치', v.lendValue > 0 ? '직접 입력' : '매입가 + 레노 비용', money(o.value)]);
    S.push(['PTT', v.pbr ? '목적형 임대주택 면제' : '1% / 2% / 3% / 주거용 $3M 초과 +2%', money(o.ptt.total)]);
    S.push(['3자 실사·법률비', '감정 + ESA + BCA + 에너지 감사 + 법률', money(o.dd)]);
    S.push(['총 임대수입 (GSR)', v.units + '유닛 × ' + money(rent) + ' × 12', money(o.gsr)]);
    S.push(['컨벤셔널 NOI', 'GSR×(1−공실 ' + v.vac + '%) × (1−운영비율 ' + v.expRatio + '%) − 적립금×유닛', money(o.conv.noi)]);
    if (o.mli) {
      S.push(['MLI 점수', '저렴 임대 ' + v.aff + (v.aff20 && v.aff ? ' + 20년 약정 30' : '') + ' + 에너지 ' + v.energy + ' + 접근성 ' + v.access, o.mp.pts + '점 → ' + o.mp.tier + '점 등급']);
      S.push(['저렴 임대료 손실', 'GSR × 유닛 비율 ' + (o.affShare * 100) + '% × 할인폭 ' + v.gapPct + '%', money(-o.mliLoss)]);
      S.push(['MLI NOI', '(GSR − 손실) 기준 같은 계산', money(o.mli.noi)]);
    }
    optionSteps(S, '2. 컨벤셔널', o.conv, 'LTV', v);
    if (o.std) optionSteps(S, '2-1. CMHC 일반 보험', o.std, 'LTV', v);
    optionSteps(S, '3. MLI Select', o.mli, 'LTV', v);
    taxSteps(S, '4. 세후 (컨벤셔널, 10년)', o.conv.tx, o.conv.p10, v);
    if (o.mli) taxSteps(S, '5. 세후 (MLI Select, 10년)', o.mli.tx, o.mli.p10, v);
    return o;
  }
  // CMHC 일반 보험 최소 DSCR (업계 자료·2017 CMHC 안내 기준, 공식 확인 필요)
  function stdDscrAuto(v) {
    if (Math.round(v.units) <= 6) return v.sPurpose === 'refi' ? 1.20 : 1.10;
    return v.sTerm >= 10 ? 1.20 : 1.30;
  }
  function stdDscr(v) { return v.sDscr > 0 ? v.sDscr : stdDscrAuto(v); }
  function stdDscrNote(v) {
    return v.sDscr > 0 ? '직접 입력' : '자동: ' + (Math.round(v.units) <= 6 ? '5~6유닛 ' + (v.sPurpose === 'refi' ? '재융자' : '매입') : '7유닛 이상 · 만기 ' + (v.sTerm >= 10 ? '10년 이상' : '10년 미만')) + ' (CMHC 확인 필요)';
  }
  function finishOpt(x, o, v, cmhcFee) {
    x.fees = x.f.base * (x.lenderFee + v.brokerFee) / 100 + cmhcFee;
    var cost = o.basis + (o.ptt ? o.ptt.total : 0) + (o.dd || 0) + (o.extraCost || 0);
    if (x.costAdd) cost += x.costAdd;
    x.equity = cost + x.fees - x.f.base;
    x.cf = x.noi - x.f.ds; x.coc = x.equity > 0 ? x.cf / x.equity : null;
    x.nwReq = x.insured ? Math.max(x.f.total * R.mli.netWorth.pct / 100, R.mli.netWorth.min) : x.f.total * v.convNwPct / 100;
    x.liqReq = x.insured ? 0 : x.f.total * v.convLiqPct / 100;
    x.postLiq = v.liquid - x.equity;
  }
  function renderEx(o) {
    var v = o.v, h = '', A = o.conv, B = o.mli;
    var C = o.std, best = [A, C, B].filter(Boolean).reduce(function (m, x) { return x.coc > m.coc ? x : m; });
    h += '<div class="kpis">' + kpi('컨벤셔널 월 현금흐름', money(A.cf / 12), sign(A.cf), true) + kpi('MLI 월 현금흐름', B ? money(B.cf / 12) : '대상 아님', B ? sign(B.cf) : '', true) +
      kpi('Cash-on-cash 가장 높은 쪽', (best === B ? 'MLI ' : best === C ? 'CMHC 일반 ' : '컨벤셔널 ') + pct(best.coc, 1)) +
      kpi('컨벤셔널 자기자본', money(A.equity)) + kpi('MLI 자기자본', B ? money(B.equity) : '—') + kpi('Cap rate (컨벤셔널 NOI)', pct(A.noi / o.value)) + '</div>';
    h += '<div class="info"><p><b>MLI Select 점수:</b> ' + o.mp.pts + '점 → ' + (o.mp.tier ? o.mp.tier + '점 등급 (보험료 ' + R.mli.tiers[o.mp.tier].discount + '% 할인, 최대 LTV ' + R.mli.tiers[o.mp.tier].ltvExisting + '%, ' + R.mli.tiers[o.mp.tier].amort + '년)' : '50점 미만이라 MLI Select 대상이 아닙니다') + '</p>' +
      (B ? '<p>저렴 임대료 손실: 연 ' + money(o.mliLoss) + ' (유닛의 ' + (o.affShare * 100) + '%를 시장보다 ' + v.gapPct + '% 낮게)</p>' : '') + '</div>';
    h += '<h3>대출 구조 나란히 비교 (컨벤셔널' + (v.sOn ? ' · CMHC 일반' : '') + ' · MLI Select)</h3>' + compareTable(o, 'LTV');
    if (v.closeDays < 90) h += '<div class="warn"><p><b>클로징까지 ' + v.closeDays + '일:</b> CMHC 심사(감정·ESA·BCA 포함)는 보통 몇 달 걸립니다. 클로징이 촉박하면 컨벤셔널 또는 브리지 대출로 먼저 매입하고, 레노·임대 안정화 뒤 MLI Select로 리파이낸스하는 전략을 검토하세요. 리파이낸스 때는 감정가·안정화 NOI 기준으로 다시 심사합니다.</p></div>';
    if (v.pbr) h += '<div class="warn">PTT 목적형 임대주택 면제는 새로 지어 처음 임대용으로 넘기는 건물(재매각 아님)에만 해당합니다. 기존 건물 매입이면 끄고 계산하세요.</div>';
    if (v.rentBasis === 'new') h += '<p class="hint">개보수 후 임대료로 심사하면 렌더는 보통 안정화(임대 완료) 전까지 한도를 줄이거나 홀드백을 둡니다. 기존 세입자 임대료는 연 인상 상한(2026년 2.3%) 때문에 바로 올릴 수 없습니다.</p>';
    h += compareCharts(o);
    h += stepsHtml(o.steps);
    return h;
  }

  // ========== Case 3: 신축 ==========
  function calcNb(v) {
    var o = { v: v, steps: [] }, S = o.steps;
    v.units = Math.max(5, Math.round(v.units));
    o.mp = mliPoints(v);
    var tier = R.mli.tiers[o.mp.tier];
    function cost(extraPct) {
      var hard = v.sqft * v.hardPsf * (1 + extraPct / 100), soft = hard * v.softPct / 100, cont = (hard + soft) * v.contPct / 100;
      var pre = v.land + hard + soft + cont + v.legalC;
      var interest = pre * v.cLtcC / 100 * v.cRateC / 100 * v.months / 12 * v.drawPct / 100;
      return { hard: hard, soft: soft, cont: cont, pre: pre, interest: interest, tpc: pre + interest };
    }
    o.ptt = RF.ptt(v.land);
    o.gsr = v.units * v.rent * 12;
    function ops(gsr) { var egi = gsr * (1 - v.vac / 100), opex = egi * v.expRatio / 100 + v.reserve * v.units; return { egi: egi, opex: opex, noi: egi - opex }; }
    var cc = cost(0), c = ops(o.gsr);
    o.costConv = cc;
    o.valueConv = c.noi / (v.exitCap / 100);
    o.conv = { insured: false, lenderFee: v.cFee, ltvPct: v.cLtv, rate: v.cRate, variable: v.cType === 'variable', amort: v.cAmort, dscrMin: v.cDscr, egi: c.egi, opex: c.opex, noi: c.noi,
      tpc: cc.tpc, value: o.valueConv };
    o.conv.f = financeOption({ value: Math.min(cc.tpc, o.valueConv), ltvPct: v.cLtv, rate: v.cRate, variable: o.conv.variable, amort: v.cAmort, dscr: v.cDscr, noi: c.noi });
    o.basis = cc.tpc; finishNb(o.conv, o, v, 0);
    if (v.sOn) {
      var sl = Math.min(v.sLtv, 85);
      o.std = { insured: true, lenderFee: v.sFee, ltvPct: sl, rate: v.sRate, variable: v.sType === 'variable', amort: v.sAmort, dscrMin: stdDscr(v), dscrNote: stdDscrNote(v), discount: 0, egi: c.egi, opex: c.opex, noi: c.noi, tpc: cc.tpc, value: o.valueConv };
      o.std.f = financeOption({ value: Math.min(cc.tpc, o.valueConv), ltvPct: sl, rate: v.sRate, variable: o.std.variable, amort: v.sAmort, dscr: stdDscr(v), noi: c.noi, insured: true,
        table: R.premium.construction, discount: 0, premOverride: 0 });
      if (o.std.f) finishNb(o.std, o, v, appFee(v.units)); else o.std = null;
    }
    if (tier) {
      o.affShare = v.aff ? R.mli.affordability.newBuild[v.aff] / 100 : 0;
      o.mliLoss = o.gsr * o.affShare * v.gapPct / 100;
      var m = ops(o.gsr - o.mliLoss), cm = cost(v.energy ? v.energyCost : 0);
      o.costMli = cm;
      var amort = v.mAmort > 0 ? Math.min(v.mAmort, tier.amort) : tier.amort, ltc = v.mLtv > 0 ? Math.min(v.mLtv, tier.ltcNew) : tier.ltcNew;
      var val = m.noi / (v.exitCap / 100);
      o.mli = { insured: true, lenderFee: v.mFee, ltvPct: ltc, rate: v.mRate, variable: v.mType === 'variable', amort: amort, dscrMin: v.mDscr, discount: tier.discount, egi: m.egi, opex: m.opex, noi: m.noi, tpc: cm.tpc, value: val };
      o.mli.f = financeOption({ value: Math.min(cm.tpc, val), ltvPct: ltc, rate: v.mRate, variable: o.mli.variable, amort: amort, dscr: v.mDscr, noi: m.noi, insured: true,
        table: R.premium.construction, discount: tier.discount, premOverride: v.premOverride });
      if (o.mli.f) finishNb(o.mli, o, v, appFee(v.units)); else o.mli = null;
    }
    [o.conv, o.std, o.mli].forEach(function (x) { if (x) {
      x.equityFormula = '총사업비 + 토지 PTT + 수수료' + (x.gst ? ' + GST' : '') + ' − 기본 대출';
      var bshare = (x.tpc - v.land) / x.tpc;
      x.tx = taxParams(v, x.tpc + o.ptt.total + x.gst, (x.tpc - v.land) + x.gst * bshare, x.fees + x.f.premium);
      x.tx.acbLabel = '총사업비 + 토지 PTT' + (x.gst ? ' + GST' : '');
      x.tx.depLabel = '총사업비 − 토지 (공사 중 이자·간접비는 건물 원가에 포함)' + (x.gst ? ' + GST 중 건물 몫' : '');
      projectOpt(x, x.value, x.tpc, v); } });
    S.push(['1. 총사업비 (컨벤셔널 기준)']);
    S.push(['직접 공사비', v.sqft.toLocaleString() + ' sq.ft × $' + v.hardPsf, money(cc.hard)]);
    S.push(['간접비', '직접 공사비 × ' + v.softPct + '%', money(cc.soft)]);
    S.push(['예비비', '(직접 + 간접) × ' + v.contPct + '%', money(cc.cont)]);
    S.push(['공사 중 이자 (추정)', '(토지+공사비+법률) × ' + v.cLtcC + '% × ' + v.cRateC + '% × ' + v.months + '/12 × 평균 인출 ' + v.drawPct + '%', money(cc.interest)]);
    S.push(['총사업비 (TPC)', '토지 + 직접 + 간접 + 예비비 + 법률 + 이자', money(cc.tpc)]);
    S.push(['토지 PTT', '토지 매입가 기준 (목적형 임대 면제는 완공 건물 이전에만 해당)', money(o.ptt.total)]);
    S.push(['2. 완공 후 가치']);
    S.push(['NOI', v.units + '유닛 × ' + money(v.rent) + ' × 12 × (1−공실) × (1−운영비율) − 적립금', money(c.noi)]);
    S.push(['완공 가치', 'NOI ÷ 출구 캡레이트 ' + v.exitCap + '%', money(o.valueConv)]);
    S.push(['Yield on Cost', 'NOI ÷ 총사업비', pct(c.noi / cc.tpc)]);
    S.push(['개발 이익', '완공 가치 − 총사업비', money(o.valueConv - cc.tpc)]);
    S.push(['대출 기준 금액', 'min(총사업비, 완공 가치)', money(Math.min(cc.tpc, o.valueConv))]);
    if (o.mli) {
      S.push(['MLI 점수', '저렴 임대 ' + v.aff + (v.aff20 && v.aff ? ' + 20년 약정 30' : '') + ' + 에너지 ' + v.energy + ' + 접근성 ' + v.access, o.mp.pts + '점 → ' + o.mp.tier + '점 등급']);
      S.push(['MLI 총사업비', '직접 공사비에 에너지 추가 ' + (v.energy ? v.energyCost : 0) + '% 반영', money(o.costMli.tpc)]);
      S.push(['저렴 임대료 손실', 'GSR × ' + (o.affShare * 100) + '% × ' + v.gapPct + '%', money(-o.mliLoss)]);
      S.push(['MLI 완공 가치', 'MLI NOI ÷ 캡레이트', money(o.mli.value)]);
    }
    optionSteps(S, '3. 컨벤셔널', o.conv, 'LTC', v);
    if (o.std) optionSteps(S, '3-1. CMHC 일반 보험', o.std, 'LTC', v);
    optionSteps(S, '4. MLI Select', o.mli, 'LTC', v);
    S.push(['GST (self-supply)', v.gstReb ? '신축 목적형 임대 100% 환급 적용 → 0' : '완공 가치(토지 포함) × ' + R.tax.gst + '% (임대 시작 때 납부, 환급 없음)', money(o.conv.gst)]);
    taxSteps(S, '5. 세후 (컨벤셔널, 10년)', o.conv.tx, o.conv.p10, v);
    if (o.mli) taxSteps(S, '6. 세후 (MLI Select, 10년)', o.mli.tx, o.mli.p10, v);
    return o;
  }
  function finishNb(x, o, v, cmhcFee) {
    x.fees = x.f.base * (x.lenderFee + v.brokerFee) / 100 + cmhcFee;
    x.gst = v.gstReb ? 0 : x.value * R.tax.gst / 100;
    x.equity = x.tpc + o.ptt.total + x.fees + x.gst - x.f.base;
    x.cf = x.noi - x.f.ds; x.coc = x.equity > 0 ? x.cf / x.equity : null;
    x.nwReq = x.insured ? Math.max(x.f.total * R.mli.netWorth.pct / 100, R.mli.netWorth.min) : x.f.total * v.convNwPct / 100;
    x.liqReq = x.insured ? 0 : x.f.total * v.convLiqPct / 100;
    x.postLiq = v.liquid - x.equity;
  }
  function renderNb(o) {
    var v = o.v, h = '', A = o.conv, B = o.mli, cc = o.costConv;
    h += '<div class="kpis">' + kpi('총사업비', money(cc.tpc), '', true) + kpi('완공 가치', money(o.valueConv), '', true) + kpi('개발 이익', money(o.valueConv - cc.tpc), sign(o.valueConv - cc.tpc), true) +
      kpi('Yield on Cost', pct(A.noi / cc.tpc)) + kpi('컨벤셔널 자기자본', money(A.equity)) + kpi('MLI 자기자본', B ? money(B.equity) : '—') + '</div>';
    var yoc = A.noi / cc.tpc, spread = yoc - v.exitCap / 100;
    h += '<div class="' + (spread < 0.0075 ? 'warn' : 'info') + '"><p><b>개발 마진:</b> Yield on Cost ' + pct(yoc) + ' − 출구 캡레이트 ' + v.exitCap.toFixed(2) + '% = ' + (spread * 100).toFixed(2) + '%p. ' +
      (spread < 0.0075 ? '1%p 안팎보다 낮으면 공사비 초과나 금리 상승에 버틸 여유가 작습니다. BC 신축 임대는 토지·공사비 때문에 이 값이 마이너스인 경우가 많아, 토지를 싸게 확보했거나 MLI Select·PTT 면제 같은 지원을 함께 써야 숫자가 맞는 경우가 많습니다.' : '보통 1~1.5%p 이상이면 여유가 있다고 봅니다.') + '</p></div>';
    h += '<div class="info"><p><b>MLI Select 점수:</b> ' + o.mp.pts + '점 → ' + (o.mp.tier ? o.mp.tier + '점 등급 (최대 LTC 95%, ' + R.mli.tiers[o.mp.tier].amort + '년, 보험료 ' + R.mli.tiers[o.mp.tier].discount + '% 할인)' : '50점 미만이라 MLI Select 대상이 아닙니다') + '</p>' +
      (B ? '<p>에너지 추가 공사비 반영 MLI 총사업비 ' + money(B.tpc) + ', 저렴 임대료 손실 연 ' + money(o.mliLoss) + '</p>' : '') + '</div>';
    h += '<h3>대출 구조 나란히 비교 (컨벤셔널' + (v.sOn ? ' · CMHC 일반' : '') + ' · MLI Select, 완공·텀론 전환 후)</h3>' + compareTable(o, 'LTC');
    if (!v.gstReb) h += '<div class="warn"><p><b>GST self-supply:</b> 직접 지어 임대하면 임대를 시작할 때 완공 가치(토지 포함)의 5% GST를 냅니다 (컨벤셔널 기준 ' + money(A.gst) + '). 목적형 임대 요건(4세대 이상, 90% 이상 장기임대 등)을 맞추면 100% 환급됩니다.</p></div>';
    else h += '<p class="hint">GST: 신축 목적형 임대주택 100% 환급을 받는다고 가정했습니다 (2023-09-14~2030 착공, 2035년까지 완공, 4세대 이상, 90% 이상 장기임대). 요건에 맞지 않으면 세금 칸의 체크를 끄세요.</p>';
    h += '<p class="hint">공사 중에는 이자만 내는 건설 대출을 쓰고, 완공·임대 안정화 뒤 텀론으로 바뀝니다. 수익률은 완공 시점부터 계산했으므로 공사 기간 동안 자기자본이 묶이는 기간만큼 실제 IRR은 더 낮습니다.</p>';
    h += compareCharts(o);
    h += stepsHtml(o.steps);
    return h;
  }

  // ---------- 요약 텍스트 (상담 요청용) ----------
  function summary(c, o) {
    var v = o.v, L = [];
    L.push('[모기지아재 렌탈 투자 타당성 시뮬레이션] ' + CASES[c].title);
    L.push('작성: ' + new Date().toISOString().slice(0, 10) + ' / ' + location.href.split('#')[0]);
    L.push('');
    L.push('■ 입력값');
    CASES[c].groups.forEach(function (g) { g[1].forEach(function (f) {
      var val = v[f[0]], o2 = f[3] || {};
      if (o2.sel) { var s = o2.sel.filter(function (x) { return String(x[0]) === String(val); })[0]; val = s ? s[1] : val; }
      if (o2.chk) val = val ? '예' : '아니오';
      L.push('- ' + f[1] + ': ' + (typeof val === 'number' ? val.toLocaleString('en-CA') : val));
    }); });
    L.push('');
    L.push('■ 결과');
    if (c === 'res') {
      L.push('- 총 필요 현금: ' + money(o.cash) + ' (PTT ' + money(o.ptt.total) + ')');
      L.push('- 월 상환액: ' + money(o.pmt) + ' / 월 현금흐름: ' + money(o.cf / 12));
      L.push('- Cap ' + pct(o.cap) + ' / CoC ' + pct(o.coc) + ' / DSCR ' + times(o.dscr));
      L.push('- 적격 금리 ' + o.qRate.toFixed(2) + '% 월 상환액 ' + money(o.qPmt));
      L.push('- ' + v.hold + '년 총 이익 ' + money(o.p.profit) + ' / ROI ' + pct(o.p.roi, 1) + ' / IRR ' + pct(o.p.irr, 1));
      L.push('- 세후(' + ownerWord(v) + ', 추정): 월 현금흐름 ' + money(o.p.tax.rows[0].cfAT / 12) + ' / ' + v.hold + '년 이익 ' + money(o.p.tax.profit) + ' / IRR ' + pct(o.p.tax.irr, 1));
    } else {
      [['컨벤셔널', o.conv]].concat(v.sOn ? [['CMHC 일반 보험', o.std]] : []).concat([['MLI Select', o.mli]]).forEach(function (p) {
        var x = p[1];
        if (!x) { L.push('- ' + p[0] + ': ' + (p[0] === 'MLI Select' ? '대상 아님 (점수 ' + o.mp.pts + ')' : '계산 불가')); return; }
        L.push('- ' + p[0] + ': 대출 ' + money(x.f.total) + ' (' + (x.f.binding === 'DSCR' ? 'DSCR' : 'LTV/LTC') + ' 제한), 자기자본 ' + money(x.equity) +
          ', 월 현금흐름 ' + money(x.cf / 12) + ', DSCR ' + times(x.f.dscr) + ', 10년 ROI ' + pct(x.p10.roi, 1) +
          ', 세후(' + ownerWord(v) + ') 10년 이익 ' + money(x.p10.tax.profit) + ' IRR ' + pct(x.p10.tax.irr, 1));
      });
      if (c === 'nb') L.push('- 총사업비 ' + money(o.costConv.tpc) + ' / 완공 가치 ' + money(o.valueConv));
    }
    L.push('');
    L.push('※ 참고용 추정치입니다. 실제 승인·금리·보험료는 렌더·CMHC 심사와 감정평가로 정해집니다.');
    return L.join('\n');
  }

  var last = {};
  function run(c) {
    var ow = $('#' + c + '-owner');
    document.querySelectorAll('#rf-form-' + c + ' [data-show], #rf-form-' + c + ' [data-showchk]').forEach(function (el) {
      var s = el.getAttribute('data-show'), k = el.getAttribute('data-showchk'), kb = k && $('#' + c + '-' + k);
      el.hidden = !!((s && ow && s !== ow.value) || (k && !(kb && kb.checked)));
    });
    var sdo = $('#' + c + '-sDscr-out');
    if (sdo) {
      var vv = { units: +($('#' + c + '-units') || {}).value || 0, sTerm: +($('#' + c + '-sTerm') || {}).value, sPurpose: ($('#' + c + '-sPurpose') || {}).value, sDscr: +($('#' + c + '-sDscr') || {}).value || 0 };
      sdo.textContent = '→ 적용 DSCR ' + stdDscr(vv).toFixed(2) + ' (' + stdDscrNote(vv) + ')';
    }
    ['income', 'income2'].forEach(function (k) {
      var io = $('#' + c + '-' + k + '-out'), iv = $('#' + c + '-' + k);
      if (io && iv) io.textContent = '→ 지금 한계세율 ' + RF.margAt(+iv.value || 0, R.tax.brackets).toFixed(2) + '% (임대소득이 더해지면 올라갈 수 있음)';
    });
    var v = read(c), o = c === 'res' ? calcRes(v) : c === 'ex' ? calcEx(v) : calcNb(v);
    last[c] = o;
    var html = c === 'res' ? renderRes(o) : c === 'ex' ? renderEx(o) : renderNb(o);
    var addr = ['jb', 'mortgageajae.ca'].join('@');
    html += '<div class="rf-cta"><button type="button" class="p" data-act="mail">이 결과로 사전 타당성 검토 요청하기</button><button type="button" class="s" data-act="copy">결과를 텍스트로 복사</button></div><p class="toast" id="rf-toast-' + c + '" aria-live="polite"></p>';
    var out = $('#rf-out-' + c);
    var open = out.querySelector('details.steps') && out.querySelector('details.steps').open;
    out.innerHTML = html;
    if (open) out.querySelector('details.steps').open = true;
    out.querySelector('[data-act=mail]').onclick = function () {
      var body = summary(c, last[c]);
      copy(body, c, '메일 앱을 엽니다. 본문이 비어 있으면 클립보드에 복사된 내용을 붙여 넣어 주세요.');
      var b = body;
      location.href = 'mailto:' + addr + '?subject=' + encodeURIComponent('[사전 타당성 검토 요청] ' + CASES[c].title) + '&body=' + encodeURIComponent(b);
    };
    out.querySelector('[data-act=copy]').onclick = function () { copy(summary(c, last[c]), c, '복사했습니다. 상담 신청이나 메일에 붙여 넣으세요.'); };
  }
  function copy(text, c, msg) {
    var done = function () { var t = $('#rf-toast-' + c); if (t) t.textContent = msg; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback); else fallback();
    function fallback() { var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) { /* 무시 */ } ta.remove(); }
  }

  // ---------- 탭 ----------
  function show(c) {
    ['res', 'ex', 'nb'].forEach(function (k) {
      $('#rf-tab-' + k).setAttribute('aria-selected', k === c ? 'true' : 'false');
      $('#rf-panel-' + k).hidden = k !== c;
    });
    if (location.hash !== '#' + c) history.replaceState(null, '', '#' + c);
  }
  function init() {
    if (!RF || !R) return;
    ['res', 'ex', 'nb'].forEach(function (c) { buildForm(c); run(c); $('#rf-tab-' + c).onclick = function () { show(c); }; });
    var h = location.hash.slice(1);
    show(CASES[h] ? h : 'res');
    window.addEventListener('hashchange', function () { var k = location.hash.slice(1); if (CASES[k]) show(k); });
    var src = $('#rf-sources');
    if (src) src.innerHTML = R.sources.map(function (s) { return '<li><a href="' + s[1] + '" target="_blank" rel="noopener">' + esc(s[0]) + '</a></li>'; }).join('');
  }
  window.RF_APP = { calcRes: calcRes, calcEx: calcEx, calcNb: calcNb, read: read, CASES: CASES };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
