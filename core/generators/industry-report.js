const ExcelGenerator = require('./excel-generator');

/**
 * 生成行业研究 Excel 文件
 * @param {Object} data - 行业研究数据（见 SKILL.md 中 JSON 结构定义）
 * @param {string} outputPath - 输出目录路径
 * @returns {Promise<string>} 生成的文件完整路径
 */
async function generateIndustryReport(data, outputPath) {
  const filename = `${data.industry}_行业研究_${data.analysisDate}.xlsx`;
  const gen = new ExcelGenerator(filename);

  // Sheet 1: 产业阶段
  _buildStageSheet(gen, data);

  // Sheet 2: 政策梳理
  _buildPolicySheet(gen, data);

  // Sheet 3: 产业链
  _buildChainSheet(gen, data);

  // Sheet 4: 卖方观点
  _buildConsensusSheet(gen, data);

  // Sheet 5: 催化与风险
  _buildCatalystRiskSheet(gen, data);

  return await gen.save(outputPath);
}

/**
 * Sheet 1: 产业阶段 — 行业发展阶段判断 + 判断依据
 */
function _buildStageSheet(gen, data) {
  const sheet = gen.addSheet('产业阶段', ['分析维度', '内容'], [
    ['行业名称', data.industry],
    ['分析日期', data.analysisDate],
    ['发展阶段', data.developmentStage],
    ['判断依据', data.stageReasoning],
    ['', ''],
    ['核心投资逻辑', data.researchFramework ? data.researchFramework.coreThesis : ''],
  ]);

  // 阶段颜色标记
  const stageCell = sheet.getCell('B3');
  const stageColors = {
    '导入期': 'FF4FC3F7',   // 浅蓝
    '成长期': 'FF66BB6A',   // 绿色
    '成熟期': 'FFFFA726',   // 橙色
    '衰退期': 'FFEF5350',   // 红色
  };
  const bgColor = stageColors[data.developmentStage] || 'FFD9E2F3';
  stageCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: bgColor }
  };
  stageCell.font = { bold: true, size: 12 };

  // 关键跟踪指标
  if (data.researchFramework && data.researchFramework.keyMetrics) {
    sheet.addRow(['', '']);
    sheet.addRow(['关键跟踪指标', '']);
    data.researchFramework.keyMetrics.forEach((metric, idx) => {
      sheet.addRow([`${idx + 1}`, metric]);
    });
  }

  // 数据来源
  if (data.researchFramework && data.researchFramework.dataSources) {
    sheet.addRow(['', '']);
    sheet.addRow(['数据来源', '']);
    data.researchFramework.dataSources.forEach((src, idx) => {
      sheet.addRow([`${idx + 1}`, src]);
    });
  }

  // 调整列宽
  sheet.getColumn(1).width = 20;
  sheet.getColumn(2).width = 100;
}

/**
 * Sheet 2: 政策梳理 — 利好/利空政策列表
 */
function _buildPolicySheet(gen, data) {
  const policies = data.policySummary || [];

  // 政策总览表
  const headers = ['政策名称', '日期', '方向', '影响力度', '条款摘要'];
  const rows = policies.map(p => [
    p.policy,
    p.date,
    p.direction,
    p.impact,
    p.detail
  ]);

  // 汇总统计行
  const positiveCount = policies.filter(p => p.direction === '利好').length;
  const neutralCount = policies.filter(p => p.direction === '中性').length;
  const negativeCount = policies.filter(p => p.direction === '利空').length;
  const highImpactCount = policies.filter(p => p.impact === '高').length;

  rows.push(['', '', '', '', '']);
  rows.push(['统计汇总', '', '', '', `利好: ${positiveCount} | 中性: ${neutralCount} | 利空: ${negativeCount} | 高影响: ${highImpactCount}`]);

  const sheet = gen.addSheet('政策梳理', headers, rows);

  // 方向颜色标记
  for (let i = 0; i < policies.length; i++) {
    const rowIdx = i + 2; // 数据从第2行开始
    const dirCell = sheet.getCell(`C${rowIdx}`);
    if (policies[i].direction === '利好') {
      dirCell.font = { color: { argb: 'FF008000' }, bold: true };
    } else if (policies[i].direction === '利空') {
      dirCell.font = { color: { argb: 'FFFF0000' }, bold: true };
    } else {
      dirCell.font = { color: { argb: 'FF808080' }, bold: true };
    }

    // 影响力度颜色
    const impactCell = sheet.getCell(`D${rowIdx}`);
    if (policies[i].impact === '高') {
      impactCell.font = { color: { argb: 'FFFF0000' }, bold: true };
    } else if (policies[i].impact === '中') {
      impactCell.font = { color: { argb: 'FFFF8C00' }, bold: true };
    }
  }

  return sheet;
}

