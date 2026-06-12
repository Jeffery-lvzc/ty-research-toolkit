const ExcelGenerator = require('./excel-generator');

/**
 * 生成 DCF 估值模型 Excel 文件
 * 包含 8 个 Sheet：历史数据、利润表预测、资产负债表预测、现金流量表预测、
 * DCF估值、三情景、敏感性分析、估值结论
 *
 * @param {Object} data - 估值模型输入数据（JSON 结构）
 * @param {string} outputPath - 输出目录路径
 * @returns {Promise<string>} 生成的文件完整路径
 */
async function generateValuationModel(data, outputPath) {
  const filename = `${data.companyName}_DCF估值模型_${data.analysisDate}.xlsx`;
  const gen = new ExcelGenerator(filename);

  // === Phase 1: 核心计算 ===
  const forecast = _buildForecast(data);
  const waccResult = _calcWACC(data.assumptions.wacc);
  const dcfResult = _calcDCF(forecast.fcffs, waccResult.wacc, data.assumptions.terminal, data.shareInfo);
  const scenarios = _calcScenarios(data, forecast, waccResult);
  const sensitivity = _calcSensitivity(forecast.fcffs, data);

  // === Phase 2: 生成 8 个 Sheet ===
  _buildHistoricalSheet(gen, data);
  _buildIncomeForecastSheet(gen, data, forecast);
  _buildBalanceForecastSheet(gen, data, forecast);
  _buildCashflowForecastSheet(gen, data, forecast);
  _buildDCFSheet(gen, data, forecast, waccResult, dcfResult);
  _buildScenarioSheet(gen, data, scenarios);
  _buildSensitivitySheet(gen, data, sensitivity);
  _buildConclusionSheet(gen, data, dcfResult, scenarios);

  return await gen.save(outputPath);
}

// =====================================================================
// 核心计算函数
// =====================================================================

/**
 * 构建预测数据：利润表 + 资产负债表 + 现金流量表 + FCFF
 */
