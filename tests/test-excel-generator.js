const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');
const ExcelGenerator = require('../core/generators/excel-generator');

const OUTPUT_DIR = path.join(__dirname, '..', 'output', 'excel');

async function testCreateWorkbook() {
  const gen = new ExcelGenerator('test-basic.xlsx');
  const sheet = gen.addSheet('测试表', ['指标', '2024', '2025'], [
    ['营业收入', 1000, 1100],
    ['净利润', 100, 115]
  ]);
  const filePath = await gen.save(OUTPUT_DIR);
  assert.ok(fs.existsSync(filePath), 'Excel 文件应存在');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const ws = wb.getWorksheet('测试表');
  assert.ok(ws, '工作表应存在');
  assert.strictEqual(ws.getCell('A1').value, '指标');
  assert.strictEqual(ws.getCell('B2').value, 1000);
  console.log('  ✅ testCreateWorkbook 通过');
}

async function testAddSheetWithStyles() {
  const gen = new ExcelGenerator('test-styles.xlsx');
  gen.addSheet('样式测试', ['名称', '数值'], [
    ['测试项A', 1234.56],
    ['测试项B', -789.01]
  ], {
    headerStyle: { bold: true, fill: { type: 'pattern', pattern: 'solid', bgColor: { argb: 'FF4472C4' } } },
    numberFormat: '#,##0.00'
  });
  const filePath = await gen.save(OUTPUT_DIR);
  assert.ok(fs.existsSync(filePath));
  console.log('  ✅ testAddSheetWithStyles 通过');
}

async function testAddAnomalySheet() {
  const gen = new ExcelGenerator('test-anomaly.xlsx');
  gen.addAnomalySheet('异常信号', [
    { signal: '毛利率大幅波动', severity: 'high', metric: '毛利率', detail: '同比下降6个百分点', suggestion: '关注成本端' },
    { signal: '应收账款异常增长', severity: 'medium', metric: '应收账款', detail: '增速为营收2.3倍', suggestion: '关注回款风险' }
  ]);
  const filePath = await gen.save(OUTPUT_DIR);
  assert.ok(fs.existsSync(filePath));
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const ws = wb.getWorksheet('异常信号');
  assert.ok(ws);
  assert.strictEqual(ws.getCell('A1').value, '异常信号');
  console.log('  ✅ testAddAnomalySheet 通过');
}

async function testAddComparisonSheet() {
  const gen = new ExcelGenerator('test-comparison.xlsx');
  gen.addComparisonSheet(
    '同业对比',
    ['公司A', '公司B'],
    [
      { name: 'PE', values: [15.2, 22.8] },
      { name: 'PB', values: [2.1, 3.5] }
    ]
  );
  const filePath = await gen.save(OUTPUT_DIR);
  assert.ok(fs.existsSync(filePath));
  console.log('  ✅ testAddComparisonSheet 通过');
}

async function main() {
  console.log('🧪 运行 ExcelGenerator 测试...');
  await testCreateWorkbook();
  await testAddSheetWithStyles();
  await testAddAnomalySheet();
  await testAddComparisonSheet();
  console.log('✅ 所有 ExcelGenerator 测试通过！');
}

main().catch(err => {
  console.error('❌ 测试失败:', err.message);
  process.exit(1);
});
