const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');
const { generateIndustryReport } = require('../core/generators/industry-report');
const sampleData = require('./fixtures/industry-sample');

const OUTPUT_DIR = path.join(__dirname, '..', 'output', 'excel');

async function testExcelFileGeneration() {
  const filePath = await generateIndustryReport(sampleData, OUTPUT_DIR);
  assert.ok(fs.existsSync(filePath), '行业研究 Excel 文件应存在');
  assert.ok(filePath.includes('金融科技'), '文件名应包含行业名称');
  assert.ok(filePath.endsWith('.xlsx'), '文件扩展名应为 .xlsx');
  console.log('  ✅ testExcelFileGeneration 通过');
  return filePath;
}

async function testSheetExistence(filePath) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  assert.ok(wb.getWorksheet('产业阶段'), '产业阶段表应存在');
  assert.ok(wb.getWorksheet('政策梳理'), '政策梳理表应存在');
  assert.ok(wb.getWorksheet('产业链'), '产业链表应存在');
  assert.ok(wb.getWorksheet('卖方观点'), '卖方观点表应存在');
  assert.ok(wb.getWorksheet('催化与风险'), '催化与风险表应存在');
  console.log('  ✅ testSheetExistence 通过');
}

async function testStageSheetContent(filePath) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const sheet = wb.getWorksheet('产业阶段');
  // 验证行业名称
  assert.strictEqual(sheet.getCell('A2').value, '行业名称');
  assert.strictEqual(sheet.getCell('B2').value, '金融科技');
  // 验证分析日期
  assert.strictEqual(sheet.getCell('A3').value, '分析日期');
  assert.strictEqual(sheet.getCell('B3').value, '2026-06-11');
  // 验证发展阶段
  assert.strictEqual(sheet.getCell('A4').value, '发展阶段');
  assert.strictEqual(sheet.getCell('B4').value, '成长期');
  // 验证判断依据存在
  assert.strictEqual(sheet.getCell('A5').value, '判断依据');
  assert.ok(sheet.getCell('B5').value.length > 0, '判断依据不为空');
  console.log('  ✅ testStageSheetContent 通过');
}

async function testPolicySheetContent(filePath) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const sheet = wb.getWorksheet('政策梳理');
  // 验证表头
  assert.strictEqual(sheet.getCell('A1').value, '政策名称');
  assert.strictEqual(sheet.getCell('C1').value, '方向');
  assert.strictEqual(sheet.getCell('D1').value, '影响力度');
  // 验证第一条政策
  assert.ok(String(sheet.getCell('A2').value).includes('金融科技发展规划'), '应包含金融科技发展规划政策');
  assert.strictEqual(sheet.getCell('C2').value, '利好');
  assert.strictEqual(sheet.getCell('D2').value, '高');
  // 验证有利空政策
  let hasNegative = false;
  for (let i = 2; i <= 6; i++) {
    if (sheet.getCell(`C${i}`).value === '利空') {
      hasNegative = true;
      break;
    }
  }
  assert.ok(hasNegative, '应包含利空政策');
  console.log('  ✅ testPolicySheetContent 通过');
}

async function testChainSheetContent(filePath) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const sheet = wb.getWorksheet('产业链');
  // 验证表头
  assert.strictEqual(sheet.getCell('A1').value, '层级');
  assert.strictEqual(sheet.getCell('B1').value, '环节/评估维度');
  // 验证包含上中下游
  let hasUpstream = false, hasMidstream = false, hasDownstream = false;
  sheet.eachRow((row) => {
    const val = String(row.getCell(1).value || '');
    if (val.includes('上游')) hasUpstream = true;
    if (val.includes('中游')) hasMidstream = true;
    if (val.includes('下游')) hasDownstream = true;
  });
  assert.ok(hasUpstream, '应包含上游');
  assert.ok(hasMidstream, '应包含中游');
  assert.ok(hasDownstream, '应包含下游');
  // 验证包含议价能力
  let hasBargaining = false;
  sheet.eachRow((row) => {
    const val = String(row.getCell(1).value || '');
    if (val.includes('议价')) hasBargaining = true;
  });
  assert.ok(hasBargaining, '应包含议价能力评估');
  console.log('  ✅ testChainSheetContent 通过');
}

async function testConsensusSheetContent(filePath) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const sheet = wb.getWorksheet('卖方观点');
  // 验证表头
  assert.strictEqual(sheet.getCell('A1').value, '券商');
  assert.strictEqual(sheet.getCell('D1').value, '评级');
  assert.strictEqual(sheet.getCell('E1').value, '目标价');
  // 验证第一条券商观点
  assert.strictEqual(sheet.getCell('A2').value, '中金公司');
  assert.strictEqual(sheet.getCell('D2').value, '增持');
  assert.ok(typeof sheet.getCell('E2').value === 'number', '目标价应为数字');
  // 验证包含分歧点
  let hasDivergence = false;
  sheet.eachRow((row) => {
    const val = String(row.getCell(1).value || '');
    if (val.includes('分歧')) hasDivergence = true;
  });
  assert.ok(hasDivergence, '应包含分歧点');
  console.log('  ✅ testConsensusSheetContent 通过');
}

async function testCatalystRiskSheetContent(filePath) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const sheet = wb.getWorksheet('催化与风险');
  // 验证包含催化剂
  let hasCatalyst = false, hasRisk = false, hasMatrix = false;
  sheet.eachRow((row) => {
    const val = String(row.getCell(1).value || '');
    if (val.includes('催化剂')) hasCatalyst = true;
    if (val.includes('风险清单')) hasRisk = true;
    if (val.includes('风险矩阵')) hasMatrix = true;
  });
  assert.ok(hasCatalyst, '应包含催化剂日历');
  assert.ok(hasRisk, '应包含风险清单');
  assert.ok(hasMatrix, '应包含风险矩阵汇总');
  // 验证催化剂数据内容
  let hasDigitalCurrency = false;
  sheet.eachRow((row) => {
    const val = String(row.getCell(1).value || '');
    if (val.includes('数字人民币')) hasDigitalCurrency = true;
  });
  assert.ok(hasDigitalCurrency, '应包含数字人民币催化事件');
  console.log('  ✅ testCatalystRiskSheetContent 通过');
}

async function main() {
  console.log('🧪 运行 IndustryReport 模板测试...');
  const filePath = await testExcelFileGeneration();
  await testSheetExistence(filePath);
  await testStageSheetContent(filePath);
  await testPolicySheetContent(filePath);
  await testChainSheetContent(filePath);
  await testConsensusSheetContent(filePath);
  await testCatalystRiskSheetContent(filePath);
  console.log('✅ 所有 IndustryReport 模板测试通过！');
}

main().catch(err => {
  console.error('❌ 测试失败:', err.message);
  process.exit(1);
});
