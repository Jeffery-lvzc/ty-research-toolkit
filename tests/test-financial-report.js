const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');
const { generateFinancialReport } = require('../core/generators/financial-report');
const sampleData = require('./fixtures/sample-data');

const OUTPUT_DIR = path.join(__dirname, '..', 'output', 'excel');

async function testGenerateFullReport() {
  const filePath = await generateFinancialReport(sampleData, OUTPUT_DIR);
  assert.ok(fs.existsSync(filePath), '财报 Excel 文件应存在');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  assert.ok(wb.getWorksheet('核心指标'), '核心指标表应存在');
  assert.ok(wb.getWorksheet('异常信号'), '异常信号表应存在');
  assert.ok(wb.getWorksheet('管理层表态'), '管理层表态表应存在');
  assert.ok(wb.getWorksheet('最新动态'), '最新动态表应存在');
  const metricsSheet = wb.getWorksheet('核心指标');
  assert.strictEqual(metricsSheet.getCell('A1').value, '指标');
  assert.strictEqual(metricsSheet.getCell('B1').value, '单位');
  assert.strictEqual(metricsSheet.getCell('A2').value, '营业收入');
  console.log('  ✅ testGenerateFullReport 通过');
}

async function testAnomalySheetContent() {
  const filePath = await generateFinancialReport(sampleData, OUTPUT_DIR);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const sheet = wb.getWorksheet('异常信号');
  assert.strictEqual(sheet.getCell('A1').value, '异常信号');
  assert.strictEqual(sheet.getCell('A2').value, '毛利率大幅波动');
  assert.ok(String(sheet.getCell('B2').value).includes('高'));
  console.log('  ✅ testAnomalySheetContent 通过');
}

async function testSentimentSheetContent() {
  const filePath = await generateFinancialReport(sampleData, OUTPUT_DIR);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const sheet = wb.getWorksheet('管理层表态');
  assert.strictEqual(sheet.getCell('A1').value, '类别');
  assert.strictEqual(sheet.getCell('A2').value, '核心战略');
  assert.strictEqual(sheet.getCell('B2').value, '公司将继续深耕主业，拓展海外市场');
  console.log('  ✅ testSentimentSheetContent 通过');
}

async function testNewsSheetContent() {
  const filePath = await generateFinancialReport(sampleData, OUTPUT_DIR);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const sheet = wb.getWorksheet('最新动态');
  assert.strictEqual(sheet.getCell('A1').value, '标题');
  assert.ok(sheet.getCell('A2').value);
  console.log('  ✅ testNewsSheetContent 通过');
}

async function main() {
  console.log('🧪 运行 FinancialReport 模板测试...');
  await testGenerateFullReport();
  await testAnomalySheetContent();
  await testSentimentSheetContent();
  await testNewsSheetContent();
  console.log('✅ 所有 FinancialReport 模板测试通过！');
}

main().catch(err => {
  console.error('❌ 测试失败:', err.message);
  process.exit(1);
});