function _buildForecast(data) {
  const { assumptions, historicalData, forecastYears } = data;
  const base = assumptions.base;
  const lastRevenue = historicalData.income.revenue[historicalData.income.revenue.length - 1];
  const lastTotalAssets = historicalData.balance.totalAssets[historicalData.balance.totalAssets.length - 1];
  const lastTotalLiabilities = historicalData.balance.totalLiabilities[historicalData.balance.totalLiabilities.length - 1];
  const lastNetEquity = historicalData.balance.netEquity[historicalData.balance.netEquity.length - 1];

  const n = forecastYears.length;

  // 利润表预测
  const revenues = [];
  const cogsList = [];
  const grossProfits = [];
  const sellingExps = [];
  const adminExps = [];
  const rdExps = [];
  const ebits = [];
  const taxes = [];
  const netProfits = [];
  const ebiats = []; // EBIT * (1 - T)

  // 资产负债表预测
  const totalAssetsList = [];
  const totalLiabilitiesList = [];
  const netEquityList = [];

  // 现金流 / FCFF
  const depreciations = [];
  const capexs = [];
  const nwcChanges = [];
  const operatingCFs = [];
  const fcffs = [];

  let prevRevenue = lastRevenue;
  let prevNWC = lastTotalAssets * base.nwcRate; // 简化：NWC = 总资产 × nwcRate

  for (let i = 0; i < n; i++) {
    // 收入
    const revenue = prevRevenue * (1 + base.revenueGrowth[i]);
    revenues.push(revenue);

    // 成本 → 毛利
    const cogs = revenue * (1 - base.grossMargin[i]);
    cogsList.push(cogs);
    const grossProfit = revenue - cogs;
    grossProfits.push(grossProfit);

    // 费用
    const sellingExp = revenue * base.sellingRate[i];
    sellingExps.push(sellingExp);

    const adminExp = revenue * base.adminRate[i];
    adminExps.push(adminExp);

    const rdExp = revenue * base.rdRate[i];
    rdExps.push(rdExp);

    // EBIT = 毛利 - 销售费用 - 管理费用 - 研发费用
    const ebit = grossProfit - sellingExp - adminExp - rdExp;
    ebits.push(ebit);

    // 税收（基于 EBIT）
    const tax = ebit * base.taxRate;
    taxes.push(tax);

    // 净利润 = EBIT - 税 - 财务费用
    const financeExp = base.financeExp[i] || base.financeExp[base.financeExp.length - 1];
    const netProfit = ebit - tax - financeExp;
    netProfits.push(netProfit);

    // EBIT*(1-T) — 用于 FCFF 计算
    const ebiat = ebit * (1 - base.taxRate);
    ebiats.push(ebiat);

    // 折旧
    const depreciation = revenue * base.depreciationRate;
    depreciations.push(depreciation);

    // 资本开支
    const capex = revenue * base.capexRate;
    capexs.push(capex);

    // 营运资金变动
    const currentNWC = revenue * base.nwcRate;
    const nwcChange = currentNWC - prevNWC;
    nwcChanges.push(nwcChange);
    prevNWC = currentNWC;

    // FCFF = EBIT*(1-T) + 折旧 - 资本开支 - 营运资金变动
    const fcff = ebiat + depreciation - capex - nwcChange;
    fcffs.push(fcff);

    // 经营现金流（简化）
    const operatingCF = netProfit + depreciation;
    operatingCFs.push(operatingCF);

    prevRevenue = revenue;

    // 资产负债表（简化预测）
    const ta = lastTotalAssets * (1 + base.revenueGrowth.slice(0, i + 1).reduce((a, b) => a + b, 0) / (i + 1) * 1.2 + 1);
    totalAssetsList.push(Math.round(ta * 100) / 100);
  }

  // 用更合理的资产负债表预测方式
  let runningAssets = lastTotalAssets;
  let runningLiabilities = lastTotalLiabilities;
  let runningEquity = lastNetEquity;

  for (let i = 0; i < n; i++) {
    // 资产随收入增长
    const assetGrowth = base.revenueGrowth[i] * 0.8;
    runningAssets = runningAssets * (1 + assetGrowth);

    // 负债假设（保持负债率相对稳定或微降）
    const debtRatio = runningLiabilities / runningAssets;
    runningLiabilities = runningAssets * (debtRatio * 0.98);

    // 净资产 = 资产 - 负债
    runningEquity = runningAssets - runningLiabilities;

    totalAssetsList[i] = Math.round(runningAssets * 100) / 100;
    totalLiabilitiesList[i] = Math.round(runningLiabilities * 100) / 100;
    netEquityList[i] = Math.round(runningEquity * 100) / 100;
  }

  return {
    revenues,
    cogsList,
    grossProfits,
    sellingExps,
    adminExps,
    rdExps,
    ebits,
    taxes,
    netProfits,
    ebiats,
    depreciations,
    capexs,
    nwcChanges,
    operatingCFs,
    fcffs,
    totalAssetsList,
    totalLiabilitiesList,
    netEquityList
  };
}

/**
 * 计算 WACC
 * WACC = E/(E+D)*Re + D/(E+D)*Rd*(1-T)
 * Re = Rf + β * ERP
 */
function _calcWACC(waccParams) {
  const { riskFreeRate, equityRiskPremium, beta, costOfDebt, debtRatio, taxRate } = waccParams;
  const costOfEquity = riskFreeRate + beta * equityRiskPremium;
  const equityRatio = 1 - debtRatio;
  const wacc = equityRatio * costOfEquity + debtRatio * costOfDebt * (1 - taxRate);
  return {
    costOfEquity: Math.round(costOfEquity * 10000) / 10000,
    wacc: Math.round(wacc * 10000) / 10000,
    details: {
      riskFreeRate,
      equityRiskPremium,
      beta,
      costOfDebt,
      debtRatio,
      taxRate,
      equityRatio: Math.round(equityRatio * 10000) / 10000
    }
  };
}

/**
 * DCF 估值核心计算
 * - 折现各年 FCFF
 * - 计算终值 TV = FCFF_last * (1+g) / (WACC - g)
 * - 企业价值 = Σ(折现FCFF) + 折现TV
 * - 股权价值 = 企业价值 - 净负债
 * - 每股价值 = 股权价值 / 总股本
 */