/**
 * Sheet 3: 产业链 — 上中下游梳理 + 议价能力
 */
function _buildChainSheet(gen, data) {
  const chain = data.industryChain || {};
  const rows = [];

  // 上游
  rows.push(['【上游】', '', '']);
  const upstream = chain.upstream || [];
  upstream.forEach(item => {
    const parts = item.split('：');
    rows.push(['  环节', parts[0] || item, parts.slice(1).join('：') || '']);
  });

  rows.push(['', '', '']);

  // 中游
  rows.push(['【中游】', '', '']);
  const midstream = chain.midstream || [];
  midstream.forEach(item => {
    const parts = item.split('：');
    rows.push(['  环节', parts[0] || item, parts.slice(1).join('：') || '']);
  });

  rows.push(['', '', '']);

  // 下游
  rows.push(['【下游】', '', '']);
  const downstream = chain.downstream || [];
  downstream.forEach(item => {
    const parts = item.split('：');
    rows.push(['  环节', parts[0] || item, parts.slice(1).join('：') || '']);
  });

  rows.push(['', '', '']);

  // 议价能力
  rows.push(['【议价能力评估】', '', '']);
  if (chain.bargainingPower) {
    rows.push(['  供应商议价能力', chain.bargainingPower.upstream || '', '']);
    rows.push(['  买方议价能力', chain.bargainingPower.downstream || '', '']);
  }

  const sheet = gen.addSheet('产业链', ['层级', '环节/评估维度', '关键公司/说明'], rows);

  // 层级标题行样式
  sheet.eachRow((row, rowNumber) => {
    const cellA = row.getCell(1);
    const val = String(cellA.value || '');
    if (val.startsWith('【') && val.endsWith('】')) {
      row.eachCell(cell => {
        cell.font = { bold: true, size: 12, color: { argb: 'FF4472C4' } };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFE8F0FE' }
        };
      });
    }
  });

  return sheet;
}

/**
 * Sheet 4: 卖方观点 — 券商研报汇总 + 分歧点
 */
function _buildConsensusSheet(gen, data) {
  const expectations = data.consensusExpectations || [];
  const divergences = data.divergencePoints || [];

  // 券商观点表
  const headers = ['券商', '分析师', '日期', '评级', '目标价', '核心观点'];
  const rows = expectations.map(e => [
    e.broker,
    e.analyst,
    e.date,
    e.rating,
    e.targetPrice,
    e.coreViewpoint
  ]);

  // 汇总统计
  if (expectations.length > 0) {
    const buyCount = expectations.filter(e => e.rating === '买入').length;
    const addCount = expectations.filter(e => e.rating === '增持').length;
    const neutralCount = expectations.filter(e => e.rating === '中性').length;
    const reduceCount = expectations.filter(e => e.rating === '减持').length;
    const targetPrices = expectations.filter(e => e.targetPrice).map(e => e.targetPrice);
    const avgTarget = targetPrices.length > 0
      ? (targetPrices.reduce((a, b) => a + b, 0) / targetPrices.length).toFixed(2)
      : '-';
    const maxTarget = targetPrices.length > 0 ? Math.max(...targetPrices) : '-';
    const minTarget = targetPrices.length > 0 ? Math.min(...targetPrices) : '-';

    rows.push(['', '', '', '', '', '']);
    rows.push(['一致预期汇总', '', '', '', '', `买入: ${buyCount} | 增持: ${addCount} | 中性: ${neutralCount} | 减持: ${reduceCount}`]);
    rows.push(['目标价分布', '', '', '', '', `最高: ${maxTarget} | 最低: ${minTarget} | 均值: ${avgTarget}`]);
  }

  // 分歧点
  if (divergences.length > 0) {
    rows.push(['', '', '', '', '', '']);
    rows.push(['【主要分歧点】', '', '', '', '', '']);
    divergences.forEach(d => {
      rows.push([d.topic, '', '', '', '', '']);
      rows.push(['  多头观点', '', '', '', '', d.bullCase]);
      rows.push(['  空头观点', '', '', '', '', d.bearCase]);
    });
  }

  const sheet = gen.addSheet('卖方观点', headers, rows);

  // 评级颜色标记
  for (let i = 0; i < expectations.length; i++) {
    const rowIdx = i + 2;
    const ratingCell = sheet.getCell(`D${rowIdx}`);
    const rating = expectations[i].rating;
    if (rating === '买入') {
      ratingCell.font = { color: { argb: 'FFFF0000' }, bold: true };
    } else if (rating === '增持') {
      ratingCell.font = { color: { argb: 'FFFF8C00' }, bold: true };
    } else if (rating === '中性') {
      ratingCell.font = { color: { argb: 'FF808080' } };
    } else if (rating === '减持') {
      ratingCell.font = { color: { argb: 'FF008000' }, bold: true };
    }
  }

  return sheet;
}

