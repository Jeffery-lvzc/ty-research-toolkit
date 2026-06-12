const ExcelGenerator = require('./excel-generator');

/**
 * 生成财报分析 Excel 文件
 */
async function generateFinancialReport(data, outputPath) {
  const filename = `${data.companyName}_${data.reportPeriod}${data.reportType}分析.xlsx`;
  const gen = new ExcelGenerator(filename);

  // Sheet 1: 核心指标
  _buildMetricsSheet(gen, data);

  // Sheet 2: 异常信号
  if (data.anomalies && data.anomalies.length > 0) {
    gen.addAnomalySheet('异常信号', data.anomalies);
  } else {
    gen.addSheet('异常信号', ['异常信号', '严重级别', '相关指标', '详细说明', '建议关注'], [
      ['未检测到异常信号', '-', '-', '-', '-']
    ]);
  }

  // Sheet 3: 管理层表态
  if (data.managementSentiment) {
    gen.addSentimentSheet('管理层表态', data.managementSentiment);
  }

  // Sheet 4: 最新动态
  if (data.latestNews && data.latestNews.length > 0) {
    _buildNewsSheet(gen, data.latestNews);
  }

  return await gen.save(outputPath);
}

function _buildMetricsSheet(gen, data) {
  const years = new Set();
  data.metrics.forEach(m => {
    if (m.values) Object.keys(m.values).forEach(y => years.add(y));
  });
  const sortedYears = Array.from(years).sort();
  const headers = ['指标', '单位', ...sortedYears, ...sortedYears.slice(1).map(y => `${y} 同比`)];
  const rows = data.metrics.map(m => {
    const row = [m.name, m.unit || ''];
    sortedYears.forEach(y => {
      row.push(m.values && m.values[y] != null ? m.values[y] : '');
    });
    sortedYears.slice(1).forEach(y => {
      row.push(m.yoy && m.yoy[y] ? m.yoy[y] : '');
    });
    return row;
  });
  gen.addSheet('核心指标', headers, rows);
}

function _buildNewsSheet(gen, newsList) {
  const headers = ['标题', '来源', '日期', '摘要'];
  const data = newsList.map(n => [
    n.title || '', n.source || '', n.date || '', n.summary || ''
  ]);
  gen.addSheet('最新动态', headers, data);
}

module.exports = { generateFinancialReport };