function _calcDCF(fcffs, wacc, terminalParams, shareInfo) {
  const { perpetualGrowthRate } = terminalParams;
  const n = fcffs.length;

  // 折现各年 FCFF
  const discountedFCFFs = fcffs.map((fcff, i) => {
    return fcff / Math.pow(1 + wacc, i + 1);
  });

  // 终值
  const lastFCFF = fcffs[n - 1];
  const terminalValue = lastFCFF * (1 + perpetualGrowthRate) / (wacc - perpetualGrowthRate);
  const discountedTV = terminalValue / Math.pow(1 + wacc, n);

  // 企业价值
  const sumDiscountedFCFF = discountedFCFFs.reduce((a, b) => a + b, 0);
  const enterpriseValue = sumDiscountedFCFF + discountedTV;

  // 股权价值
  const equityValue = enterpriseValue - shareInfo.netDebt;

  // 每股价值
  const perShareValue = equityValue / shareInfo.totalShares;

  // 上行/下行空间
  const upside = (perShareValue - shareInfo.currentPrice) / shareInfo.currentPrice;

  return {
    fcffs,
    discountedFCFFs: discountedFCFFs.map(v => Math.round(v * 100) / 100),
    terminalValue: Math.round(terminalValue * 100) / 100,
    discountedTV: Math.round(discountedTV * 100) / 100,
    sumDiscountedFCFF: Math.round(sumDiscountedFCFF * 100) / 100,
    enterpriseValue: Math.round(enterpriseValue * 100) / 100,
    equityValue: Math.round(equityValue * 100) / 100,
    perShareValue: Math.round(perShareValue * 100) / 100,
    currentPrice: shareInfo.currentPrice,
    upside: Math.round(upside * 10000) / 100, // 百分比
    netDebt: shareInfo.netDebt,
    totalShares: shareInfo.totalShares
  };
}

/**
 * 三情景测算
 * 基准情景：使用默认假设
 * 乐观情景：增长率+2pct, 毛利率+2pct, WACC-0.5pct
 * 悲观情景：增长率-2pct, 毛利率-2pct, WACC+0.5pct
 */
function _calcScenarios(data, baseForecast, waccResult) {
  const scenarios = ['base', 'optimistic', 'pessimistic'];
  const results = {};

  scenarios.forEach(scenario => {
    let growthAdj = 0;
    let marginAdj = 0;
    let waccAdj = 0;

    if (scenario === 'optimistic') {
      growthAdj = 0.02;
      marginAdj = 0.02;
      waccAdj = -0.005;
    } else if (scenario === 'pessimistic') {
      growthAdj = -0.02;
      marginAdj = -0.02;
      waccAdj = 0.005;
    }

    // 调整后的假设
    const adjData = JSON.parse(JSON.stringify(data));
    const adjBase = adjData.assumptions.base;
    adjBase.revenueGrowth = adjBase.revenueGrowth.map(g => g + growthAdj);
    adjBase.grossMargin = adjBase.grossMargin.map(m => m + marginAdj);

    // 调整后的 WACC
    const adjWaccParams = JSON.parse(JSON.stringify(data.assumptions.wacc));
    // 通过调整 beta 来影响 WACC
    adjWaccParams.beta = adjWaccParams.beta + waccAdj / adjWaccParams.equityRiskPremium;
    const adjWaccResult = _calcWACC(adjWaccParams);

    // 重新预测
    const adjForecast = _buildForecast(adjData);

    // 重新 DCF
    const adjDCF = _calcDCF(adjForecast.fcffs, adjWaccResult.wacc, data.assumptions.terminal, data.shareInfo);

    results[scenario] = {
      label: scenario === 'base' ? '基准' : scenario === 'optimistic' ? '乐观' : '悲观',
      growthAdj: growthAdj,
      marginAdj: marginAdj,
      waccAdj: waccAdj,
      adjustedWACC: adjWaccResult.wacc,
      fcffs: adjForecast.fcffs.map(v => Math.round(v * 100) / 100),
      enterpriseValue: adjDCF.enterpriseValue,
      equityValue: adjDCF.equityValue,
      perShareValue: adjDCF.perShareValue,
      upside: adjDCF.upside
    };
  });

  return results;
}

/**
 * 敏感性分析：WACC（行） × 永续增长率（列）双变量矩阵
 */