/**
 * Sheet 5: 催化与风险 — 催化剂日历 + 风险清单
 */
function _buildCatalystRiskSheet(gen, data) {
  const catalysts = data.catalysts || [];
  const risks = data.risks || [];
  const rows = [];

  // 催化剂
  rows.push(['【催化剂日历】', '', '', '', '']);
  rows.push(['催化事件', '预计时间', '影响力度', '', '说明']);
  catalysts.forEach(c => {
    rows.push([c.event, c.expectedTime, c.impact, '', c.detail]);
  });

  rows.push(['', '', '', '', '']);
  rows.push(['【风险清单】', '', '', '', '']);
  rows.push(['风险因素', '发生概率', '影响力度', '应对建议', '']);
  risks.forEach(r => {
    rows.push([r.risk, r.probability, r.impact, r.mitigation, '']);
  });

  // 风险矩阵汇总
  rows.push(['', '', '', '', '']);
  rows.push(['【风险矩阵汇总】', '', '', '', '']);
  const highPRisks = risks.filter(r => r.probability === '高');
  const highIRisks = risks.filter(r => r.impact === '高');
  rows.push(['高概率风险', highPRisks.map(r => r.risk).join('；') || '无', '', '', '']);
  rows.push(['高影响风险', highIRisks.map(r => r.risk).join('；') || '无', '', '', '']);

  const sheet = gen.addSheet('催化与风险', ['项目', '时间/概率', '影响力度/建议', '备注', '说明'], rows);

  // 样式：分类标题行
  sheet.eachRow((row, rowNumber) => {
    const cellA = row.getCell(1);
    const val = String(cellA.value || '');
    if (val.startsWith('【') && val.endsWith('】')) {
      row.eachCell(cell => {
        cell.font = { bold: true, size: 12, color: { argb: 'FF4472C4' } };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFE8F0FE' }
        };
      });
    }
  });

  // 催化剂影响力度颜色
  let catalystStartRow = 3; // 数据从第3行开始（第1行是【催化剂日历】，第2行是表头）
  for (let i = 0; i < catalysts.length; i++) {
    const rowIdx = catalystStartRow + i;
    const impactCell = sheet.getCell(`C${rowIdx}`);
    if (catalysts[i].impact === '高') {
      impactCell.font = { color: { argb: 'FFFF0000' }, bold: true };
    } else if (catalysts[i].impact === '中') {
      impactCell.font = { color: { argb: 'FFFF8C00' }, bold: true };
    }
  }

  // 风险概率和影响颜色
  let riskStartRow = catalystStartRow + catalysts.length + 3; // 跳过空行和标题
  for (let i = 0; i < risks.length; i++) {
    const rowIdx = riskStartRow + i;
    const probCell = sheet.getCell(`B${rowIdx}`);
    const impactCell = sheet.getCell(`C${rowIdx}`);
    if (risks[i].probability === '高') {
      probCell.font = { color: { argb: 'FFFF0000' }, bold: true };
    } else if (risks[i].probability === '中') {
      probCell.font = { color: { argb: 'FFFF8C00' } };
    }
    if (risks[i].impact === '高') {
      impactCell.font = { color: { argb: 'FFFF0000' }, bold: true };
    } else if (risks[i].impact === '中') {
      impactCell.font = { color: { argb: 'FFFF8C00' } };
    }
  }

  return sheet;
}

module.exports = { generateIndustryReport };
