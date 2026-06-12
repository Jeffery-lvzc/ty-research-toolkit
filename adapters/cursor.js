/**
 * Cursor 适配器
 * 输出格式: .cursor/rules/ty-<name>.mdc
 *
 * Cursor 使用 .mdc (MDC) 格式，含 YAML frontmatter + Markdown
 * 支持 Agent Requested 类型（AI 自动判断是否加载）
 */

const fs = require('fs');
const path = require('path');

const RULES = [
  {
    name: 'ty-finance-report-analyzer',
    sourceFile: '01-finance-report-analyzer.md',
    description: '上市公司财报深度拆解分析 — 提取指标、检测异常、提炼管理层表态。当用户上传财报 PDF/Excel 或要求分析财报时触发。',
    globs: ['**/*.{pdf,xlsx,xls}'],
  },
  {
    name: 'ty-comparable-company',
    sourceFile: '02-comparable-company.md',
    description: '可比公司分析 — 同业估值对比、行业供需、波特五力、综合排名。当用户要求对比多家公司或进行同业分析时触发。',
    globs: [],
  },
  {
    name: 'ty-valuation-model',
    sourceFile: '03-valuation-model.md',
    description: 'DCF 估值模型 — 自由现金流折现、三情景、敏感性分析。当用户要求估值建模或计算目标价时触发。',
    globs: [],
  },
  {
    name: 'ty-industry-research',
    sourceFile: '04-industry-research.md',
    description: '行业深度研究 — 产业链梳理、政策分析、卖方观点汇总、催化剂风险识别。当用户要求行业研究或产业链分析时触发。',
    globs: [],
  },
  {
    name: 'ty-full-analysis',
    sourceFile: '05-ty-full-analysis.md',
    description: '投研全景分析 — 一站式完成财报拆解、行业研究、可比公司、DCF估值全流程。当用户要求全面分析、完整投研时触发。',
    globs: [],
  },
];

/**
 * 转换 include 标记为 Cursor 的 @file 引用
 */
function transformForCursor(content, ruleName) {
  // 替换 <!-- include: refs/xxx.md --> 为 @file 引用
  content = content.replace(
    /<!-- include: refs\/([\w-]+\.md) -->/g,
    (match, filename) => {
      return `（详细规则见 @${filename}）`;
    }
  );

  // 替换 CLI 命令为通用指令
  content = content.replace(
    /```bash\nnpx ty-research generate \w+ --input <json文件> --type \S+ --output <输出目录>\n```/g,
    '将 JSON 数据保存到文件后，使用 ty-research CLI 或对应的生成器脚本生成输出文件。'
  );

  return content;
}

function install(targetDir, toolkitDir) {
  const rulesDir = path.join(targetDir, '.cursor', 'rules');
  const coreDir = path.join(toolkitDir, 'core');
  fs.mkdirSync(rulesDir, { recursive: true });

  for (const rule of RULES) {
    const sourcePath = path.join(coreDir, 'prompts', rule.sourceFile);
    let content = fs.readFileSync(sourcePath, 'utf-8');
    content = transformForCursor(content, rule.name);

    // 构建 MDC frontmatter
    const frontmatter = [
      '---',
      `description: ${rule.description}`,
      ...(rule.globs.length > 0 ? [`globs: ${JSON.stringify(rule.globs)}`] : []),
      'alwaysApply: false',
      '---',
      '',
    ].join('\n');

    const mdcContent = frontmatter + content;
    fs.writeFileSync(path.join(rulesDir, `${rule.name}.mdc`), mdcContent, 'utf-8');
  }

  // 复制 refs 到 rules 目录（供 @file 引用）
  const refsSource = path.join(coreDir, 'prompts', 'refs');
  if (fs.existsSync(refsSource)) {
    for (const f of fs.readdirSync(refsSource).filter(f => f.endsWith('.md'))) {
      fs.copyFileSync(path.join(refsSource, f), path.join(rulesDir, f));
    }
  }

  return rulesDir;
}

module.exports = { install };