function _calcSensitivity(fcffs, data) {
  // WACC 变动范围：基准 ±1%，步长 0.5%
  const baseWACC = _calcWACC(data.assumptions.wacc).wacc;
  const waccValues = [];
  for (let w = baseWACC - 0.01; w <= baseWACC + 0.01 + 0.0001; w += 0.005) {
    waccValues.push(Math.round(w * 10000) / 10000);
  }

  // 永续增长率变动范围：基准 ±1%，步长 0.5%
  const baseGrowth = data.assumptions.terminal.perpetualGrowthRate;
  const growthValues = [];
  for (let g = baseGrowth - 0.01; g <= baseGrowth + 0.01 + 0.0001; g += 0.005) {
    growthValues.push(Math.round(g * 10000) / 10000);
  }

  // 构建矩阵
  const matrix = waccValues.map(wacc => {
    return growthValues.map(g => {
      const adjTerminal = { perpetualGrowthRate: g, exitMultiple: data.assumptions.terminal.exitMultiple };
      const dcf = _calcDCF(fcffs, wacc, adjTerminal, data.shareInfo);
      return dcf.perShareValue;
    });
  });

  return {
    waccValues,
    growthValues,
    matrix,
    baseWACC,
    baseGrowth
  };
}

// =====================================================================
// Sheet 构建函数
// =====================================================================

/**
 * Sheet 1: 历史数据 — 5年历史三表数据
 */
function _buildHistoricalSheet(gen, data) {
  const { historicalData } = data;
  const years = historicalData.years;
  const headers = ['指标', ...years];

  const rows = [
    // 利润表
    ['【利润表】', '', '', '', '', ''],
    ['营业收入', ...historicalData.income.revenue],
    ['营业成本', ...historicalData.income.cogs],
    ['毛利润', ...historicalData.income.grossProfit],
    ['销售费用', ...historicalData.income.sellingExp],
    ['管理费用', ...historicalData.income.adminExp],
    ['研发费用', ...historicalData.income.rdExp],
    ['财务费用', ...historicalData.income.financeExp],
    ['净利润', ...historicalData.income.netProfit],
    ['', '', '', '', '', ''],
    // 资产负债表
    ['【资产负债表】', '', '', '', '', ''],
    ['总资产', ...historicalData.balance.totalAssets],
    ['总负债', ...historicalData.balance.totalLiabilities],
    ['净资产', ...historicalData.balance.netEquity],
    ['商誉', ...historicalData.balance.goodwill],
    ['存货', ...historicalData.balance.inventory],
    ['应收账款', ...historicalData.balance.accountsReceivable],
    ['', '', '', '', '', ''],
    // 现金流量表
    ['【现金流量表】', '', '', '', '', ''],
    ['经营活动现金流', ...historicalData.cashflow.operatingCF],
    ['投资活动现金流', ...historicalData.cashflow.investingCF],
    ['筹资活动现金流', ...historicalData.cashflow.financingCF]
  ];

  gen.addSheet('历史数据', headers, rows);
}

/**
 * Sheet 2: 利润表预测
 */
function _buildIncomeForecastSheet(gen, data, forecast) {
  const { forecastYears, assumptions, historicalData } = data;
  const histYears = historicalData.years;
  const allYears = [...histYears, ...forecastYears];
  const headers = ['指标', ...allYears];

  const base = assumptions.base;
  const financeExps = forecast.ebits.map((ebit, i) => ebit * (1 - base.taxRate) - forecast.netProfits[i] > 0 ? base.financeExp[i] || base.financeExp[base.financeExp.length - 1] : base.financeExp[i] || base.financeExp[base.financeExp.length - 1]);

  const rows = [
    ['营业收入', ...historicalData.income.revenue, ...forecast.revenues.map(v => _r(v))],
    ['同比增长率', '', ..._calcGrowthRates(historicalData.income.revenue).map(v => _pct(v)), ...base.revenueGrowth.map(v => _pct(v))],
    ['营业成本', ...historicalData.income.cogs, ...forecast.cogsList.map(v => _r(v))],
    ['毛利润', ...historicalData.income.grossProfit, ...forecast.grossProfits.map(v => _r(v))],
    ['毛利率', ...historicalData.income.grossProfit.map((gp, i) => _pct(gp / historicalData.income.revenue[i])), ...forecast.grossProfits.map((gp, i) => _pct(gp / forecast.revenues[i]))],
    ['销售费用', ...historicalData.income.sellingExp, ...forecast.sellingExps.map(v => _r(v))],
    ['销售费用率', ...historicalData.income.sellingExp.map((e, i) => _pct(e / historicalData.income.revenue[i])), ...forecast.sellingExps.map((e, i) => _pct(e / forecast.revenues[i]))],
    ['管理费用', ...historicalData.income.adminExp, ...forecast.adminExps.map(v => _r(v))],
    ['管理费用率', ...historicalData.income.adminExp.map((e, i) => _pct(e / historicalData.income.revenue[i])), ...forecast.adminExps.map((e, i) => _pct(e / forecast.revenues[i]))],
    ['研发费用', ...historicalData.income.rdExp, ...forecast.rdExps.map(v => _r(v))],
    ['研发费用率', ...historicalData.income.rdExp.map((e, i) => _pct(e / historicalData.income.revenue[i])), ...forecast.rdExps.map((e, i) => _pct(e / forecast.revenues[i]))],
    ['EBIT', ...Array(histYears.length).fill(''), ...forecast.ebits.map(v => _r(v))],
    ['EBIT利润率', ...Array(histYears.length).fill(''), ...forecast.ebits.map((e, i) => _pct(e / forecast.revenues[i]))],
    ['净利润', ...historicalData.income.netProfit, ...forecast.netProfits.map(v => _r(v))],
    ['净利率', ...historicalData.income.netProfit.map((np, i) => _pct(np / historicalData.income.revenue[i])), ...forecast.netProfits.map((np, i) => _pct(np / forecast.revenues[i]))]
  ];

  gen.addSheet('利润表预测', headers, rows);
}

