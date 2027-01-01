/* 자동 생성: tools/build_rental_en.py 가 rules.js 를 영어로 바꾼 파일. 직접 고치지 말 것. */
/* 규정·기본값. 숫자를 바꾸면 CHECKED 날짜와 출처도 같이 고친다. (2026-12-18 확인) */
(function (root) {
  'use strict';
  root.RF_RULES = {
    CHECKED: '2026-12-22',
    // OSFI 최소 적격금리(Uninsured): max(계약금리+2%, 5.25%)
    stress: { add: 2, floor: 5.25 },
    // CMHC 멀티유닛(표준 임대·MLI Select) 보험료, 2025-07-14 시행표. LTV 이하(max)일 때 rate(%)
    // construction: 건축 자금(Construction financing), other: 매입·재융자 등(All other loan purposes)
    // 90% 초과 구간은 MLI Select만 가능
    premium: {
      construction: [{ max: 65, rate: 3.25 }, { max: 70, rate: 3.75 }, { max: 75, rate: 4.25 }, { max: 80, rate: 5.00 },
        { max: 85, rate: 6.00 }, { max: 90, rate: 6.75 }, { max: 95, rate: 7.00 }],
      other: [{ max: 65, rate: 2.60 }, { max: 70, rate: 2.85 }, { max: 75, rate: 3.35 }, { max: 80, rate: 4.35 },
        { max: 85, rate: 5.35 }, { max: 90, rate: 5.90 }, { max: 95, rate: 6.15 }],
      surchargePer5: 0.25 // 25년 초과 5년마다 +0.25%
    },
    // MLI Select 점수 등급: 할인율(보험료+할증에 곱), 최대 LTV(기존)/LTC(신축), 최대 상환기간
    mli: {
      tiers: {
        50: { discount: 10, ltvExisting: 85, ltcNew: 95, amort: 40 },
        70: { discount: 20, ltvExisting: 95, ltcNew: 95, amort: 45 },
        100: { discount: 30, ltvExisting: 95, ltcNew: 95, amort: 50 }
      },
      minDscr: 1.10,
      // 저렴한 임대료(중위 임차가구 소득의 30% 이하) 유닛 비율 → 점수. 최소 10년 약정, 20년 이상이면 +30점
      affordability: { existing: { 50: 40, 70: 60, 100: 80 }, newBuild: { 50: 10, 70: 15, 100: 25 }, bonus20yr: 30 },
      // 에너지: 신축은 2020 NBC Tier 1 대비 20/40/70% 개선(NECB는 25/50/60%), 기존은 15/25/40% 감소 → 20/35/50점
      energy: { existing: { 20: 15, 35: 25, 50: 40 }, newBuild: { 20: 20, 35: 40, 50: 70 } },
      accessibility: [0, 20, 30],
      netWorth: { pct: 25, min: 100000 },
      // 신청 수수료: 진행 인출 2회 이하 기준 100유닛까지 유닛당 $150, 이후 $100, 대출당 최대 $50,000
      appFee: { first100: 150, after: 100, cap: 50000 }
    },
    rentCap: { 2025: 3.0, 2026: 2.3, 2027: 2.2 }, // BC 최대 렌트 인상률(기존 세입자)
    // 세금 (2026-12-19 확인, CRA·Finance·gov.bc.ca)
    // inclusion: 자본이득 포함률 50% (2/3 인상안 철회). firstFactor: 2025년 이후 취득·2034년 전 사용 시작 자산의
    //   가속 감가상각(RII) — 반년 규칙 없이 첫해 정상률 × 1.5 (2030년 이후 사용 시작분은 단계 축소).
    // 법인 수동 임대소득: 연방 38.67%(28% + 추가 환급세 10 2/3%) + BC 12% = 50.67%, 환급 30.67%p(배당 $100당 $38.33 한도).
    // defaults.marg: 2026 BC+연방 과세소득 $117,045~$140,430 구간 38.29%, divRate: 같은 구간 비적격배당 31.40%.
    // gst: 신축 임대 self-supply 5% (BC는 HST 없음).
    tax: { inclusion: 50, firstFactor: 1.5, gst: 5, defaults: { marg: 38.29, income: 130000, corpRate: 50.67, refund: 30.67, divRate: 31.4 },
      // 2026 BC+연방 합산 한계세율 (일반소득), [구간 상한, %]. CRA 2026 세율 기준으로 계산, 연방 BPA 감소분 제외. 2026-12-19 확인
      brackets: [[50363, 19.60], [58523, 21.70], [100728, 28.20], [115648, 31.00], [117045, 32.79], [140430, 38.29],
        [181440, 40.70], [190405, 43.70], [258482, 45.80], [265545, 49.80], [Infinity, 53.50]] },
    sources: [
      ['BC Property Transfer Tax rates', 'https://www2.gov.bc.ca/gov/content/taxes/property-taxes/property-transfer-tax'],
      ['BC PTT purpose-built rental exemption', 'https://www2.gov.bc.ca/gov/content/taxes/property-taxes/property-transfer-tax/exemptions/purpose-built-rental-exemption'],
      ['OSFI minimum qualifying rate (stress test)', 'https://www.osfi-bsif.gc.ca/en/supervision/financial-institutions/banks/minimum-qualifying-rate-uninsured-mortgages'],
      ['CMHC MLI Select', 'https://www.cmhc-schl.gc.ca/professionals/project-funding-and-mortgage-financing/mortgage-loan-insurance/multi-unit-insurance/mliselect'],
      ['CMHC multi-unit fees and premiums (effective 2025-07-14)', 'https://www.cmhc-schl.gc.ca/media-newsroom/notices/2025/cmhc-to-update-multi-unit-mortgage-loan-insurance-premiums'],
      ['CMHC Income Property (2–4 unit rentals)', 'https://www.cmhc-schl.gc.ca/professionals/project-funding-and-mortgage-financing/mortgage-loan-insurance/mortgage-loan-insurance-homeownership-programs/income-property'],
      ['BC rent increase limit', 'https://www2.gov.bc.ca/gov/content/housing-tenancy/residential-tenancies/rent-rtb/rent-increases'],
      ['BC Speculation and Vacancy Tax rates', 'https://www2.gov.bc.ca/gov/content/taxes/speculation-vacancy-tax/how-tax-works/tax-rates'],
      ['BC short-term rental rules', 'https://www2.gov.bc.ca/gov/content/housing-tenancy/short-term-rentals/short-term-rental-legislation'],
      ['CRA rental income guide T4036 (CCA, deductible expenses)', 'https://www.canada.ca/en/revenue-agency/services/forms-publications/publications/t4036/rental-income.html'],
      ['CRA 2026 personal income tax rates', 'https://www.canada.ca/en/revenue-agency/services/tax/individuals/tax-rates-brackets/current-year.html'],
      ['CRA corporation tax rates', 'https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/corporations/corporation-tax-rates.html'],
      ['CRA purpose-built rental housing GST rebate', 'https://www.canada.ca/en/revenue-agency/services/forms-publications/publications/19-3-9/purpose-built-rental-housing-rebate.html'],
      ['BC Home Flipping Tax', 'https://www2.gov.bc.ca/gov/content/taxes/income-taxes/bc-home-flipping-tax/calculate-your-tax'],
      // 기본값·샘플 시장 자료 (2026-12-22 확인)
      ['Bank of Canada prime rate and 5-year bond yield', 'https://www.bankofcanada.ca/rates/interest-rates/canadian-bonds/'],
      ['Avison Young Q3 2026 commercial mortgage spreads (MPA report)', 'https://www.mpamag.com/ca/specialty/commercial/what-persistently-high-bond-yields-could-mean-for-the-commercial-mortgage-market/593713'],
      ['nesto 5-year fixed rates', 'https://www.nesto.ca/mortgage-rates/fixed/5-year/'],
      ['CMHC Rental Market Report 2026 (rents, vacancy)', 'https://www.cmhc-schl.gc.ca/professionals/housing-markets-data-and-research/market-reports/rental-market-reports-major-centres'],
      ['Rentals.ca National Rent Report (2026-11)', 'https://rentals.ca/national-rent-report'],
      ['Fraser Valley benchmark prices (CREA)', 'https://creastats.crea.ca/board/fras'],
      ['City of Vancouver 2026 property tax rates (council report)', 'https://council.vancouver.ca/20260505/documents/r2.pdf'],
      ['Altus Group 2026 Canadian Cost Guide', 'https://www.altusgroup.com/featured-insights/canadian-cost-guide/'],
      ['Saanich 2026 financial feasibility analysis (hard, soft, contingency costs)', 'https://www.saanich.ca/assets/News~and~Events/Financial%20Feasibility%20Analysis%20-%20TBP%20(2026).pdf'],
      ['Nanaimo 2026 rental feasibility analysis', 'https://www.nanaimo.ca/docs/property-development/community-planning/rental-tenant-relocation-assistance/2026-05-29-financial-analysis-for-rtra_final.pdf'],
      ['CMHC Standard Rental Housing (multi-unit insurance)', 'https://www.cmhc-schl.gc.ca/professionals/project-funding-and-mortgage-financing/mortgage-loan-insurance/multi-unit-insurance/standard-rental-housing'],
      ['CMHC multi-unit fees and premiums (PDF, 2025)', 'https://assets.cmhc-schl.gc.ca/sf/project/cmhc/pdfs/content/en/fees-and-premiums.pdf'],
      ['Finance Canada: 5–50 unit insurance product criteria (from 2027-02-01)', 'https://www.canada.ca/en/department-finance/news/2026/11/mortgage-insurance-rule-changes-to-support-missing-middle-housing.html'],
      ['OSFI commercial real estate lending notice (borrower and guarantor liquidity, net worth)', 'https://osfi-bsif.gc.ca/Eng/fi-if/rg-ro/gdn-ort/gl-ld/Pages/cre-ric-let.aspx'],
      ['Max Capital: commercial underwriting (net worth at least the loan, liquidity about 10%, common practice)', 'https://maxcap.ca/commericial-underwriting-101/'],
      ['BC Standardized Housing Design Class D cost estimates (2024)', 'https://www2.gov.bc.ca/assets/gov/farming-natural-resources-and-industry/construction-industry/building-codes-and-standards/reports/bc_std_des_class_d_estimates_v1.pdf']
    ]
  };
})(typeof window !== 'undefined' ? window : this);
