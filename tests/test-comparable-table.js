const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');
const { generateComparableReport } = require('../core/generators/comparable-table');
const sampleData = require('./fixtures/comparable-sample');

const OUTPUT_DIR = path.join(__dirname, '..', 'output', 'excel');

async function testFileExists() {
  const filePath = await generateComparableReport(sampleData, OUTPUT_DIR);
  assert.ok(fs.existsSync(filePath), '可比公司分析 Excel 文件应存在');
  console.log('  ✅ testFileExists 通过 — 文件已生成:', path.basename(filePath));
  return filePath;
}

async function testAllSheetsExist(filePath) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const expectedSheets = ['估值对比', '盈利能力', '成长性', '行业分析', '综合排名'];
  expectedSheets.forEach(name => {
    assert.ok(wb.getWorksheet(name), `Sheet "${name}" 应存在`);
  });
  console.log('  ✅ testAllSheetsExist 通过 — 5 个 Sheet 均存在');
}

async function testValuationSheetContent(filePath) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const sheet = wb.getWorksheet('估值对比');

  // 表头检查
  assert.strictEqual(sheet.getCell('A1').value, '估值指标');
  assert.strictEqual(sheet.getCell('B1').value, '星辰汽车');
  assert.strictEqual(sheet.getCell('C1').value, '光驰科技');
  assert.strictEqual(sheet.getCell('D1').value, '蓝鲸新能');

  // 数据行检查
  assert.strictEqual(sheet.getCell('A2').value, 'PE（市盈率）');
  assert.strictEqual(sheet.getCell('B2').value, 35.2);
  assert.strictEqual(sheet.getCell('C2').value, 28.6);
  assert.strictEqual(sheet.getCell('D2').value, 42.1);

  // 行业均值行
  const lastRow = sheet.rowCount;
  assert.strictEqual(sheet.getCell(`A${lastRow}`).value, '行业均值');

  console.log('  ✅ testValuationSheetContent 通过');
}

async function testProfitabilitySheetContent(filePath) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const sheet = wb.getWorksheet('盈利能力');

  // 表头检查
  assert.strictEqual(sheet.getCell('A1').value, '盈利指标');

  // 数据行检查
  assert.strictEqual(sheet.getCell('A2').value, '毛利率（%）');
  assert.strictEqual(sheet.getCell('B2').value, 22.8);
  assert.strictEqual(sheet.getCell('C2').value, 28.5);
  assert.strictEqual(sheet.getCell('D2').value, 18.2);

  assert.strictEqual(sheet.getCell('A3').value, '净利率（%）');
  assert.strictEqual(sheet.getCell('A4').value, 'ROE（%）');
  assert.strictEqual(sheet.getCell('A5').value, 'ROA（%）');

  // 行业均值行
  const lastRow = sheet.rowCount;
  assert.strictEqual(sheet.getCell(`A${lastRow}`).value, '行业均值');

  console.log('  ✅ testProfitabilitySheetContent 通过');
}

async function testGrowthSheetContent(filePath) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const sheet = wb.getWorksheet('成长性');

  // 表头检查
  assert.strictEqual(sheet.getCell('A1').value, '成长性/规模');
  assert.strictEqual(sheet.getCell('B1').value, '星辰汽车');

  // 数据行检查
  assert.strictEqual(sheet.getCell('A2').value, '营收3年CAGR（%）');
  assert.strictEqual(sheet.getCell('B2').value, 42.5);
  assert.strictEqual(sheet.getCell('C2').value, 35.8);
  assert.strictEqual(sheet.getCell('D2').value, 52.3);

  assert.strictEqual(sheet.getCell('A3').value, '利润3年CAGR（%）');
  assert.strictEqual(sheet.getCell('A4').value, '总市值');
  assert.strictEqual(sheet.getCell('A5').value, '营业收入');

  console.log('  ✅ testGrowthSheetContent 通过');
}

async function testIndustrySheetContent(filePath) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const sheet = wb.getWorksheet('行业分析');

  // 表头检查
  assert.strictEqual(sheet.getCell('A1').value, '分析维度');
  assert.strictEqual(sheet.getCell('B1').value, '内容');

  // 基础分析行
  assert.strictEqual(sheet.getCell('A2').value, '供需分析');
  assert.ok(sheet.getCell('B2').value.length > 0, '供需分析内容不为空');

  assert.strictEqual(sheet.getCell('A3').value, '竞争格局');
  assert.strictEqual(sheet.getCell('A4').value, '政策影响');

  // 五力分析行
  assert.strictEqual(sheet.getCell('A5').value, '五力 — 供应商议价能力');
  assert.strictEqual(sheet.getCell('A6').value, '五力 — 买方议价能力');
  assert.strictEqual(sheet.getCell('A7').value, '五力 — 新进入者威胁');
  assert.strictEqual(sheet.getCell('A8').value, '五力 — 替代品威胁');
  assert.strictEqual(sheet.getCell('A9').value, '五力 — 行业内竞争');

  console.log('  ✅ testIndustrySheetContent 通过');
}

async function testRankingSheetContent(filePath) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const sheet = wb.getWorksheet('综合排名');

  // 表头检查
  assert.strictEqual(sheet.getCell('A1').value, '排名维度');
  assert.strictEqual(sheet.getCell('B1').value, '第1名');
  assert.strictEqual(sheet.getCell('C1').value, '第2名');
  assert.strictEqual(sheet.getCell('D1').value, '第3名');
  assert.strictEqual(sheet.getCell('E1').value, '排名理由');

  // 数据行检查
  assert.strictEqual(sheet.getCell('A2').value, '估值吸引力');
  assert.strictEqual(sheet.getCell('B2').value, '光驰科技');
  assert.strictEqual(sheet.getCell('C2').value, '星辰汽车');
  assert.strictEqual(sheet.getCell('D2').value, '蓝鲸新能');

  console.log('  ✅ testRankingSheetContent 通过');
}

async function main() {
  console.log('🧪 运行 ComparableTable 可比公司分析模板测试...');
  const filePath = await testFileExists();
  await testAllSheetsExist(filePath);
  await testValuationSheetContent(filePath);
  await testProfitabilitySheetContent(filePath);
  await testGrowthSheetContent(filePath);
  await testIndustrySheetContent(filePath);
  await testRankingSheetContent(filePath);
  console.log('✅ 所有 ComparableTable 模板测试通过！');
}

main().catch(err => {
  console.error('❌ 测试失败:', err.message);
  process.exit(1);
});