/**
 * Sheet 3: 资产负债表预测
 */
function _buildBalanceForecastSheet(gen, data, forecast) {
  const { forecastYears, historicalData } = data;
  const histYears = historicalData.years;
  const allYears = [...histYears, ...forecastYears];
  const headers = ['指标', ...allYears];

  const rows = [
    ['总资产', ...historicalData.balance.totalAssets, ...forecast.totalAssetsList.map(v => _r(v))],
    ['总负债', ...historicalData.balance.totalLiabilities, ...forecast.totalLiabilitiesList.map(v => _r(v))],
    ['净资产', ...historicalData.balance.netEquity, ...forecast.netEquityList.map(v => _r(v))],
    ['资产负债率', ...historicalData.balance.totalLiabilities.map((l, i) => _pct(l / historicalData.balance.totalAssets[i])), ...forecast.totalLiabilitiesList.map((l, i) => _pct(l / forecast.totalAssetsList[i]))],
    ['ROE', ...historicalData.income.netProfit.map((np, i) => _pct(np / historicalData.balance.netEquity[i])), ...forecast.netProfits.map((np, i) => _pct(np / forecast.netEquityList[i]))]
  ];

  gen.addSheet('资产负债表预测', headers, rows);
}

/**
 * Sheet 4: 现金流量表预测 + FCFF/FCFE
 */
function _buildCashflowForecastSheet(gen, data, forecast) {
  const { forecastYears, historicalData, assumptions } = data;
  const histYears = historicalData.years;
  const allYears = [...histYears, ...forecastYears];
  const headers = ['指标', ...allYears];

  const investingCFs = forecast.capexs.map(c => -c);
  const financingCFs = forecast.netProfits.map(() => 0); // 简化假设

  // FCFE = FCFF - 利息*(1-T) + 净借款变动
  const fcfeList = forecast.fcffs.map((fcff, i) => {
    const interestAfterTax = assumptions.base.financeExp[i] || assumptions.base.financeExp[assumptions.base.financeExp.length - 1];
    return fcff - interestAfterTax;
  });

  const rows = [
    ['经营活动现金流', ...historicalData.cashflow.operatingCF, ...forecast.operatingCFs.map(v => _r(v))],
    ['投资活动现金流', ...historicalData.cashflow.investingCF, ...investingCFs.map(v => _r(v))],
    ['筹资活动现金流', ...historicalData.cashflow.financingCF, ...financingCFs.map(v => _r(v))],
    ['', ...Array(allYears.length).fill('')],
    ['【自由现金流分析】', ...Array(allYears.length).fill('')],
    ['EBIT×(1-T)', ...Array(histYears.length).fill(''), ...forecast.ebiats.map(v => _r(v))],
    ['折旧与摊销', ...Array(histYears.length).fill(''), ...forecast.depreciations.map(v => _r(v))],
    ['资本开支', ...Array(histYears.length).fill(''), ...forecast.capexs.map(v => _r(v))],
    ['营运资金变动', ...Array(histYears.length).fill(''), ...forecast.nwcChanges.map(v => _r(v))],
    ['FCFF', ...Array(histYears.length).fill(''), ...forecast.fcffs.map(v => _r(v))],
    ['FCFE', ...Array(histYears.length).fill(''), ...fcfeList.map(v => _r(v))]
  ];

  gen.addSheet('现金流量表预测', headers, rows);
}

