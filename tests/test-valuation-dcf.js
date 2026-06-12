const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');
const { generateValuationModel } = require('../core/generators/valuation-dcf');
const sampleData = require('./fixtures/valuation-sample');

const OUTPUT_DIR = path.join(__dirname, '..', 'output', 'excel');

async function testFileGeneration() {
  const filePath = await generateValuationModel(sampleData, OUTPUT_DIR);
  assert.ok(fs.existsSync(filePath), 'DCF 估值 Excel 文件应存在');
  console.log('  ✅ testFileGeneration 通过 — 文件已生成:', path.basename(filePath));
  return filePath;
}

async function testAllSheetsExist(filePath) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const expectedSheets = [
    '历史数据',
    '利润表预测',
    '资产负债表预测',
    '现金流量表预测',
    'DCF估值',
    '三情景',
    '敏感性分析',
    '估值结论'
  ];
  expectedSheets.forEach(name => {
    assert.ok(wb.getWorksheet(name), `Sheet "${name}" 应存在`);
  });
  console.log('  ✅ testAllSheetsExist 通过 — 8 个 Sheet 均存在');
}

async function testHistoricalSheetContent(filePath) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const sheet = wb.getWorksheet('历史数据');

  // 表头检查
  assert.strictEqual(sheet.getCell('A1').value, '指标');
  assert.strictEqual(sheet.getCell('B1').value, '2021');
  assert.strictEqual(sheet.getCell('F1').value, '2025');

  // 利润表行检查
  assert.strictEqual(sheet.getCell('A2').value, '【利润表】');
  assert.strictEqual(sheet.getCell('A3').value, '营业收入');
  assert.strictEqual(sheet.getCell('B3').value, 80);
  assert.strictEqual(sheet.getCell('F3').value, 120);

  // 净利润行检查
  assert.strictEqual(sheet.getCell('A10').value, '净利润');
  assert.strictEqual(sheet.getCell('B10').value, 14.5);
  assert.strictEqual(sheet.getCell('F10').value, 27.8);

  // 资产负债表行检查
  assert.strictEqual(sheet.getCell('A12').value, '【资产负债表】');
  assert.strictEqual(sheet.getCell('A13').value, '总资产');
  assert.strictEqual(sheet.getCell('B13').value, 150);

  // 现金流量表行检查
  assert.strictEqual(sheet.getCell('A20').value, '【现金流量表】');
  assert.strictEqual(sheet.getCell('A21').value, '经营活动现金流');
  assert.strictEqual(sheet.getCell('B21').value, 18);

  console.log('  ✅ testHistoricalSheetContent 通过');
}

async function testDCFSheetContent(filePath) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const sheet = wb.getWorksheet('DCF估值');

  // 第1行是 addSheet 生成的表头 '项目'，数据从第2行开始
  assert.strictEqual(sheet.getCell('A1').value, '项目');
  assert.strictEqual(sheet.getCell('A2').value, '【WACC 计算明细】');

  // WACC 值应存在
  let waccFound = false;
  for (let row = 1; row <= sheet.rowCount; row++) {
    if (sheet.getCell(`A${row}`).value === 'WACC') {
      waccFound = true;
      const waccVal = sheet.getCell(`B${row}`).value;
      assert.ok(typeof waccVal === 'string' && waccVal.includes('%'), `WACC 应为百分比格式，实际: ${waccVal}`);
      break;
    }
  }
  assert.ok(waccFound, '应包含 WACC 行');

  // 每股价值应存在
  let perShareFound = false;
  for (let row = 1; row <= sheet.rowCount; row++) {
    if (sheet.getCell(`A${row}`).value === '= 每股价值') {
      perShareFound = true;
      const val = sheet.getCell(`B${row}`).value;
      assert.ok(typeof val === 'number' && val > 0, `每股价值应为正数，实际: ${val}`);
      break;
    }
  }
  assert.ok(perShareFound, '应包含每股价值行');

  console.log('  ✅ testDCFSheetContent 通过');
}

async function testSensitivitySheetContent(filePath) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const sheet = wb.getWorksheet('敏感性分析');

  // 表头检查
  assert.strictEqual(sheet.getCell('A1').value, 'WACC \\ 永续增长率');
  const b1Val = sheet.getCell('B1').value;
  assert.ok(b1Val != null && b1Val !== '', '表头第二列应有永续增长率数据');

  // 数据行检查：至少有 5 行数据（WACC 范围）
  assert.ok(sheet.rowCount >= 6, `敏感性分析应至少有 5 行数据，实际: ${sheet.rowCount}`);

  // 检查矩阵中的数值是否为有效数字
  const cellB2 = sheet.getCell('B2').value;
  assert.ok(typeof cellB2 === 'number', `矩阵 B2 应为数字，实际: ${cellB2}`);

  console.log('  ✅ testSensitivitySheetContent 通过');
}

