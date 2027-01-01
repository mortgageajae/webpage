/* 자동 생성: tools/build_rental_en.py 가 app.js 를 영어로 바꾼 파일. 직접 고치지 말 것. */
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
      title: 'Residential rental (condo, 1–4 units)',
      groups: [
        ['Purchase', [
          ['price', 'Purchase price ($)', 663600, { step: 5000, hint: 'GVR apartment benchmark $663,600 (2026-11)' }],
          ['units', 'Units', 1, { sel: [[1, '1 (condo or house)'], [2, '2 units'], [3, '3 units'], [4, '4 units']] }],
          ['dpPct', 'Down payment (%)', 20, { step: 1, hint: 'At least 20% for investment properties' }],
          ['legal', 'Lawyer or notary ($)', 1800, { step: 100 }],
          ['appraisal', 'Appraisal ($)', 450, { step: 50 }],
          ['inspect', 'Inspection ($)', 600, { step: 50 }],
          ['otherClose', 'Other (title insurance, adjustments, $)', 500, { step: 100 }]
        ]],
        ['Financing', [
          ['rate', 'Mortgage rate (%)', 4.84, { step: 0.01, hint: 'Uninsured 5-year fixed: nesto 4.75% (2026-12-22), RBC 4.84% (2026-12-09). Rentals can be priced higher by some lenders' }],
          ['rateType', 'Rate type', 'fixed', { sel: [['fixed', 'Fixed (semi-annual compounding)'], ['variable', 'Variable (monthly compounding)']] }],
          ['amort', 'Amortization (years)', 25, { sel: [[25, '25 years'], [30, '30 years']] }]
        ]],
        ['Rental income', [
          ['rent', 'Total monthly rent ($)', 2960, { step: 50, hint: 'CMHC Vancouver condo apartment 2BR average $2,960 (Oct 2026 survey)' }],
          ['vac', 'Vacancy (%)', 3, { step: 0.5, hint: 'CMHC Vancouver condo apartment vacancy 2.9% (Oct 2026 survey)' }]
        ]],
        ['Operating costs', [
          ['strata', 'Strata fee (monthly, $)', 470, { step: 10, hint: 'Median $0.59/sq.ft/month × 800 sq.ft (8,319 MLS listings, 2026-11)' }],
          ['tax', 'Property tax (annual, $)', 2200, { step: 50, hint: 'Vancouver 2026 residential rate about 3.31 per $1,000 × price (excluding Metro Vancouver levy)' }],
          ['ins', 'Insurance (annual, $)', 600, { step: 50, hint: 'Example value (replace with a quote)' }],
          ['util', 'Utilities paid by owner (monthly, $)', 0, { step: 10 }],
          ['maintPct', 'Maintenance (% of rent)', 5, { step: 0.5 }],
          ['mgmtPct', 'Property management (%)', 0, { step: 0.5, hint: '0 if self-managed, usually 7–10%' }]
        ]],
        ['Growth assumptions', [
          ['rentG', 'Rent growth (% per year)', 2.3, { step: 0.1, hint: 'Limit for existing tenants: 2.3% in 2026, 2.2% in 2027' }],
          ['expG', 'Expense growth (% per year)', 3, { step: 0.1, hint: 'Assumption' }],
          ['apprG', 'Home price growth (% per year)', 3, { step: 0.1, hint: 'Assumption. GVR benchmarks fell over the last year (townhouses −6.8%)' }],
          ['hold', 'Holding period', 5, { sel: [[5, '5 years'], [10, '10 years']] }],
          ['sellPct', 'Selling costs (%)', 3.5, { step: 0.1, hint: 'Commission, legal, etc.' }]
        ]],
        ['Lender treatment of rental income (reference)', [
          ['addback', 'Add-back rate (%)', 50, { step: 5 }],
          ['offset', 'Offset rate (%)', 80, { step: 5 }]
        ]],
        ['Tax (estimate · not tax advice)', [
          ['owner', 'Ownership', 'personal', { sel: [['personal', 'Personal'], ['corp', 'Corporation']] }],
          ['income', 'Your annual taxable income (excluding rent, $)', TAXD.income, { step: 5000, show: 'personal', out: true, hint: 'Employment, business income, etc. (T1 taxable income). Rental income is added and taxed at 2026 BC + federal progressive rates' }],
          ['joint', 'Joint ownership (spouses)', false, { chk: true, show: 'personal', hint: 'Rental income and sale gains are split by share and added to each owner’s income' }],
          ['share', 'Your share (%)', 50, { step: 5, show: 'personal', showChk: 'joint', hint: 'Title share (for tax, report by what each person actually contributed)' }],
          ['income2', 'Co-owner’s annual taxable income (excluding rent, $)', 80000, { step: 5000, show: 'personal', showChk: 'joint', out: true }],
          ['corpRate', 'Corporate investment income tax rate (%)', TAXD.corpRate, { step: 0.01, show: 'corp', hint: 'BC CCPC passive rental income (federal 38.67% + BC 12%)' }],
          ['refund', 'Refund on dividends (pts)', TAXD.refund, { step: 0.01, show: 'corp', hint: 'Part refunded when dividends are paid. Profits are assumed to be paid out' }],
          ['divRate', 'Shareholder dividend tax rate (non-eligible, %)', TAXD.divRate, { step: 0.1, show: 'corp', hint: 'Depends on the recipient’s income. E.g. $117k–$140k: 31.4%' }],
          ['bldgPct', 'Building share (excluding land, %)', 50, { step: 1, hint: 'Not the spouses’ share: the part of the price that is the building. BC Assessment notice: Improvements ÷ Total Value. Used for CCA and tax on sale' }],
          ['ccaOn', 'Claim CCA (depreciation)', false, { chk: true, hint: 'Small residential rentals usually do not claim it: it is fully taxed back on sale (recapture) and can hurt if you later move in' }],
          ['ccaRate', 'Building CCA rate (%)', 4, { step: 0.5, showChk: 'ccaOn', hint: 'Class 1 residential rental building: 4%' }]
        ]]
      ],
      presets: {
        'GVR benchmark condo': { price: 663600, units: 1, rent: 2960, strata: 470, tax: 2200, ins: 600, util: 0, mgmtPct: 0, maintPct: 3, rate: 4.84 },
        'Fraser Valley benchmark townhouse': { price: 737900, units: 1, rent: 2190, strata: 400, tax: 2450, ins: 700, util: 0, mgmtPct: 0, maintPct: 5, rate: 4.84 },
        'GVR house + suite (2 units)': { price: 1767800, units: 2, rent: 5550, strata: 0, tax: 5850, ins: 2400, util: 120, mgmtPct: 0, maintPct: 7, rate: 4.84 }
      }
    },
    ex: {
      title: 'Commercial: existing building + renovation (5+ units)',
      groups: [
        ['Purchase and renovation', [
          ['units', 'Total units', 12, { step: 1, min: 5 }],
          ['price', 'Purchase price ($)', 3380000, { step: 10000, hint: 'Example: Metro Vancouver median $281,818 per unit × 12 (Colliers, Apr–Oct 2026 sales)' }],
          ['capex', 'Renovation and energy retrofit budget ($)', 600000, { step: 10000, hint: 'Example value (replace with BCA findings and quotes)' }],
          ['lendValue', 'Lender’s value ($)', 0, { step: 10000, hint: '0 = price + renovation. Enter the appraisal if it is lower' }],
          ['closeDays', 'Days to closing', 120, { step: 5 }],
          ['pbr', 'PTT purpose-built rental exemption', false, { chk: true, hint: '2025–2030, newly built 4+ unit rentals only (not resales). Usually not available for existing buildings' }]
        ]],
        ['Rental income and operations', [
          ['curRent', 'Current monthly rent (average per unit, $)', 1670, { step: 25, hint: 'Estimate: older-building average rent backed out from a 4.5% cap rate on the price (Vancouver median)' }],
          ['newRent', 'Monthly rent after renovation (average per unit, $)', 2100, { step: 25, hint: 'Burnaby 1BR new listing asking rent $2,103 (Rentals.ca, 2026-11)' }],
          ['rentBasis', 'Rent used for underwriting', 'new', { sel: [['new', 'After renovation (stabilized)'], ['cur', 'Current rent']] }],
          ['vac', 'Vacancy (%)', 3.6, { step: 0.5, hint: 'CMHC Vancouver CMA purpose-built apartment vacancy 3.6% (Oct 2026 survey)' }],
          ['expRatio', 'Expense ratio (% of effective income)', 32, { step: 1, hint: 'Assumption (property tax, insurance, management, repairs, utilities). CMHC 2026 BC benchmark table not confirmed' }],
          ['reserve', 'Replacement reserve (per unit per year, $)', 450, { step: 50, hint: 'Assumption' }]
        ]],
        ['Due diligence and fees', [
          ['appraisalC', 'Appraisal ($)', 6000, { step: 500 }],
          ['esa', 'Phase I ESA ($)', 3500, { step: 500 }],
          ['bca', 'Building condition assessment BCA ($)', 5000, { step: 500 }],
          ['audit', 'Energy audit ($)', 3500, { step: 500 }],
          ['legalC', 'Legal ($)', 15000, { step: 1000 }],
          ['brokerFee', 'Broker fee (% of loan)', 1.5, { step: 0.25, hint: 'Usually 1–2%. Bridge and private loans total 2–5% including lender fees' }]
        ]],
        ['Conventional commercial terms', [
          ['cLtv', 'Max LTV (%)', 75, { step: 1 }],
          ['cRate', 'Rate (%)', 5.1, { step: 0.05, hint: '5-year GoC bond 3.44% (2026-12-21) + spread 1.30–2.00 pts (Avison Young Q3 2026) ≈ 4.75–5.45%' }],
          ['cType', 'Rate type', 'fixed', { sel: [['fixed', 'Fixed'], ['variable', 'Variable']] }],
          ['cAmort', 'Amortization (years)', 25, { step: 1 }],
          ['cDscr', 'Minimum DSCR', 1.25, { step: 0.05, hint: 'Lender policy (1.20–1.30 depending on lender)' }],
          ['cFee', 'Lender fee (% of loan)', 1, { step: 0.25 }]
        ]],
        ['CMHC standard multi-unit insurance (Standard Rental) terms', [
          ['sOn', 'Include in comparison', true, { chk: true, hint: 'No affordability commitment. No premium discount. Net worth 25% of loan' }],
          ['sLtv', 'Max LTV (%)', 85, { step: 1, hint: 'CMHC maximum 85%' }],
          ['sRate', 'Rate (%)', 4.2, { step: 0.05, hint: 'CMHC-insured, so assumed in the same range as MLI Select (bond + 0.55–1.00 pts)' }],
          ['sType', 'Rate type', 'fixed', { sel: [['fixed', 'Fixed'], ['variable', 'Variable']] }],
          ['sAmort', 'Amortization (years)', 40, { step: 1, hint: 'CMHC maximum: 40 years existing, 50 years new. Premium +0.25% for every 5 years over 25' }],
          ['sTerm', 'Term', 5, { sel: [[5, '5 years (under 10 years)'], [10, '10 years or more']] }],
          ['sPurpose', 'Transaction', 'purchase', { sel: [['purchase', 'Purchase'], ['refi', 'Refinance']] }],
          ['sDscr', 'Minimum DSCR (0 = auto)', 0, { step: 0.05, out: true, hint: 'Auto: 7+ units 1.20 for terms of 10+ years, 1.30 under 10 years. 5–6 units: purchase 1.10, refinance 1.20. Based on industry sources (same as 2017 CMHC guidance); confirm with CMHC. Lenders may require more. From 2027-02 the new 5–50 unit insurance criteria are 1.15 (5-year) and 1.10 (10-year)' }],
          ['sFee', 'Lender fee (% of loan)', 0.5, { step: 0.25, hint: 'CMHC application fee is added automatically' }]
        ]],
        ['CMHC MLI Select terms', [
          ['aff', 'Affordable units', 50, { sel: [[0, 'None (0 pts)'], [50, '40% of units (50 pts)'], [70, '60% of units (70 pts)'], [100, '80% of units (100 pts)']] }],
          ['aff20', 'Commitment of 20+ years (+30 pts)', false, { chk: true }],
          ['energy', 'Energy use reduction', 0, { sel: [[0, 'None (0 pts)'], [20, '15% reduction (20 pts)'], [35, '25% reduction (35 pts)'], [50, '40% reduction (50 pts)']] }],
          ['access', 'Accessibility', 0, { sel: [[0, 'Base (0 pts)'], [20, '20-point standard'], [30, '30-point standard']] }],
          ['gapPct', 'Affordable unit rent discount (%)', 15, { step: 1, hint: 'How far below market rent the affordable units must be' }],
          ['mRate', 'Rate (%)', 4.2, { step: 0.05, hint: '5-year GoC bond 3.44% + spread 0.55–1.00 pts (Avison Young Q3 2026) ≈ 4.0–4.45%. 10-year fixed about 4.7%' }],
          ['mType', 'Rate type', 'fixed', { sel: [['fixed', 'Fixed'], ['variable', 'Variable']] }],
          ['mAmort', 'Amortization (years, 0 = tier max)', 0, { step: 1 }],
          ['mLtv', 'LTV (%, 0 = tier max)', 0, { step: 1 }],
          ['mDscr', 'Minimum DSCR', 1.10, { step: 0.05 }],
          ['mFee', 'Lender fee (% of loan)', 0.5, { step: 0.25, hint: 'CMHC application fee is added automatically' }],
          ['premOverride', 'Premium rate override (%, 0 = use table)', 0, { step: 0.05 }]
        ]],
        ['Borrower and outlook', [
          ['netWorth', 'Borrower net worth ($)', 3500000, { step: 50000, hint: 'Total assets − total liabilities (including guarantors and real estate equity)' }],
          ['liquid', 'Liquid assets ($, before purchase)', 2300000, { step: 50000, hint: 'Cash, deposits, stocks, bonds, etc. Required equity is taken from here to check what is left after closing' }],
          ['convNwPct', 'Conventional net worth requirement (% of loan)', 100, { step: 5, hint: 'Industry practice: at least the loan amount. No published standard; varies by lender' }],
          ['convLiqPct', 'Conventional post-closing liquidity requirement (% of loan)', 10, { step: 1, hint: 'Industry practice: about 10% of the loan. No published standard; varies by lender' }],
          ['rentG', 'Rent growth (% per year)', 2.3, { step: 0.1 }],
          ['expG', 'Expense growth (% per year)', 3, { step: 0.1 }],
          ['apprG', 'Value growth (% per year)', 3, { step: 0.1 }],
          ['hold', 'Holding period', 10, { sel: [[5, '5 years'], [10, '10 years']] }],
          ['sellPct', 'Selling costs (%)', 2.5, { step: 0.1 }]
        ]],
        ['Tax (estimate · not tax advice)', [
          ['owner', 'Ownership', 'corp', { sel: [['personal', 'Personal'], ['corp', 'Corporation']] }],
          ['income', 'Your annual taxable income (excluding rent, $)', TAXD.income, { step: 5000, show: 'personal', out: true, hint: 'Employment, business income, etc. (T1 taxable income). Rental income is added and taxed at 2026 BC + federal progressive rates' }],
          ['joint', 'Joint ownership (spouses)', false, { chk: true, show: 'personal', hint: 'Rental income and sale gains are split by share and added to each owner’s income' }],
          ['share', 'Your share (%)', 50, { step: 5, show: 'personal', showChk: 'joint', hint: 'Title share (for tax, report by what each person actually contributed)' }],
          ['income2', 'Co-owner’s annual taxable income (excluding rent, $)', 80000, { step: 5000, show: 'personal', showChk: 'joint', out: true }],
          ['corpRate', 'Corporate investment income tax rate (%)', TAXD.corpRate, { step: 0.01, show: 'corp', hint: 'BC CCPC passive rental income (federal 38.67% + BC 12%)' }],
          ['refund', 'Refund on dividends (pts)', TAXD.refund, { step: 0.01, show: 'corp', hint: 'Part refunded when dividends are paid. Profits are assumed to be paid out' }],
          ['divRate', 'Shareholder dividend tax rate (non-eligible, %)', TAXD.divRate, { step: 0.1, show: 'corp', hint: 'Depends on the recipient’s income. E.g. $117k–$140k: 31.4%' }],
          ['bldgPct', 'Building share (excluding land, %)', 50, { step: 1, hint: 'Not the spouses’ share: the part of the price that is the building. BC Assessment notice: Improvements ÷ Total Value. Used for CCA and tax on sale' }],
          ['ccaOn', 'Claim CCA (depreciation)', true, { chk: true, hint: 'Usually claimed for commercial (defers tax to the sale)' }],
          ['ccaRate', 'Building CCA rate (%)', 4, { step: 0.5, showChk: 'ccaOn', hint: 'Class 1 residential rental building: 4%' }]
        ]]
      ],
      presets: {
        'Burnaby 12-unit low-rise': { units: 12, price: 3380000, capex: 600000, curRent: 1670, newRent: 2100, vac: 3.6, expRatio: 32, closeDays: 120 },
        'Victoria 8-unit (1970s)': { units: 8, price: 1985000, capex: 350000, curRent: 1650, newRent: 1950, vac: 3.1, expRatio: 32, closeDays: 75 },
        'Kelowna 6-unit (light renovation)': { units: 6, price: 1385000, capex: 150000, curRent: 1600, newRent: 1800, vac: 6.4, expRatio: 33, closeDays: 45 }
      }
    },
    nb: {
      title: 'Commercial: new construction (5+ units, build-to-rent)',
      groups: [
        ['Land and construction', [
          ['land', 'Land price ($)', 2400000, { step: 10000, hint: 'Surrey approved land sales about $200k per unit × 12 (RENX, 2026-03)' }],
          ['units', 'Units', 12, { step: 1, min: 5 }],
          ['sqft', 'Gross floor area (sq.ft)', 10800, { step: 100 }],
          ['hardPsf', 'Hard costs ($/sq.ft)', 340, { step: 5, hint: 'Altus 2026 Vancouver wood frame up to 6 storeys $255–360 (excluding site work), Saanich $342–378 (2026-01), BC multiplex Surrey $325–400 (2024)' }],
          ['softPct', 'Soft costs (% of hard costs)', 15, { step: 1, hint: 'Design, permits, consultants, management 12–17% (Saanich and Nanaimo 2026 reports). DCCs/ACCs are not included, so add them' }],
          ['contPct', 'Contingency (%)', 5, { step: 1, hint: 'Saanich 2026 report 5%. Early stage (before design) 7.5–10%' }],
          ['months', 'Construction period (months)', 18, { step: 1, hint: 'Small wood frame 12–18 months, 14–25 months depending on size (Nanaimo, Saanich 2026). Permitting time extra' }],
          ['cRateC', 'Construction loan rate (%)', 6.2, { step: 0.05, hint: 'Prime 4.95% (2026-12-10) + 0.5–2.0 pts (credit unions and banks, broker sources 2026-09)' }],
          ['cLtcC', 'Construction loan ratio (%)', 75, { step: 1, hint: 'Used to estimate interest during construction' }],
          ['drawPct', 'Average draw (%)', 50, { step: 5, hint: 'On average, what share of the loan is drawn during construction' }]
        ]],
        ['Rental after completion', [
          ['rent', 'Monthly market rent (per unit, $)', 2400, { step: 25, hint: 'Langley 2BR new listing asking rent $2,399 (Rentals.ca, 2026-11). New buildings can rent higher (Victoria, under 5 years old, about 20% higher, CMHC)' }],
          ['vac', 'Vacancy (%)', 3.6, { step: 0.5, hint: 'CMHC Vancouver CMA vacancy 3.6% (Oct 2026 survey)' }],
          ['expRatio', 'Expense ratio (%)', 28, { step: 1, hint: 'Assumption (new buildings have lower repair costs)' }],
          ['reserve', 'Replacement reserve (per unit per year, $)', 300, { step: 50 }],
          ['exitCap', 'Exit cap rate (%)', 4.5, { step: 0.05, hint: 'Vancouver apartment sales median cap rate 4.5% (Colliers, Apr–Oct 2026). Completed value = NOI ÷ cap rate' }]
        ]],
        ['Fees', [
          ['brokerFee', 'Broker fee (% of loan)', 1.5, { step: 0.25, hint: 'Usually 1–2%' }],
          ['legalC', 'Legal and other ($)', 25000, { step: 1000 }]
        ]],
        ['Conventional construction and term loan terms', [
          ['cLtv', 'Max LTC (%)', 75, { step: 1 }],
          ['cRate', 'Term loan rate (%)', 5.1, { step: 0.05, hint: '5-year GoC bond 3.44% (2026-12-21) + 1.30–2.00 pts (Avison Young Q3 2026)' }],
          ['cType', 'Rate type', 'fixed', { sel: [['fixed', 'Fixed'], ['variable', 'Variable']] }],
          ['cAmort', 'Amortization (years)', 30, { step: 1 }],
          ['cDscr', 'Minimum DSCR', 1.25, { step: 0.05 }],
          ['cFee', 'Lender fee (% of loan)', 2, { step: 0.25, hint: 'Construction loans usually 1–2%' }]
        ]],
        ['CMHC standard multi-unit insurance (Standard Rental) terms', [
          ['sOn', 'Include in comparison', true, { chk: true, hint: 'No affordability commitment. No premium discount. Net worth 25% of loan' }],
          ['sLtv', 'Max LTC (%)', 85, { step: 1, hint: 'CMHC: up to 85% of lending value during construction' }],
          ['sRate', 'Rate (%)', 4.2, { step: 0.05, hint: 'CMHC-insured, so assumed in the same range as MLI Select (bond + 0.55–1.00 pts)' }],
          ['sType', 'Rate type', 'fixed', { sel: [['fixed', 'Fixed'], ['variable', 'Variable']] }],
          ['sAmort', 'Amortization (years)', 50, { step: 1, hint: 'CMHC maximum: 40 years existing, 50 years new. Premium +0.25% for every 5 years over 25' }],
          ['sTerm', 'Term', 5, { sel: [[5, '5 years (under 10 years)'], [10, '10 years or more']] }],
          ['sPurpose', 'Transaction', 'refi', { sel: [['purchase', 'Purchase'], ['refi', 'Refinance (term loan after completion)']] }],
          ['sDscr', 'Minimum DSCR (0 = auto)', 0, { step: 0.05, out: true, hint: 'Auto: 7+ units 1.20 for terms of 10+ years, 1.30 under 10 years. 5–6 units: purchase 1.10, refinance 1.20. Based on industry sources (same as 2017 CMHC guidance); confirm with CMHC. Lenders may require more. From 2027-02 the new 5–50 unit insurance criteria are 1.15 (5-year) and 1.10 (10-year)' }],
          ['sFee', 'Lender fee (% of loan)', 1, { step: 0.25, hint: 'CMHC application fee is added automatically' }]
        ]],
        ['CMHC MLI Select new construction terms', [
          ['aff', 'Affordable units', 50, { sel: [[0, 'None (0 pts)'], [50, '10% of units (50 pts)'], [70, '15% of units (70 pts)'], [100, '25% of units (100 pts)']] }],
          ['aff20', 'Commitment of 20+ years (+30 pts)', false, { chk: true }],
          ['energy', 'Energy (vs 2020 NBC Tier 1)', 20, { sel: [[0, 'Base (0 pts)'], [20, '20% better (20 pts)'], [35, '40% better (35 pts)'], [50, '70% better (50 pts)']] }],
          ['energyCost', 'Extra cost for energy tier (% of hard costs)', 2.6, { step: 0.5, hint: 'BC Step Code low-rise apartment Step 4 +2.6% (BC government 2018 study, no newer data)' }],
          ['access', 'Accessibility', 0, { sel: [[0, 'Base (0 pts)'], [20, '20-point standard'], [30, '30-point standard']] }],
          ['gapPct', 'Affordable unit rent discount (%)', 20, { step: 1 }],
          ['mRate', 'Rate (%)', 4.2, { step: 0.05, hint: '5-year GoC bond 3.44% + 0.55–1.00 pts (Avison Young Q3 2026)' }],
          ['mType', 'Rate type', 'fixed', { sel: [['fixed', 'Fixed'], ['variable', 'Variable']] }],
          ['mAmort', 'Amortization (years, 0 = tier max)', 0, { step: 1 }],
          ['mLtv', 'LTC (%, 0=95%)', 0, { step: 1 }],
          ['mDscr', 'Minimum DSCR', 1.10, { step: 0.05 }],
          ['mFee', 'Lender fee (% of loan)', 1, { step: 0.25 }],
          ['premOverride', 'Premium rate override (%, 0 = use table)', 0, { step: 0.05 }]
        ]],
        ['Borrower and outlook', [
          ['netWorth', 'Borrower net worth ($)', 6000000, { step: 50000, hint: 'Total assets − total liabilities (including guarantors and real estate equity)' }],
          ['liquid', 'Liquid assets ($, before purchase)', 4800000, { step: 50000, hint: 'Cash, deposits, stocks, bonds, etc. Required equity is taken from here to check what is left after closing' }],
          ['convNwPct', 'Conventional net worth requirement (% of loan)', 100, { step: 5, hint: 'Industry practice: at least the loan amount. No published standard; varies by lender' }],
          ['convLiqPct', 'Conventional post-closing liquidity requirement (% of loan)', 10, { step: 1, hint: 'Industry practice: about 10% of the loan. No published standard; varies by lender' }],
          ['rentG', 'Rent growth (% per year)', 2.5, { step: 0.1, hint: 'New buildings (occupied after 2017) are also subject to the rent increase limit for existing tenants' }],
          ['expG', 'Expense growth (% per year)', 3, { step: 0.1 }],
          ['apprG', 'Value growth (% per year)', 2.5, { step: 0.1 }],
          ['hold', 'Holding period (after completion)', 10, { sel: [[5, '5 years'], [10, '10 years']] }],
          ['sellPct', 'Selling costs (%)', 2.5, { step: 0.1 }]
        ]],
        ['Tax (estimate · not tax advice)', [
          ['owner', 'Ownership', 'corp', { sel: [['personal', 'Personal'], ['corp', 'Corporation']] }],
          ['income', 'Your annual taxable income (excluding rent, $)', TAXD.income, { step: 5000, show: 'personal', out: true, hint: 'Employment, business income, etc. (T1 taxable income). Rental income is added and taxed at 2026 BC + federal progressive rates' }],
          ['joint', 'Joint ownership (spouses)', false, { chk: true, show: 'personal', hint: 'Rental income and sale gains are split by share and added to each owner’s income' }],
          ['share', 'Your share (%)', 50, { step: 5, show: 'personal', showChk: 'joint', hint: 'Title share (for tax, report by what each person actually contributed)' }],
          ['income2', 'Co-owner’s annual taxable income (excluding rent, $)', 80000, { step: 5000, show: 'personal', showChk: 'joint', out: true }],
          ['corpRate', 'Corporate investment income tax rate (%)', TAXD.corpRate, { step: 0.01, show: 'corp', hint: 'BC CCPC passive rental income (federal 38.67% + BC 12%)' }],
          ['refund', 'Refund on dividends (pts)', TAXD.refund, { step: 0.01, show: 'corp', hint: 'Part refunded when dividends are paid. Profits are assumed to be paid out' }],
          ['divRate', 'Shareholder dividend tax rate (non-eligible, %)', TAXD.divRate, { step: 0.1, show: 'corp', hint: 'Depends on the recipient’s income. E.g. $117k–$140k: 31.4%' }],
          ['ccaOn', 'Claim CCA (depreciation)', true, { chk: true, hint: 'Usually claimed for commercial (defers tax to the sale)' }],
          ['ccaRate', 'Building CCA rate (%)', 10, { step: 0.5, showChk: 'ccaOn', hint: 'New purpose-built rental (construction started 2024-04-16 to 2030, 4+ units) 10%, otherwise 4%' }],
          ['gstReb', 'Apply 100% GST rebate for new rental', true, { chk: true, hint: 'If off, 5% GST (self-supply) on completed value is added to equity' }]
        ]]
      ],
      presets: {
        'Langley 12-unit low-rise rental': { land: 2400000, units: 12, sqft: 10800, hardPsf: 340, rent: 2400, vac: 3.6, exitCap: 4.5 },
        'Kelowna 6-plex (smallest size)': { land: 430000, units: 6, sqft: 5400, hardPsf: 375, rent: 2120, vac: 6.4, exitCap: 5 },
        'Surrey 20-unit (land held for years)': { land: 1500000, units: 20, sqft: 17500, hardPsf: 340, rent: 2190, vac: 3.6, exitCap: 4.5 }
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
    p.innerHTML = '<span>Try a sample:</span>' + Object.keys(C.presets).map(function (k) { return '<button type="button" data-p="' + esc(k) + '">' + esc(k) + '</button>'; }).join('') +
      '<button type="button" data-p="" style="background:#fff;box-shadow:inset 0 0 0 2px #14161F">Defaults</button>';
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
    var s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Return breakdown">';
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
    var s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Year-by-year comparison">';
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
    return '<details class="steps"><summary>Show the calculation (step-by-step formulas and numbers)</summary><div class="body scroll"><table><thead><tr><th>Item</th><th>Formula</th><th>Value</th></tr></thead><tbody>' +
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
  function ownerWord(v) { return v.owner === 'corp' ? 'Corporation' : v.joint ? 'Joint ownership (spouses)' : 'Personal'; }
  function taxSteps(S, label, tx, P, v) {
    var T = P.tax, r1 = T.rows[0], n = P.years.length, corp = tx.mode === 'corp';
    S.push([label]);
    S.push(['Ownership', corp ? 'Corporation: rate ' + tx.corpRate + '% − refund on dividends ' + tx.refund + ' pts, then shareholder dividend tax ' + tx.divRate + '%. Losses carried forward' : 'Personal: rental taxable income is added to your income at progressive rates. Rental losses reduce other income', ownerWord(v)]);
    if (!corp) S.push(['Your marginal rate', 'Taxable income ' + money(tx.income) + ', 2026 BC + federal brackets. Each year tax = tax(income + rental taxable income) − tax(income)', tx.marg.toFixed(2) + '%']);
    if (!corp && tx.joint) S.push(['Joint ownership', 'You ' + (tx.share * 100).toFixed(0) + '% / co-owner ' + ((1 - tx.share) * 100).toFixed(0) + '% (income ' + money(tx.income2) + ', marginal rate ' + RF.margAt(tx.income2, R.tax.brackets).toFixed(2) + '%). Rental taxable income and taxable sale amounts are split by share and each owner’s tax increase is added', '2 owners']);
    S.push(['Cost base (ACB)', tx.acbLabel, money(tx.acb)]);
    S.push(['Depreciable building cost', tx.depLabel, money(tx.depBase)]);
    S.push(['Year-1 interest', 'Annual payments − principal repaid in year 1', money(r1.interest)]);
    if (tx.finCost) S.push(['Year-1 financing cost deduction', 'Fees + CMHC premium ' + money(tx.finCost) + ' ÷ 5 years', money(r1.fin)]);
    S.push(['Year-1 CCA', tx.ccaOn ? 'min(building cost × ' + tx.ccaRate + '% × first-year factor ' + tx.firstFactor + ', income before CCA). CCA cannot create a loss' : 'Not claimed (your choice)', money(r1.cca)]);
    S.push(['Year-1 taxable income', 'NOI − interest − financing costs − CCA', money(r1.taxable)]);
    S.push(['Year-1 tax', corp ? '(taxable income − losses carried forward) × ' + (tx.corpRate - tx.refund).toFixed(2) + '% + remaining profit × dividend tax ' + tx.divRate + '%' : (tx.joint ? 'Sum for each owner of [tax(own income + taxable income × share) − tax(own income)] (negative = tax saving)' : 'tax(' + money(tx.income) + ' + taxable income) − tax(' + money(tx.income) + ') (negative = tax saving)'), money(r1.tax)]);
    S.push(['Year-1 after-tax cash flow', 'Pre-tax cash flow − tax', money(r1.cfAT)]);
    S.push([n + '-year sale: building portion', '(sale price − selling costs) × building cost share ' + (T.share * 100).toFixed(1) + '%', money(T.proceeds * T.share)]);
    S.push(['CCA recapture', 'Total CCA claimed ' + money(T.ccaSum) + '; the part recovered by the sale price is fully taxable', money(T.recapture) + (T.terminal ? ' / terminal loss ' + money(-T.terminal) : '')]);
    S.push(['Capital gain', '(sale price − selling costs) − ACB (building portion: only the gain above cost)', money(T.capGain)]);
    S.push(['Taxable capital gain', 'Capital gain × ' + R.tax.inclusion + '% (0 if a loss)', money(T.taxableCG)]);
    S.push(['Tax on sale', corp ? '(recapture + taxable capital gain − losses carried forward) × ' + (tx.corpRate - tx.refund).toFixed(2) + '% + dividend tax. The other 50% of the gain is paid out tax-free through the capital dividend account (CDA)' : (tx.joint ? 'Sum for each owner of the tax increase from adding (recapture + taxable capital gain) × share to that year’s income (own income + that year’s rental taxable income × share)' : 'Tax increase from adding (recapture + taxable capital gain) to income in the year of sale (' + money(tx.income) + ' + that year’s rental taxable income). A large amount can reach the top brackets'), money(-T.saleTax)]);
    S.push(['After-tax total profit', 'Σ after-tax cash flow + (sale proceeds − tax on sale) − cash invested', money(T.profit)]);
    S.push(['After-tax ROI / IRR', 'After-tax profit ÷ cash invested / IRR of after-tax cash flows', pct(T.roi, 1) + ' / ' + pct(T.irr, 1)]);
  }
  function taxNote(v) {
    return '<p class="hint">' + (v.owner === 'corp' ?
      'Corporation: passive rental income is taxed at ' + v.corpRate + '%, and ' + v.refund + ' pts is refunded when dividends are paid. Profits are assumed paid out, adding shareholder dividend tax (' + v.divRate + '%). Losses are carried forward against later profits.' :
      'Personal: net rental income is added to your taxable income (' + money(v.income) + ', marginal rate ' + RF.margAt(v.income, R.tax.brackets).toFixed(2) + '%) and taxed at 2026 BC + federal progressive rates.' + (v.joint ? ' Joint: you ' + v.share + '% / co-owner ' + (100 - v.share) + '% (income ' + money(v.income2) + '), each owner calculated separately and added. Shares must match what each person actually contributed.' : '') + ' Rental losses reduce employment and other income. Sale gains are added to that year’s income, so they can push you into a higher bracket.') +
      (v.ccaOn ? ' CCA is claimed only up to the point of not creating a loss and is taxed back on sale (recapture). The first year uses the federal Accelerated Investment Incentive factor of ' + R.tax.firstFactor + '×.' : ' CCA is not claimed in this calculation.') + ' Interest and financing costs are deductible; principal is not. This is not tax advice; confirm your filing with an accountant.</p>';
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
    o.tx.acbLabel = 'Price + closing costs';
    o.tx.depLabel = '(price + closing costs) × building share ' + v.bldgPct + '%';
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
    S.push(['1. Cash needed']);
    S.push(['Down payment', 'Price × ' + v.dpPct + '%', money(o.dp)]);
    S.push(['Loan', 'Price − down payment', money(o.loan)]);
    S.push(['PTT', '1% × $200k + 2% × ($200k–$2M) + 3% × (over $2M) + extra 2% on residential over $3M', money(o.ptt.total)]);
    S.push(['Total closing costs', 'PTT + lawyer + appraisal + inspection + other', money(o.closing)]);
    S.push(['Total cash needed', 'Down payment + closing costs', money(o.cash)]);
    S.push(['2. Mortgage']);
    S.push(['Monthly effective rate', o.variable ? 'Annual rate ÷ 12' : '(1 + annual rate/2)^(1/6) − 1  (semi-annual compounding)', (o.rm * 100).toFixed(5) + '%']);
    S.push(['Monthly payment', 'Loan × r(1+r)^n ÷ ((1+r)^n − 1), n=' + o.n, money(o.pmt, 2)]);
    S.push(['3. Income and expenses (year 1)']);
    S.push(['Gross scheduled rent (GSR)', 'Monthly rent × 12', money(o.gsr)]);
    S.push(['Vacancy loss', 'GSR × ' + v.vac + '%', money(-o.vacLoss)]);
    S.push(['Effective gross income (EGI)', 'GSR − vacancy', money(o.egi)]);
    S.push(['Fixed costs', 'strata × 12 + property tax + insurance + utilities × 12', money(-o.fixed)]);
    S.push(['Maintenance', 'GSR × ' + v.maintPct + '%', money(-o.maint)]);
    S.push(['Management fee', 'EGI × ' + v.mgmtPct + '%', money(-o.mgmt)]);
    S.push(['NOI', 'EGI − operating costs (excluding mortgage)', money(o.noi)]);
    S.push(['Annual debt service', 'Monthly payment × 12', money(-o.ds)]);
    S.push(['Annual cash flow', 'NOI − annual debt service', money(o.cf)]);
    S.push(['4. Metrics']);
    S.push(['Cap rate', 'NOI ÷ price', pct(o.cap)]);
    S.push(['Cash-on-cash', 'Annual cash flow ÷ total cash needed', pct(o.coc)]);
    S.push(['DSCR', 'NOI ÷ annual debt service', times(o.dscr)]);
    S.push(['Break-even monthly rent', '(fixed costs + annual debt service) ÷ (12 × ((1−vacancy)(1−mgmt%) − maint%))', money(o.beRent)]);
    S.push(['5. Stress test']);
    S.push(['Qualifying rate', 'max(contract rate + 2%, 5.25%)', o.qRate.toFixed(2) + '%']);
    S.push(['Monthly payment at qualifying rate', 'Same formula, semi-annual compounding', money(o.qPmt, 2)]);
    S.push(['Offset net', 'Rent × ' + v.offset + '% − (qualifying payment + property tax/12 + strata × 50%)', money(o.offsetNet)]);
    S.push(['6. ' + v.hold + '-year hold, then sale']);
    var P = o.p, last = P.years[P.years.length - 1];
    S.push(['Rent and expenses by year', 'EGI×(1+' + v.rentG + '%)^(t−1), expenses × (1+' + v.expG + '%)^(t−1)', '']);
    S.push(['Cumulative cash flow', 'Σ annual cash flow (rate assumed unchanged over the holding period)', money(last.cumCF)]);
    S.push(['Remaining balance', 'Loan × (1+r)^k − payment × ((1+r)^k−1)/r, k=' + v.hold * 12, money(last.bal)]);
    S.push(['Principal repaid', 'Loan − balance', money(last.principal)]);
    S.push(['Projected value', 'Price × (1+' + v.apprG + '%)^' + v.hold, money(last.value)]);
    S.push(['Selling costs', 'Projected value × ' + v.sellPct + '%', money(-P.sellCost)]);
    S.push(['Net sale proceeds', 'Value − selling costs − balance', money(P.netSale)]);
    S.push(['Total profit', 'Cumulative cash flow + proceeds − total cash needed', money(P.profit)]);
    S.push(['Total ROI', 'Total profit ÷ total cash needed', pct(P.roi, 1)]);
    S.push(['IRR (annual)', 'IRR of −cash needed, annual cash flows…, final year + proceeds', pct(P.irr, 2)]);
    taxSteps(S, '7. After tax (estimate)', o.tx, P, v);
    return o;
  }
  function renderRes(o) {
    var v = o.v, P = o.p, h = '';
    h += '<div class="kpis">' + kpi('Monthly cash flow', money(o.cf / 12), sign(o.cf), true) + kpi('Total cash needed', money(o.cash)) + kpi('Monthly mortgage payment', money(o.pmt)) +
      kpi('Cap rate', pct(o.cap)) + kpi('Cash-on-cash', pct(o.coc), sign(o.coc)) + kpi('DSCR', times(o.dscr), o.dscr < 1 ? 'neg' : '') + '</div>';
    if (v.dpPct < 20) h += '<div class="warn">Investment (non-owner-occupied) properties need at least 20% down.</div>';
    h += '<div class="info"><p><b>Break-even monthly rent:</b> ' + money(o.beRent) + ' (current ' + money(v.rent) + ')</p><p><b>Closing costs:</b> PTT ' + money(o.ptt.total) + ' included, total ' + money(o.closing) +
      '. Investment properties do not qualify for the first-time buyer or newly built home PTT exemptions (you must live there).</p></div>';
    h += '<h3>Stress test and lender treatment of rental income (reference)</h3><div class="scroll"><table><tbody>' +
      '<tr><td>Qualifying rate max(contract + 2%, 5.25%)</td><td>' + o.qRate.toFixed(2) + '%</td></tr>' +
      '<tr><td>Monthly payment at qualifying rate</td><td>' + money(o.qPmt) + '</td></tr>' +
      '<tr><td>Add-back ' + v.addback + '%: monthly rental income added to income</td><td>' + money(o.addbackInc) + '<br><small>Payment, property tax and 50% of strata count as debts</small></td></tr>' +
      '<tr><td>Offset ' + v.offset + '%: rent × ' + v.offset + '% − (payment + property tax + strata 50%)</td><td class="' + sign(o.offsetNet) + '">' + money(o.offsetNet) + '<br><small>' + (o.offsetNet >= 0 ? 'Surplus: some lenders add it to income' : 'Shortfall: counted as a debt') + '</small></td></tr>' +
      '</tbody></table></div><p class="hint">Lenders differ in the percentage and method (add-back or offset, whether property tax and heat are included). We can run the actual approval with your income and debts, lender by lender, in a consultation.' +
      (v.units >= 2 ? ' 2–4 unit rentals can also use CMHC Income Property insurance (max LTV 80%, 25 years).' : '') + '</p>';
    h += '<h3>' + v.hold + '-year hold: total return on sale</h3><div class="kpis">' + kpi('Total profit', money(P.profit), sign(P.profit), true) + kpi('Total ROI', pct(P.roi, 1), sign(P.profit)) + kpi('IRR (annual)', pct(P.irr, 1)) + '</div>';
    h += barsChart([['Cumulative cash flow', P.parts.cf, '#324CA8'], ['Principal repaid', P.parts.principal, '#6B83D6'], ['Appreciation', P.parts.appreciation, '#FACC15'],
      ['Selling costs', P.parts.sellCost, '#E58B8B'], ['Closing costs', P.parts.sunk, '#B91C1C']]);
    h += '<div class="scroll"><table><thead><tr><th>Period</th><th>Cumulative cash flow</th><th>Principal repaid</th><th>Appreciation</th><th>Total profit</th><th>ROI</th><th>IRR</th></tr></thead><tbody>' +
      [o.p5, o.p10].map(function (p, i) { var l = p.years[p.years.length - 1];
        return '<tr><td>' + (i ? 10 : 5) + ' years</td><td>' + money(l.cumCF) + '</td><td>' + money(l.principal) + '</td><td>' + money(l.appreciation) + '</td><td class="' + sign(p.profit) + '">' + money(p.profit) + '</td><td>' + pct(p.roi, 1) + '</td><td>' + pct(p.irr, 1) + '</td></tr>'; }).join('') +
      '</tbody></table></div>';
    var T = P.tax, t1 = T.rows[0].tax;
    h += '<h3>After-tax returns (estimate · ' + ownerWord(v) + ')</h3><div class="kpis">' + kpi('Year-1 tax', t1 < 0 ? 'Saving ' + money(-t1) : money(t1), t1 < 0 ? 'pos' : '') +
      kpi('After-tax monthly cash flow (year 1)', money(T.rows[0].cfAT / 12), sign(T.rows[0].cfAT), true) + kpi(v.hold + '-year after-tax profit', money(T.profit), sign(T.profit), true) + kpi('After-tax IRR (annual)', pct(T.irr, 1)) + '</div>';
    h += '<div class="scroll"><table><thead><tr><th>Period</th><th>Pre-tax profit</th><th>Tax while holding (− = saving)</th><th>Tax on sale</th><th>After-tax profit</th><th>After-tax ROI</th><th>After-tax IRR</th></tr></thead><tbody>' +
      [o.p5, o.p10].map(function (p, i) { var t = p.tax;
        return '<tr><td>' + (i ? 10 : 5) + ' years</td><td>' + money(p.profit) + '</td><td>' + money(t.totalTax - t.saleTax) + '</td><td>' + money(t.saleTax) + '</td><td class="' + sign(t.profit) + '">' + money(t.profit) + '</td><td>' + pct(t.roi, 1) + '</td><td>' + pct(t.irr, 1) + '</td></tr>'; }).join('') +
      '</tbody></table></div>' + taxNote(v);
    h += '<h3>Sensitivity: monthly cash flow by rate and vacancy</h3><div class="scroll"><table><thead><tr><th>Rate \\ vacancy</th>' + o.sens.vacs.map(function (x) { return '<th>' + x + '%</th>'; }).join('') + '</tr></thead><tbody>' +
      o.sens.grid.map(function (row, i) { return '<tr><td>' + o.sens.rates[i].toFixed(2) + '%' + (i === 1 ? ' (current)' : '') + '</td>' + row.map(function (c) { return '<td class="' + sign(c) + '">' + money(c) + '</td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table></div><p class="hint">If the renewal rate is higher in 5 years, look at the lower rows.</p>';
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
    function badge(x) { return x.binding === 'DSCR' ? '<span class="badge dscr">DSCR limit</span>' : '<span class="badge ltv">' + ltvWord + ' limit</span>'; }
    function nw(x) { return (o.v.netWorth >= x.nwReq ? '<span class="badge ok">Meets</span>' : '<span class="badge no">Short</span>') + '<br><small>Required ' + money(x.nwReq) + (x.insured ? ' (CMHC 25%, min $100k)' : ' (industry practice ' + o.v.convNwPct + '%)') + '</small>'; }
    function liq(x) {
      var b = x.postLiq < 0 ? '<span class="badge no">Equity short</span>' : x.liqReq > 0 ? (x.postLiq >= x.liqReq ? '<span class="badge ok">Meets</span>' : '<span class="badge no">Short</span>') : '';
      return money(x.postLiq) + ' ' + b + '<br><small>' + (x.postLiq < 0 ? 'Liquid assets are short of required equity by ' + money(-x.postLiq) + '' : x.liqReq > 0 ? 'Required ' + money(x.liqReq) + ' (industry practice ' + o.v.convLiqPct + '%)' : 'No published CMHC standard · lender discretion') + '</small>';
    }
    var cols = o.v.sOn ? [A, C, B] : [A, B];
    function row(label, f) { rows.push('<tr><td>' + label + '</td>' + cols.map(function (x) { return '<td>' + (x ? f(x) : '—') + '</td>'; }).join('') + '</tr>'); }
    row(ltvWord + ' / amortization / rate', function (x) { return x.ltvPct + '% / ' + x.amort + ' yrs / ' + x.rate.toFixed(2) + '%'; });
    row('Underwriting NOI (annual)', function (x) { return money(x.noi); });
    row(ltvWord + '-based limit', function (x) { return money(x.f.ltvLoan); });
    row('DSCR-based limit', function (x) { return money(x.f.dsLoan) + '<br><small>NOI ÷ ' + x.dscrMin.toFixed(2) + ': amount NOI can service' + (x.dscrNote ? '<br>DSCR ' + x.dscrNote : '') + '</small>'; });
    row('<b>Maximum loan (base)</b>', function (x) { return '<b>' + money(x.f.base) + '</b> ' + badge(x.f); });
    row('CMHC premium (added to loan)', function (x) { return x.insured ? money(x.f.premium) + '<br><small>' + x.f.premiumRate.toFixed(3) + '%</small>' : 'None'; });
    row('Total loan', function (x) { return money(x.f.total); });
    row('Lender, broker and CMHC fees', function (x) { return money(x.fees) + '<br><small>Lender ' + x.lenderFee + '% + broker ' + o.v.brokerFee + '%' + (x.insured ? ' + CMHC application' : '') + '</small>'; });
    row('Monthly payment', function (x) { return money(x.f.pmt); });
    row('Actual DSCR', function (x) { return times(x.f.dscr) + ' ' + (x.f.dscr >= x.dscrMin - 1e-6 ? '<span class="badge ok">Pass</span>' : '<span class="badge no">Fail</span>'); });
    row('<b>Equity required</b>', function (x) { return '<b>' + money(x.equity) + '</b>'; });
    row('Monthly cash flow (year 1)', function (x) { return '<span class="' + sign(x.cf) + '">' + money(x.cf / 12) + '</span>'; });
    row('Cash-on-cash (year 1)', function (x) { return pct(x.coc); });
    row('Borrower net worth requirement', nw);
    row('Liquid assets after closing', liq);
    row('5-year profit / ROI', function (x) { return money(x.p5.profit) + '<br><small>ROI ' + pct(x.p5.roi, 1) + ' · IRR ' + pct(x.p5.irr, 1) + '</small>'; });
    row('10-year profit / ROI', function (x) { return money(x.p10.profit) + '<br><small>ROI ' + pct(x.p10.roi, 1) + ' · IRR ' + pct(x.p10.irr, 1) + '</small>'; });
    row('<b>Year-1 tax (' + ownerWord(o.v) + ')</b>', function (x) { var t = x.p10.tax.rows[0].tax; return t < 0 ? 'Saving ' + money(-t) : money(t); });
    row('After-tax monthly cash flow (year 1)', function (x) { var c = x.p10.tax.rows[0].cfAT; return '<span class="' + sign(c) + '">' + money(c / 12) + '</span>'; });
    row('After-tax 5-year profit / IRR', function (x) { var t = x.p5.tax; return money(t.profit) + '<br><small>ROI ' + pct(t.roi, 1) + ' · IRR ' + pct(t.irr, 1) + '</small>'; });
    row('<b>After-tax 10-year profit / IRR</b>', function (x) { var t = x.p10.tax; return '<b>' + money(t.profit) + '</b><br><small>ROI ' + pct(t.roi, 1) + ' · IRR ' + pct(t.irr, 1) + ' · tax on sale ' + money(t.saleTax) + '</small>'; });
    var cn = '<p class="hint"><b>Net worth and liquidity:</b> CMHC publishes only net worth of 25% of the loan (minimum $100,000). The conventional net worth of ' + o.v.convNwPct + '% and post-closing liquidity of ' + o.v.convLiqPct + '% are industry practice and vary by lender. Most Canadian commercial loans carry personal guarantees, so guarantors’ assets are reviewed too (OSFI commercial real estate lending notice).</p>';
    return '<div class="scroll"><table><thead><tr><th>Item</th><th>Conventional</th>' + (o.v.sOn ? '<th>CMHC standard insurance</th>' : '') + '<th>MLI Select' + (B ? ' (' + o.mp.tier + '-point tier)' : '') + '</th></tr></thead><tbody>' + rows.join('') + '</tbody></table></div>' + cn + taxNote(o.v);
  }
  function compareCharts(o) {
    var A = o.conv, B = o.mli, C = o.std, H = o.v.hold, labels = [];
    for (var t = 0; t <= H; t++) labels.push(t + ' yr');
    function series(x) {
      var p = H === 10 ? x.p10 : x.p5;
      return [0].concat(p.years.map(function (y) { return y.cumCF; }));
    }
    function roiSeries(x) {
      var p = H === 10 ? x.p10 : x.p5;
      return [0].concat(p.years.map(function (y) { return x.equity > 0 ? y.totalReturn / x.equity * 100 : 0; }));
    }
    var s = [{ name: 'Conventional', color: '#14161F', data: series(A) }], s2 = [{ name: 'Conventional', color: '#14161F', data: roiSeries(A) }];
    if (C) { s.push({ name: 'CMHC standard', color: '#B07A2A', data: series(C) }); s2.push({ name: 'CMHC standard', color: '#B07A2A', data: roiSeries(C) }); }
    if (B) { s.push({ name: 'MLI Select', color: '#324CA8', data: series(B) }); s2.push({ name: 'MLI Select', color: '#324CA8', data: roiSeries(B) }); }
    var h = '<h3>Cumulative cash flow</h3>' + lineChart(s, labels, function (v) { return Math.abs(v) >= 1e6 ? '$' + (v / 1e6).toFixed(1) + 'M' : '$' + Math.round(v / 1000) + 'k'; });
    h += '<h3>Cumulative return on equity invested (pre-tax, before sale, including principal and appreciation)</h3>' + lineChart(s2, labels, function (v) { return v.toFixed(0) + '%'; });
    if (B) {
      var pa = H === 10 ? A.p10 : A.p5, pb = H === 10 ? B.p10 : B.p5, cross = null;
      for (var i = 0; i < H; i++) if (pb.years[i].cumCF >= pa.years[i].cumCF) { cross = i + 1; break; }
      h += '<div class="info"><p><b>Cash flow crossover:</b> ' + (cross ? 'MLI Select’s cumulative cash flow overtakes conventional in year ' + cross + '.' :
        H + ' years: none. MLI Select’s cumulative cash flow stays below conventional over the whole period (a larger loan means larger payments, or the affordable-rent loss is large).') +
        '</p><p>MLI Select carries a premium and an affordable-rent loss, but needs less equity, so the same money can earn a higher return. Read both charts together.</p></div>';
    }
    return h;
  }
  function optionSteps(S, label, x, ltvWord, o2v) {
    S.push([label]);
    if (!x) { S.push(['MLI Select', 'Under 50 points', 'Not eligible']); return; }
    S.push(['Monthly effective rate', x.variable ? 'Annual rate ÷ 12' : '(1 + ' + x.rate + '%/2)^(1/6) − 1', (x.f.rm * 100).toFixed(5) + '%']);
    S.push([ltvWord + '-based limit', 'Lending value × ' + x.ltvPct + '%', money(x.f.ltvLoan)]);
    if (x.dscrNote) S.push(['Minimum DSCR', x.dscrNote, x.dscrMin.toFixed(2)]);
    S.push(['DSCR-based monthly payment limit', 'NOI ÷ ' + x.dscrMin.toFixed(2) + ' ÷ 12', money(x.noi / x.dscrMin / 12, 2)]);
    S.push(['DSCR-based loan limit', 'Payment limit × (1 − (1+r)^−n) ÷ r, n=' + x.f.n + (x.insured ? ' (total loan including premium)' : ''), money(x.f.dsLoan)]);
    if (x.insured) {
      S.push(['Premium rate', 'Base rate (LTV ' + (x.f.ltvActual * 100).toFixed(1) + '% band) + amortization surcharge ' + RF.amortSurcharge(x.amort, R.premium.surchargePer5).toFixed(2) + '%, × (1 − discount ' + x.discount + '%)', x.f.premiumRate.toFixed(3) + '%']);
      S.push(['Base loan', 'min(' + ltvWord + ' limit, DSCR limit ÷ (1 + premium rate))', money(x.f.base) + ' (' + (x.f.binding === 'DSCR' ? 'DSCR' : ltvWord) + ' limit)']);
      S.push(['Premium', 'Base loan × premium rate (added to loan)', money(x.f.premium)]);
    } else {
      S.push(['Maximum loan', 'min(' + ltvWord + ' limit, DSCR limit)', money(x.f.base) + ' (' + (x.f.binding === 'DSCR' ? 'DSCR' : ltvWord) + ' limit)']);
    }
    S.push(['Monthly payment', 'Total loan × r(1+r)^n ÷ ((1+r)^n − 1)', money(x.f.pmt, 2)]);
    S.push(['Fees', 'Base loan × (lender ' + x.lenderFee + '% + broker ' + o2v.brokerFee + '%)' + (x.insured ? ' + CMHC application fee' : ''), money(x.fees)]);
    S.push(['Equity required', x.equityFormula, money(x.equity)]);
    S.push(['Annual cash flow', 'NOI − monthly payment × 12', money(x.cf)]);
    S.push(['Cash-on-cash', 'Annual cash flow ÷ equity required', pct(x.coc)]);
    S.push(x.insured ? ['Net worth requirement (CMHC)', 'max(total loan × 25%, $100,000)', money(x.nwReq)] : ['Net worth requirement (industry practice)', 'Total loan × ' + o2v.convNwPct + '%', money(x.nwReq)]);
    S.push(['Liquid assets after closing', 'Liquid assets ' + money(o2v.liquid) + ' − equity required', money(x.postLiq)]);
    if (x.liqReq > 0) S.push(['Liquidity requirement (industry practice)', 'Total loan × ' + o2v.convLiqPct + '%', money(x.liqReq)]);
    var p = x.p10, l = p.years[9];
    S.push(['Value after 10 years', 'Lending value × (1 + value growth)^10', money(l.value)]);
    S.push(['10-year profit', 'Cumulative cash flow + (value − selling costs − balance) − equity', money(p.profit)]);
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
      x.equityFormula = 'Price + renovation + due diligence + PTT + fees − base loan';
      var acq = v.price + o.ptt.total + o.dd;
      x.tx = taxParams(v, acq + v.capex, acq * v.bldgPct / 100 + v.capex, x.fees + x.f.premium);
      x.tx.acbLabel = 'Price + PTT + due diligence and legal + renovation';
      x.tx.depLabel = '(price + PTT + due diligence) × building share ' + v.bldgPct + '% + renovation';
      projectOpt(x, o.value, o.basis, v); } });
    o.nwReqLabel = true;
    S.push(['1. Common']);
    S.push(['Lender’s value', v.lendValue > 0 ? 'Entered directly' : 'Price + renovation', money(o.value)]);
    S.push(['PTT', v.pbr ? 'Purpose-built rental exemption' : '1% / 2% / 3% / +2% on residential over $3M', money(o.ptt.total)]);
    S.push(['Due diligence and legal', 'Appraisal + ESA + BCA + energy audit + legal', money(o.dd)]);
    S.push(['Gross scheduled rent (GSR)', v.units + ' units × ' + money(rent) + ' × 12', money(o.gsr)]);
    S.push(['Conventional NOI', 'GSR × (1 − vacancy ' + v.vac + '%) × (1 − expense ratio ' + v.expRatio + '%) − reserve × units', money(o.conv.noi)]);
    if (o.mli) {
      S.push(['MLI points', 'Affordability ' + v.aff + (v.aff20 && v.aff ? ' + 20-yr commitment 30' : '') + ' + energy ' + v.energy + ' + accessibility ' + v.access, o.mp.pts + ' pts → ' + o.mp.tier + '-point tier']);
      S.push(['Affordable-rent loss', 'GSR × unit share ' + (o.affShare * 100) + '% × discount ' + v.gapPct + '%', money(-o.mliLoss)]);
      S.push(['MLI NOI', 'Same calculation on (GSR − loss)', money(o.mli.noi)]);
    }
    optionSteps(S, '2. Conventional', o.conv, 'LTV', v);
    if (o.std) optionSteps(S, '2-1. CMHC standard insurance', o.std, 'LTV', v);
    optionSteps(S, '3. MLI Select', o.mli, 'LTV', v);
    taxSteps(S, '4. After tax (conventional, 10 years)', o.conv.tx, o.conv.p10, v);
    if (o.mli) taxSteps(S, '5. After tax (MLI Select, 10 years)', o.mli.tx, o.mli.p10, v);
    return o;
  }
  // CMHC 일반 보험 최소 DSCR (업계 자료·2017 CMHC 안내 기준, 공식 확인 필요)
  function stdDscrAuto(v) {
    if (Math.round(v.units) <= 6) return v.sPurpose === 'refi' ? 1.20 : 1.10;
    return v.sTerm >= 10 ? 1.20 : 1.30;
  }
  function stdDscr(v) { return v.sDscr > 0 ? v.sDscr : stdDscrAuto(v); }
  function stdDscrNote(v) {
    return v.sDscr > 0 ? 'Entered directly' : 'Auto: ' + (Math.round(v.units) <= 6 ? '5–6 units ' + (v.sPurpose === 'refi' ? 'Refinance' : 'Purchase') : '7+ units · term ' + (v.sTerm >= 10 ? '10 years or more' : 'under 10 years')) + ' (confirm with CMHC)';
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
    h += '<div class="kpis">' + kpi('Conventional monthly cash flow', money(A.cf / 12), sign(A.cf), true) + kpi('MLI monthly cash flow', B ? money(B.cf / 12) : 'Not eligible', B ? sign(B.cf) : '', true) +
      kpi('Highest cash-on-cash', (best === B ? 'MLI ' : best === C ? 'CMHC standard ' : 'Conventional ') + pct(best.coc, 1)) +
      kpi('Conventional equity', money(A.equity)) + kpi('MLI equity', B ? money(B.equity) : '—') + kpi('Cap rate (conventional NOI)', pct(A.noi / o.value)) + '</div>';
    h += '<div class="info"><p><b>MLI Select points:</b> ' + o.mp.pts + ' pts → ' + (o.mp.tier ? o.mp.tier + '-point tier (premium discount ' + R.mli.tiers[o.mp.tier].discount + '%, max LTV ' + R.mli.tiers[o.mp.tier].ltvExisting + '%, ' + R.mli.tiers[o.mp.tier].amort + ' yrs)' : 'Under 50 points, so not eligible for MLI Select') + '</p>' +
      (B ? '<p>Affordable-rent loss per year: ' + money(o.mliLoss) + ' (' + (o.affShare * 100) + '% of units at ' + v.gapPct + '% below market)</p>' : '') + '</div>';
    h += '<h3>Financing side by side (conventional' + (v.sOn ? ' · CMHC standard' : '') + ' · MLI Select)</h3>' + compareTable(o, 'LTV');
    if (v.closeDays < 90) h += '<div class="warn"><p><b>' + v.closeDays + ' days to closing:</b> CMHC review (including appraisal, ESA and BCA) usually takes months. If closing is tight, consider buying with a conventional or bridge loan first, then refinancing into MLI Select after the renovation and lease-up. The refinance is underwritten again on the appraisal and stabilized NOI.</p></div>';
    if (v.pbr) h += '<div class="warn">The PTT purpose-built rental exemption applies only to a newly built building transferred for rental for the first time (not a resale). Turn it off for an existing building.</div>';
    if (v.rentBasis === 'new') h += '<p class="hint">When underwriting on post-renovation rents, lenders usually reduce the loan or hold back funds until the building is stabilized (leased up). Existing tenants’ rents cannot be raised right away because of the annual limit (2.3% in 2026).</p>';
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
      x.equityFormula = 'Total project cost + land PTT + fees' + (x.gst ? ' + GST' : '') + ' − base loan';
      var bshare = (x.tpc - v.land) / x.tpc;
      x.tx = taxParams(v, x.tpc + o.ptt.total + x.gst, (x.tpc - v.land) + x.gst * bshare, x.fees + x.f.premium);
      x.tx.acbLabel = 'Total project cost + land PTT' + (x.gst ? ' + GST' : '');
      x.tx.depLabel = 'Total project cost − land (interest and soft costs during construction are part of building cost)' + (x.gst ? ' + building share of GST' : '');
      projectOpt(x, x.value, x.tpc, v); } });
    S.push(['1. Total project cost (conventional)']);
    S.push(['Hard costs', v.sqft.toLocaleString() + ' sq.ft × $' + v.hardPsf, money(cc.hard)]);
    S.push(['Soft costs', 'Hard costs × ' + v.softPct + '%', money(cc.soft)]);
    S.push(['Contingency', '(hard + soft) × ' + v.contPct + '%', money(cc.cont)]);
    S.push(['Interest during construction (estimate)', '(land + construction + legal) × ' + v.cLtcC + '% × ' + v.cRateC + '% × ' + v.months + '/12 × average draw ' + v.drawPct + '%', money(cc.interest)]);
    S.push(['Total project cost (TPC)', 'Land + hard + soft + contingency + legal + interest', money(cc.tpc)]);
    S.push(['Land PTT', 'Based on land price (the purpose-built rental exemption applies only when a completed building is transferred)', money(o.ptt.total)]);
    S.push(['2. Value on completion']);
    S.push(['NOI', v.units + ' units × ' + money(v.rent) + ' × 12 × (1 − vacancy) × (1 − expense ratio) − reserve', money(c.noi)]);
    S.push(['Completed value', 'NOI ÷ exit cap rate ' + v.exitCap + '%', money(o.valueConv)]);
    S.push(['Yield on Cost', 'NOI ÷ total project cost', pct(c.noi / cc.tpc)]);
    S.push(['Development profit', 'Completed value − total project cost', money(o.valueConv - cc.tpc)]);
    S.push(['Loan basis', 'min(total project cost, completed value)', money(Math.min(cc.tpc, o.valueConv))]);
    if (o.mli) {
      S.push(['MLI points', 'Affordability ' + v.aff + (v.aff20 && v.aff ? ' + 20-yr commitment 30' : '') + ' + energy ' + v.energy + ' + accessibility ' + v.access, o.mp.pts + ' pts → ' + o.mp.tier + '-point tier']);
      S.push(['MLI total project cost', 'Hard costs with extra energy cost of ' + (v.energy ? v.energyCost : 0) + '%', money(o.costMli.tpc)]);
      S.push(['Affordable-rent loss', 'GSR × ' + (o.affShare * 100) + '% × ' + v.gapPct + '%', money(-o.mliLoss)]);
      S.push(['MLI completed value', 'MLI NOI ÷ cap rate', money(o.mli.value)]);
    }
    optionSteps(S, '3. Conventional', o.conv, 'LTC', v);
    if (o.std) optionSteps(S, '3-1. CMHC standard insurance', o.std, 'LTC', v);
    optionSteps(S, '4. MLI Select', o.mli, 'LTC', v);
    S.push(['GST (self-supply)', v.gstReb ? '100% new purpose-built rental rebate applied → 0' : 'Completed value (including land) × ' + R.tax.gst + '% (paid when renting starts, no rebate)', money(o.conv.gst)]);
    taxSteps(S, '5. After tax (conventional, 10 years)', o.conv.tx, o.conv.p10, v);
    if (o.mli) taxSteps(S, '6. After tax (MLI Select, 10 years)', o.mli.tx, o.mli.p10, v);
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
    h += '<div class="kpis">' + kpi('Total project cost', money(cc.tpc), '', true) + kpi('Completed value', money(o.valueConv), '', true) + kpi('Development profit', money(o.valueConv - cc.tpc), sign(o.valueConv - cc.tpc), true) +
      kpi('Yield on Cost', pct(A.noi / cc.tpc)) + kpi('Conventional equity', money(A.equity)) + kpi('MLI equity', B ? money(B.equity) : '—') + '</div>';
    var yoc = A.noi / cc.tpc, spread = yoc - v.exitCap / 100;
    h += '<div class="' + (spread < 0.0075 ? 'warn' : 'info') + '"><p><b>Development margin:</b> Yield on Cost ' + pct(yoc) + ' − exit cap rate ' + v.exitCap.toFixed(2) + '% = ' + (spread * 100).toFixed(2) + ' pts. ' +
      (spread < 0.0075 ? 'Below about 1 pt, there is little room for cost overruns or higher rates. New BC rentals often show a negative margin because of land and construction costs; the numbers usually work only with cheap land or support such as MLI Select and the PTT exemption.' : 'A margin of 1–1.5 pts or more is usually considered comfortable.') + '</p></div>';
    h += '<div class="info"><p><b>MLI Select points:</b> ' + o.mp.pts + ' pts → ' + (o.mp.tier ? o.mp.tier + '-point tier (max LTC 95%, ' + R.mli.tiers[o.mp.tier].amort + ' yrs, premium discount ' + R.mli.tiers[o.mp.tier].discount + '%)' : 'Under 50 points, so not eligible for MLI Select') + '</p>' +
      (B ? '<p>MLI total project cost with energy upgrade: ' + money(B.tpc) + ', affordable-rent loss per year: ' + money(o.mliLoss) + '</p>' : '') + '</div>';
    h += '<h3>Financing side by side (conventional' + (v.sOn ? ' · CMHC standard' : '') + ' · MLI Select, after completion and term-loan conversion)</h3>' + compareTable(o, 'LTC');
    if (!v.gstReb) h += '<div class="warn"><p><b>GST self-supply:</b> If you build and rent, you pay 5% GST on the completed value (including land) when renting starts (conventional case: ' + money(A.gst) + '). If the purpose-built rental requirements are met (4+ units, 90%+ long-term rentals, etc.) it is rebated 100%.</p></div>';
    else h += '<p class="hint">GST: assumes the 100% rebate for new purpose-built rental housing (construction started 2023-09-14 to 2030, completed by 2035, 4+ units, 90%+ long-term rentals). If the project does not qualify, untick the box in the tax section.</p>';
    h += '<p class="hint">During construction you use an interest-only construction loan, which converts to a term loan after completion and lease-up. Returns are calculated from completion, so the actual IRR is lower by the time your equity is tied up during construction.</p>';
    h += compareCharts(o);
    h += stepsHtml(o.steps);
    return h;
  }

  // ---------- 요약 텍스트 (상담 요청용) ----------
  function summary(c, o) {
    var v = o.v, L = [];
    L.push('[Mortgageajae rental feasibility simulation] ' + CASES[c].title);
    L.push('Created: ' + new Date().toISOString().slice(0, 10) + ' / ' + location.href.split('#')[0]);
    L.push('');
    L.push('■ Inputs');
    CASES[c].groups.forEach(function (g) { g[1].forEach(function (f) {
      var val = v[f[0]], o2 = f[3] || {};
      if (o2.sel) { var s = o2.sel.filter(function (x) { return String(x[0]) === String(val); })[0]; val = s ? s[1] : val; }
      if (o2.chk) val = val ? 'Yes' : 'No';
      L.push('- ' + f[1] + ': ' + (typeof val === 'number' ? val.toLocaleString('en-CA') : val));
    }); });
    L.push('');
    L.push('■ Results');
    if (c === 'res') {
      L.push('- Total cash needed: ' + money(o.cash) + ' (PTT ' + money(o.ptt.total) + ')');
      L.push('- Monthly payment: ' + money(o.pmt) + ' / monthly cash flow: ' + money(o.cf / 12));
      L.push('- Cap ' + pct(o.cap) + ' / CoC ' + pct(o.coc) + ' / DSCR ' + times(o.dscr));
      L.push('- Qualifying rate ' + o.qRate.toFixed(2) + '% monthly payment ' + money(o.qPmt));
      L.push('- ' + v.hold + '-year total profit ' + money(o.p.profit) + ' / ROI ' + pct(o.p.roi, 1) + ' / IRR ' + pct(o.p.irr, 1));
      L.push('- After tax (' + ownerWord(v) + ', estimate): monthly cash flow ' + money(o.p.tax.rows[0].cfAT / 12) + ' / ' + v.hold + '-year profit ' + money(o.p.tax.profit) + ' / IRR ' + pct(o.p.tax.irr, 1));
    } else {
      [['Conventional', o.conv]].concat(v.sOn ? [['CMHC standard insurance', o.std]] : []).concat([['MLI Select', o.mli]]).forEach(function (p) {
        var x = p[1];
        if (!x) { L.push('- ' + p[0] + ': ' + (p[0] === 'MLI Select' ? 'Not eligible (points ' + o.mp.pts + ')' : 'Cannot calculate')); return; }
        L.push('- ' + p[0] + ': loan ' + money(x.f.total) + ' (' + (x.f.binding === 'DSCR' ? 'DSCR' : 'LTV/LTC') + ' limit), equity ' + money(x.equity) +
          ', monthly cash flow ' + money(x.cf / 12) + ', DSCR ' + times(x.f.dscr) + ', 10-year ROI ' + pct(x.p10.roi, 1) +
          ', after tax (' + ownerWord(v) + ') 10-year profit ' + money(x.p10.tax.profit) + ' IRR ' + pct(x.p10.tax.irr, 1));
      });
      if (c === 'nb') L.push('- Total project cost ' + money(o.costConv.tpc) + ' / completed value ' + money(o.valueConv));
    }
    L.push('');
    L.push('※ Estimates for reference only. Actual approval, rates and premiums are set by lender and CMHC underwriting and the appraisal.');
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
      sdo.textContent = '→ DSCR applied ' + stdDscr(vv).toFixed(2) + ' (' + stdDscrNote(vv) + ')';
    }
    ['income', 'income2'].forEach(function (k) {
      var io = $('#' + c + '-' + k + '-out'), iv = $('#' + c + '-' + k);
      if (io && iv) io.textContent = '→ Current marginal rate ' + RF.margAt(+iv.value || 0, R.tax.brackets).toFixed(2) + '% (can rise once rental income is added)';
    });
    var v = read(c), o = c === 'res' ? calcRes(v) : c === 'ex' ? calcEx(v) : calcNb(v);
    last[c] = o;
    var html = c === 'res' ? renderRes(o) : c === 'ex' ? renderEx(o) : renderNb(o);
    var addr = ['jb', 'mortgageajae.ca'].join('@');
    html += '<div class="rf-cta"><button type="button" class="p" data-act="mail">Request a pre-screening review with these results</button><button type="button" class="s" data-act="copy">Copy results as text</button></div><p class="toast" id="rf-toast-' + c + '" aria-live="polite"></p>';
    var out = $('#rf-out-' + c);
    var open = out.querySelector('details.steps') && out.querySelector('details.steps').open;
    out.innerHTML = html;
    if (open) out.querySelector('details.steps').open = true;
    out.querySelector('[data-act=mail]').onclick = function () {
      var body = summary(c, last[c]);
      copy(body, c, 'Opening your email app. If the message is empty, paste the text copied to your clipboard.');
      var b = body;
      location.href = 'mailto:' + addr + '?subject=' + encodeURIComponent('[Pre-screening review request] ' + CASES[c].title) + '&body=' + encodeURIComponent(b);
    };
    out.querySelector('[data-act=copy]').onclick = function () { copy(summary(c, last[c]), c, 'Copied. Paste it into a consultation request or an email.'); };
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