/**
 * Sheet 5: DCF估值 — WACC 计算 + FCFF 折现 + 终值 + 企业价值 → 股权价值 → 每股价值
 */
function _buildDCFSheet(gen, data, forecast, waccResult, dcfResult) {
  const { forecastYears } = data;
  const headers = ['项目', ...forecastYears];

  // WACC 明细
  const waccRows = [
    ['【WACC 计算明细】', ...Array(forecastYears.length).fill('')],
    ['无风险利率 (Rf)', ...Array(forecastYears.length).fill(waccResult.details.riskFreeRate)],
    ['股票风险溢价 (ERP)', ...Array(forecastYears.length).fill(waccResult.details.equityRiskPremium)],
    ['Beta (β)', ...Array(forecastYears.length).fill(waccResult.details.beta)],
    ['股权成本 (Re)', ...Array(forecastYears.length).fill(_pct(waccResult.costOfEquity))],
    ['债务成本 (Rd)', ...Array(forecastYears.length).fill(waccResult.details.costOfDebt)],
    ['债务比率 (D/总资本)', ...Array(forecastYears.length).fill(_pct(waccResult.details.debtRatio))],
    ['股权比率 (E/总资本)', ...Array(forecastYears.length).fill(_pct(waccResult.details.equityRatio))],
    ['税率', ...Array(forecastYears.length).fill(_pct(waccResult.details.taxRate))],
    ['WACC', ...Array(forecastYears.length).fill(_pct(waccResult.wacc))],
    ['', ...Array(forecastYears.length).fill('')]
  ];

  // FCFF 折现明细
  const fcffRows = [
    ['【FCFF 折现明细】', ...Array(forecastYears.length).fill('')],
    ['FCFF', ...forecast.fcffs.map(v => _r(v))],
    ['折现因子', ...forecast.fcffs.map((_, i) => _r(1 / Math.pow(1 + waccResult.wacc, i + 1)))],
    ['折现后 FCFF', ...dcfResult.discountedFCFFs.map(v => _r(v))],
    ['', ...Array(forecastYears.length).fill('')]
  ];

  // 终值计算
  const tvRows = [
    ['【终值计算】', '数值'],
    ['永续增长率 (g)', _pct(data.assumptions.terminal.perpetualGrowthRate)],
    ['最后一年 FCFF', _r(forecast.fcffs[forecast.fcffs.length - 1])],
    ['终值 TV = FCFF×(1+g)/(WACC-g)', _r(dcfResult.terminalValue)],
    ['折现年数', forecastYears.length],
    ['折现后终值', _r(dcfResult.discountedTV)],
    ['', '']
  ];

  // 估值汇总
  const summaryRows = [
    ['【估值汇总】', '数值'],
    ['∑ 折现 FCFF', _r(dcfResult.sumDiscountedFCFF)],
    ['+ 折现后终值', _r(dcfResult.discountedTV)],
    ['= 企业价值', _r(dcfResult.enterpriseValue)],
    ['- 净负债', _r(dcfResult.netDebt)],
    ['= 股权价值', _r(dcfResult.equityValue)],
    ['÷ 总股本（百万股）', dcfResult.totalShares],
    ['= 每股价值', _r(dcfResult.perShareValue)],
    ['', ''],
    ['当前股价', _r(dcfResult.currentPrice)],
    ['上行/下行空间', _pct(dcfResult.upside / 100)]
  ];

  // 合并所有行（需要统一列数）
  const maxCols = forecastYears.length + 1;
  const allRows = [
    ...waccRows,
    ...fcffRows,
    ...tvRows.map(row => _padRow(row, maxCols)),
    ...summaryRows.map(row => _padRow(row, maxCols))
  ];

  gen.addSheet('DCF估值', headers, allRows);
}

/**
 * Sheet 6: 三情景 — 基准/乐观/悲观对比
 */
