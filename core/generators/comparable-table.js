const ExcelGenerator = require('./excel-generator');

/**
 * 生成可比公司分析 Excel 文件
 * @param {Object} data - 可比公司分析数据（JSON 结构）
 * @param {string} outputPath - 输出目录路径
 * @returns {Promise<string>} 生成的文件完整路径
 */
async function generateComparableReport(data, outputPath) {
  const filename = `${data.industry}_可比公司分析_${data.analysisDate}.xlsx`;
  const gen = new ExcelGenerator(filename);

  const companyNames = data.companies.map(c => c.name);

  // Sheet 1: 估值对比
  _buildValuationSheet(gen, companyNames, data.companies);

  // Sheet 2: 盈利能力
  _buildProfitabilitySheet(gen, companyNames, data.companies);

  // Sheet 3: 成长性
  _buildGrowthSheet(gen, companyNames, data.companies);

  // Sheet 4: 行业分析
  _buildIndustrySheet(gen, data.industryAnalysis);

  // Sheet 5: 综合排名
  _buildRankingSheet(gen, data.rankings);

  return await gen.save(outputPath);
}

/**
 * Sheet 1: 估值对比 — PE/PB/PS/PEG/EV·EBITDA 对比矩阵
 */
function _buildValuationSheet(gen, companyNames, companies) {
  const headers = ['估值指标', ...companyNames];
  const metrics = [
    { key: 'pe', name: 'PE（市盈率）' },
    { key: 'pb', name: 'PB（市净率）' },
    { key: 'ps', name: 'PS（市销率）' },
    { key: 'peg', name: 'PEG' },
    { key: 'evEbitda', name: 'EV/EBITDA' }
  ];
  const rows = metrics.map(m => {
    const row = [m.name];
    companies.forEach(c => {
      row.push(c.metrics[m.key] != null ? c.metrics[m.key] : '');
    });
    return row;
  });

  // 添加行业均值行
  const avgRow = ['行业均值'];
  metrics.forEach(m => {
    const values = companies.map(c => c.metrics[m.key]).filter(v => v != null);
    const avg = values.length > 0
      ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) / 100
      : '';
    avgRow.push(avg);
  });
  rows.push(avgRow);

  gen.addSheet('估值对比', headers, rows);
}

/**
 * Sheet 2: 盈利能力 — 毛利率/净利率/ROE/ROA 对比
 */
function _buildProfitabilitySheet(gen, companyNames, companies) {
  const headers = ['盈利指标', ...companyNames];
  const metrics = [
    { key: 'grossMargin', name: '毛利率（%）' },
    { key: 'netMargin', name: '净利率（%）' },
    { key: 'roe', name: 'ROE（%）' },
    { key: 'roa', name: 'ROA（%）' }
  ];
  const rows = metrics.map(m => {
    const row = [m.name];
    companies.forEach(c => {
      row.push(c.metrics[m.key] != null ? c.metrics[m.key] : '');
    });
    return row;
  });

  // 添加行业均值行
  const avgRow = ['行业均值'];
  metrics.forEach(m => {
    const values = companies.map(c => c.metrics[m.key]).filter(v => v != null);
    const avg = values.length > 0
      ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) / 100
      : '';
    avgRow.push(avg);
  });
  rows.push(avgRow);

  gen.addSheet('盈利能力', headers, rows);
}

/**
 * Sheet 3: 成长性 — 3年营收CAGR/利润CAGR对比 + 市值/营收规模
 */
function _buildGrowthSheet(gen, companyNames, companies) {
  const headers = ['成长性/规模', ...companyNames];
  const rows = [
    // 成长性指标
    _makeRow('营收3年CAGR（%）', companies, c => c.metrics.revenueCagr3y),
    _makeRow('利润3年CAGR（%）', companies, c => c.metrics.profitCagr3y),
    // 规模指标
    _makeRow('总市值', companies, c => c.metrics.marketCap),
    _makeRow('营业收入', companies, c => c.metrics.revenue)
  ];
  gen.addSheet('成长性', headers, rows);
}

/**
 * Sheet 4: 行业分析 — 供需/竞争/政策/五力分析
 */
function _buildIndustrySheet(gen, industryAnalysis) {
  const headers = ['分析维度', '内容'];
  const rows = [
    ['供需分析', industryAnalysis.supplyDemand || ''],
    ['竞争格局', industryAnalysis.competition || ''],
    ['政策影响', industryAnalysis.policyImpact || '']
  ];

  // 五力分析
  if (industryAnalysis.porterFive) {
    const pf = industryAnalysis.porterFive;
    rows.push(['五力 — 供应商议价能力', pf.supplierPower || '']);
    rows.push(['五力 — 买方议价能力', pf.buyerPower || '']);
    rows.push(['五力 — 新进入者威胁', pf.newEntrants || '']);
    rows.push(['五力 — 替代品威胁', pf.substitutes || '']);
    rows.push(['五力 — 行业内竞争', pf.rivalry || '']);
  }

  gen.addSheet('行业分析', headers, rows);
}

/**
 * Sheet 5: 综合排名 — 各维度排名汇总
 */
function _buildRankingSheet(gen, rankings) {
  if (!rankings || rankings.length === 0) {
    gen.addSheet('综合排名', ['排名维度', '说明'], [['无排名数据', '']]);
    return;
  }

  // 计算最大排名深度（最多有几名）
  const maxDepth = Math.max(...rankings.map(r => r.ranking.length));
  const headers = ['排名维度', ...Array.from({ length: maxDepth }, (_, i) => `第${i + 1}名`), '排名理由'];

  const rows = rankings.map(r => {
    const row = [r.dimension];
    for (let i = 0; i < maxDepth; i++) {
      row.push(r.ranking[i] || '');
    }
    row.push(r.reasoning || '');
    return row;
  });

  gen.addSheet('综合排名', headers, rows);
}

/**
 * 辅助函数：构建单行数据
 */
function _makeRow(label, companies, getter) {
  const row = [label];
  companies.forEach(c => {
    const val = getter(c);
    row.push(val != null ? val : '');
  });
  return row;
}

module.exports = { generateComparableReport };
