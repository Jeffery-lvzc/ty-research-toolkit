#!/usr/bin/env node

/**
 * ty-research — 公募基金基本面研究工具包 CLI
 *
 * 用法：
 *   ty generate excel  --input <json> --type <type> --output <dir>
 *   ty generate html   --input <json> --type <type> --output <dir>
 *   ty install --platform <claude-code|gemini-cli|cursor|copilot|generic|all> [--target <dir>]
 *   ty list
 */

const path = require('path');
const fs = require('fs');

// ---------------------------------------------------------------------------
// 解析命令行参数
// ---------------------------------------------------------------------------

function parseArgs(argv) {
  const args = { _: [] };
  let i = 2; // skip node + script
  while (i < argv.length) {
    const tok = argv[i];
    if (tok.startsWith('--')) {
      const key = tok.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        args[key] = next;
        i += 2;
      } else {
        args[key] = true;
        i += 1;
      }
    } else {
      args._.push(tok);
      i += 1;
    }
  }
  return args;
}

// ---------------------------------------------------------------------------
// generate 命令
// ---------------------------------------------------------------------------

const GENERATOR_MAP = {
  'financial-report': 'financial-report',
  'financial': 'financial-report',
  'comparable': 'comparable-table',
  'comparable-company': 'comparable-table',
  'valuation-dcf': 'valuation-dcf',
  'valuation': 'valuation-dcf',
  'industry-report': 'industry-report',
  'industry': 'industry-report',
};

function resolveGenerator(type) {
  return GENERATOR_MAP[type] || null;
}

async function cmdGenerate(args) {
  const format = args._[1]; // excel | html
  const inputPath = args.input;
  const type = args.type;
  const outputDir = args.output || './output';

  if (!format || !inputPath || !type) {
    console.error('用法: ty generate <excel|html> --input <json文件> --type <类型> [--output <目录>]');
    console.error('');
    console.error('支持的类型:');
    console.error('  financial-report   财报分析');
    console.error('  comparable         可比公司分析');
    console.error('  valuation-dcf      DCF估值模型');
    console.error('  industry-report    行业研究');
    process.exit(1);
  }

  // 读取 JSON 数据
  const absInput = path.resolve(inputPath);
  if (!fs.existsSync(absInput)) {
    console.error(`错误: 输入文件不存在: ${absInput}`);
    process.exit(1);
  }
  const data = JSON.parse(fs.readFileSync(absInput, 'utf-8'));

  // 确保输出目录存在
  const absOutput = path.resolve(outputDir);
  fs.mkdirSync(absOutput, { recursive: true });

  const generatorName = resolveGenerator(type);
  if (!generatorName) {
    console.error(`错误: 不支持的类型 "${type}"`);
    console.error('支持: financial-report, comparable, valuation-dcf, industry-report');
    process.exit(1);
  }

  if (format === 'excel') {
    const generatorPath = path.resolve(__dirname, '..', 'core', 'generators', `${generatorName}.js`);
    if (!fs.existsSync(generatorPath)) {
      console.error(`错误: 生成器不存在: ${generatorPath}`);
      process.exit(1);
    }
    const generator = require(generatorPath);
    // 各 generator 导出的函数名不同，统一调用约定
    const fn = generator.generateFinancialReport
      || generator.generateComparableReport
      || generator.generateValuationModel
      || generator.generateIndustryReport;

    if (!fn) {
      console.error(`错误: 生成器 ${generatorName} 未导出正确的生成函数`);
      process.exit(1);
    }

    const filePath = await fn(data, absOutput);
    console.log(`✅ Excel 已生成: ${filePath}`);
  } else if (format === 'html') {
    // HTML 生成：读取模板，简单替换占位符
    const templatePath = path.resolve(__dirname, '..', 'core', 'generators', 'templates', 'report-base.html');
    if (!fs.existsSync(templatePath)) {
      console.error('错误: HTML 模板不存在');
      process.exit(1);
    }
    let html = fs.readFileSync(templatePath, 'utf-8');

    // 基本占位符替换
    const company = data.companyName || data.industry || '未知';
    const stockCode = data.stockCode || '';
    const reportType = data.reportType || '';
    const reportPeriod = data.reportPeriod || data.analysisDate || '';
    const analysisDate = data.analysisDate || new Date().toISOString().slice(0, 10);

    html = html.replace(/\{\{COMPANY_NAME\}\}/g, company);
    html = html.replace(/\{\{STOCK_CODE\}\}/g, stockCode);
    html = html.replace(/\{\{REPORT_TYPE\}\}/g, reportType);
    html = html.replace(/\{\{REPORT_PERIOD\}\}/g, reportPeriod);
    html = html.replace(/\{\{ANALYSIS_DATE\}\}/g, analysisDate);

    // 将 JSON 数据序列化到页面中，供前端 JS 渲染
    const dataScript = `<script>window.__TY_DATA__ = ${JSON.stringify(data, null, 2)};</script>`;
    html = html.replace('</head>', `${dataScript}\n</head>`);

    const outName = `${company}_${reportPeriod || analysisDate}_报告.html`;
    const outPath = path.join(absOutput, outName);
    fs.writeFileSync(outPath, html, 'utf-8');
    console.log(`✅ HTML 已生成: ${outPath}`);
  } else {
    console.error(`错误: 不支持的格式 "${format}"，请使用 excel 或 html`);
    process.exit(1);
  }
}