function _buildScenarioSheet(gen, data, scenarios) {
  const { forecastYears } = data;
  const headers = ['指标', '基准', '乐观', '悲观'];

  const base = scenarios.base;
  const optimistic = scenarios.optimistic;
  const pessimistic = scenarios.pessimistic;

  const rows = [
    ['【假设调整】', '', '', ''],
    ['收入增长率调整', _pct(0), _pct(base.growthAdj), _pct(pessimistic.growthAdj)],
    ['毛利率调整', _pct(0), _pct(optimistic.marginAdj), _pct(pessimistic.marginAdj)],
    ['WACC', _pct(base.adjustedWACC), _pct(optimistic.adjustedWACC), _pct(pessimistic.adjustedWACC)],
    ['', '', '', ''],
    ['【FCFF 预测】', '', '', ''],
    ...forecastYears.map((year, i) => [
      year + ' FCFF',
      _r(base.fcffs[i]),
      _r(optimistic.fcffs[i]),
      _r(pessimistic.fcffs[i])
    ]),
    ['', '', '', ''],
    ['【估值结果】', '', '', ''],
    ['企业价值', _r(base.enterpriseValue), _r(optimistic.enterpriseValue), _r(pessimistic.enterpriseValue)],
    ['股权价值', _r(base.equityValue), _r(optimistic.equityValue), _r(pessimistic.equityValue)],
    ['每股价值', _r(base.perShareValue), _r(optimistic.perShareValue), _r(pessimistic.perShareValue)],
    ['上行/下行空间', _pct(base.upside / 100), _pct(optimistic.upside / 100), _pct(pessimistic.upside / 100)]
  ];

  gen.addSheet('三情景', headers, rows);
}

/**
 * Sheet 7: 敏感性分析 — WACC（行）× 永续增长率（列）
 */
function _buildSensitivitySheet(gen, data, sensitivity) {
  const { waccValues, growthValues, matrix } = sensitivity;

  const headers = ['WACC \\ 永续增长率', ...growthValues.map(g => _pct(g))];

  const rows = waccValues.map((wacc, i) => {
    return [_pct(wacc), ...matrix[i].map(v => _r(v))];
  });

  gen.addSheet('敏感性分析', headers, rows);
}

/**
 * Sheet 8: 估值结论 — 汇总页
 */
function _buildConclusionSheet(gen, data, dcfResult, scenarios) {
  const headers = ['项目', '数值'];

  const rows = [
    ['【公司信息】', ''],
    ['公司名称', data.companyName],
    ['股票代码', data.stockCode],
    ['分析日期', data.analysisDate],
    ['', ''],
    ['【DCF 估值结果（基准情景）】', ''],
    ['每股价值', _r(dcfResult.perShareValue)],
    ['当前股价', _r(dcfResult.currentPrice)],
    ['上行/下行空间', _pct(dcfResult.upside / 100)],
    ['', ''],
    ['【三情景估值】', ''],
    ['基准每股价值', _r(scenarios.base.perShareValue)],
    ['乐观每股价值', _r(scenarios.optimistic.perShareValue)],
    ['悲观每股价值', _r(scenarios.pessimistic.perShareValue)],
    ['', ''],
    ['【关键假设】', ''],
    ['永续增长率', _pct(data.assumptions.terminal.perpetualGrowthRate)],
    ['WACC', _pct(_calcWACC(data.assumptions.wacc).wacc)],
    ['税率', _pct(data.assumptions.base.taxRate)],
    ['', ''],
    ['【投资建议】', ''],
    ['估值结论', dcfResult.perShareValue > dcfResult.currentPrice ? '当前股价低估' : '当前股价高估'],
    ['目标价（基准）', _r(dcfResult.perShareValue)],
    ['安全边际（悲观情景）', _r(scenarios.pessimistic.perShareValue)]
  ];

  gen.addSheet('估值结论', headers, rows);
}

// =====================================================================
// 辅助函数
// =====================================================================

/** 四舍五入到2位小数 */
function _r(val) {
  if (val == null || val === '') return '';
  return Math.round(val * 100) / 100;
}

/** 格式化为百分比字符串（如 0.25 → '25.00%'） */
function _pct(val) {
  if (val == null || val === '') return '';
  return Math.round(val * 10000) / 100 + '%';
}

/** 计算同比增长率数组 */
function _calcGrowthRates(values) {
  return values.slice(1).map((v, i) => (v - values[i]) / values[i]);
}

/** 补齐行到指定列数 */
function _padRow(row, maxCols) {
  const padded = [...row];
  while (padded.length < maxCols) {
    padded.push('');
  }
  return padded.slice(0, maxCols);
}

module.exports = { generateValuationModel };