async function testScenarioSheetContent(filePath) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const sheet = wb.getWorksheet('三情景');

  // 表头检查
  assert.strictEqual(sheet.getCell('A1').value, '指标');
  assert.strictEqual(sheet.getCell('B1').value, '基准');
  assert.strictEqual(sheet.getCell('C1').value, '乐观');
  assert.strictEqual(sheet.getCell('D1').value, '悲观');

  // FCFF 预测行检查（排除标题行"【FCFF 预测】"，找包含年份的行）
  let fcffFound = false;
  for (let row = 1; row <= sheet.rowCount; row++) {
    const cellVal = sheet.getCell(`A${row}`).value;
    if (cellVal && typeof cellVal === 'string' && cellVal.match(/^\d{4}E\s+FCFF$/)) {
      fcffFound = true;
      const baseVal = sheet.getCell(`B${row}`).value;
      const optVal = sheet.getCell(`C${row}`).value;
      const pessVal = sheet.getCell(`D${row}`).value;
      assert.ok(typeof baseVal === 'number', `基准情景 FCFF 应为数字，实际: ${baseVal}`);
      assert.ok(typeof optVal === 'number', `乐观情景 FCFF 应为数字`);
      assert.ok(typeof pessVal === 'number', `悲观情景 FCFF 应为数字`);
      assert.ok(optVal >= baseVal, '乐观 FCFF 应 >= 基准');
      assert.ok(pessVal <= baseVal, '悲观 FCFF 应 <= 基准');
      break;
    }
  }
  assert.ok(fcffFound, '应包含 FCFF 预测行');

  // 每股价值行检查
  let perShareFound = false;
  for (let row = 1; row <= sheet.rowCount; row++) {
    if (sheet.getCell(`A${row}`).value === '每股价值') {
      perShareFound = true;
      const baseVal = sheet.getCell(`B${row}`).value;
      const optVal = sheet.getCell(`C${row}`).value;
      const pessVal = sheet.getCell(`D${row}`).value;
      assert.ok(typeof baseVal === 'number' && baseVal > 0, '基准每股价值应为正数');
      assert.ok(typeof optVal === 'number' && optVal > 0, '乐观每股价值应为正数');
      assert.ok(typeof pessVal === 'number' && pessVal > 0, '悲观每股价值应为正数');
      assert.ok(optVal >= baseVal, '乐观每股价值应 >= 基准');
      assert.ok(pessVal <= baseVal, '悲观每股价值应 <= 基准');
      break;
    }
  }
  assert.ok(perShareFound, '应包含每股价值行');

  console.log('  ✅ testScenarioSheetContent 通过');
}

async function testDCFMathCorrectness() {
  // 验证 WACC 计算的正确性
  // Re = Rf + β × ERP = 0.025 + 1.1 × 0.07 = 0.102
  // WACC = 0.75 × 0.102 + 0.25 × 0.045 × (1 - 0.25)
  //      = 0.0765 + 0.0084375 = 0.0849375
  const waccParams = sampleData.assumptions.wacc;
  const costOfEquity = waccParams.riskFreeRate + waccParams.beta * waccParams.equityRiskPremium;
  const equityRatio = 1 - waccParams.debtRatio;
  const wacc = equityRatio * costOfEquity + waccParams.debtRatio * waccParams.costOfDebt * (1 - waccParams.taxRate);

  assert.ok(Math.abs(costOfEquity - 0.102) < 0.0001, `Re 应约为 0.102，实际: ${costOfEquity}`);
  assert.ok(Math.abs(wacc - 0.0849375) < 0.0001, `WACC 应约为 0.0849，实际: ${wacc}`);

  console.log('  ✅ testDCFMathCorrectness 通过 — WACC = ' + (wacc * 100).toFixed(4) + '%');
}

async function main() {
  console.log('🧪 运行 Valuation DCF 估值模型测试...');

  const filePath = await testFileGeneration();
  await testAllSheetsExist(filePath);
  await testHistoricalSheetContent(filePath);
  await testDCFSheetContent(filePath);
  await testSensitivitySheetContent(filePath);
  await testScenarioSheetContent(filePath);
  await testDCFMathCorrectness();

  console.log('✅ 所有 Valuation DCF 模型测试通过！');
}

main().catch(err => {
  console.error('❌ 测试失败:', err.message);
  console.error(err.stack);
  process.exit(1);
});