// ---------------------------------------------------------------------------
// install 命令
// ---------------------------------------------------------------------------

async function cmdInstall(args) {
  const platform = args.platform;
  const targetDir = args.target || process.cwd();

  if (!platform) {
    console.error('用法: ty install --platform <平台> [--target <目标目录>]');
    console.error('');
    console.error('支持的平台:');
    console.error('  claude-code    安装为 Claude Code 技能');
    console.error('  gemini-cli     安装为 Gemini CLI 技能');
    console.error('  cursor         安装为 Cursor 规则');
    console.error('  copilot        安装为 GitHub Copilot 提示文件');
    console.error('  generic        生成纯 Markdown 提示词');
    console.error('  all            全部安装');
    process.exit(1);
  }

  const installScript = path.resolve(__dirname, '..', 'scripts', 'install.js');
  if (!fs.existsSync(installScript)) {
    console.error('错误: 安装脚本不存在');
    process.exit(1);
  }

  const { installPlatform } = require(installScript);

  const platforms = platform === 'all'
    ? ['claude-code', 'gemini-cli', 'cursor', 'copilot', 'generic']
    : [platform];

  for (const p of platforms) {
    console.log(`\n📦 安装到 ${p}...`);
    try {
      await installPlatform(p, targetDir, path.resolve(__dirname, '..'));
      console.log(`  ✅ ${p} 安装完成`);
    } catch (err) {
      console.error(`  ❌ ${p} 安装失败: ${err.message}`);
    }
  }
}

// ---------------------------------------------------------------------------
// list 命令
// ---------------------------------------------------------------------------

function cmdList() {
  console.log('📋 ty-research 可用模块:\n');
  const modules = [
    { name: 'finance-report-analyzer', desc: '财报深度拆解分析', file: '01-finance-report-analyzer.md' },
    { name: 'comparable-company', desc: '可比公司分析', file: '02-comparable-company.md' },
    { name: 'valuation-model', desc: 'DCF估值模型', file: '03-valuation-model.md' },
    { name: 'industry-research', desc: '行业深度研究', file: '04-industry-research.md' },
    { name: 'ty-full-analysis', desc: '投研全景分析（一键触发全部4个模块）', file: '05-ty-full-analysis.md' },
  ];
  for (const m of modules) {
    console.log(`  ${m.name.padEnd(30)} ${m.desc}`);
    console.log(`  ${''.padEnd(30)} core/prompts/${m.file}`);
  }
  console.log('\n💡 使用 "ty install --platform <平台>" 安装到目标平台');
}

// ---------------------------------------------------------------------------
// 主入口
// ---------------------------------------------------------------------------

async function main() {
  const args = parseArgs(process.argv);
  const command = args._[0];

  switch (command) {
    case 'generate':
      await cmdGenerate(args);
      break;
    case 'install':
      await cmdInstall(args);
      break;
    case 'list':
      cmdList();
      break;
    case 'version':
    case '-v':
    case '--version':
      const pkg = require(path.resolve(__dirname, '..', 'package.json'));
      console.log(`ty-research v${pkg.version}`);
      break;
    case 'help':
    case '-h':
    case '--help':
    default:
      console.log('ty-research — 公募基金基本面研究工具包\n');
      console.log('命令:');
      console.log('  generate <excel|html>  --input <json> --type <类型> [--output <目录>]');
      console.log('  install --platform <平台> [--target <目录>]');
      console.log('  list                   列出可用模块');
      console.log('  version                显示版本号');
      console.log('');
      console.log('平台: claude-code | gemini-cli | cursor | copilot | generic | all');
      console.log('类型: financial-report | comparable | valuation-dcf | industry-report');
      break;
  }
}

main().catch(err => {
  console.error('错误:', err.message);
  process.exit(1);
});
