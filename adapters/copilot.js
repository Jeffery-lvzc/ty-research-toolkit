/**
 * GitHub Copilot 适配器
 * 输出格式: .github/prompts/<name>.prompt.md
 *
 * Copilot 使用 .prompt.md 文件作为可复用提示模板
 * 同时生成 .github/copilot-instructions.md 作为全局指令
 */

const fs = require('fs');
const path = require('path');

const PROMPTS = [
  {
    name: 'ty-finance-report-analyzer',
    sourceFile: '01-finance-report-analyzer.md',
    title: '财报深度拆解分析',
  },
  {
    name: 'ty-comparable-company',
    sourceFile: '02-comparable-company.md',
    title: '可比公司分析',
  },
  {
    name: 'ty-valuation-model',
    sourceFile: '03-valuation-model.md',
    title: 'DCF估值模型',
  },
  {
    name: 'ty-industry-research',
    sourceFile: '04-industry-research.md',
    title: '行业深度研究',
  },
  {
    name: 'ty-full-analysis',
    sourceFile: '05-ty-full-analysis.md',
    title: '投研全景分析',
  },
];

/**
 * 转换 include 标记：内联子提示词内容
 */
function transformForCopilot(content, coreDir) {
  // 内联替换 <!-- include: refs/xxx.md -->
  content = content.replace(
    /<!-- include: refs\/([\w-]+\.md) -->/g,
    (match, filename) => {
      const refPath = path.join(coreDir, 'prompts', 'refs', filename);
      if (fs.existsSync(refPath)) {
        const refContent = fs.readFileSync(refPath, 'utf-8');
        return refContent;
      }
      return match;
    }
  );

  // 替换 CLI 命令为通用指令
  content = content.replace(
    /```bash\nnpx ty-research generate \w+ --input <json文件> --type \S+ --output <输出目录>\n```/g,
    '将 JSON 数据保存到文件后，使用 `npx ty-research generate` 命令生成输出。'
  );

  return content;
}

function install(targetDir, toolkitDir) {
  const promptsDir = path.join(targetDir, '.github', 'prompts');
  const coreDir = path.join(toolkitDir, 'core');
  fs.mkdirSync(promptsDir, { recursive: true });

  // 生成各 prompt 文件
  for (const prompt of PROMPTS) {
    const sourcePath = path.join(coreDir, 'prompts', prompt.sourceFile);
    let content = fs.readFileSync(sourcePath, 'utf-8');
    content = transformForCopilot(content, coreDir);

    fs.writeFileSync(path.join(promptsDir, `${prompt.name}.prompt.md`), content, 'utf-8');
  }

  // 生成 copilot-instructions.md（全局指令，简要说明可用模块）
  const instructions = `# TY 投研工具包 — Copilot 指令

本项目已安装 ty-research 投研工具包，包含以下分析模块：

| 模块 | 提示文件 | 触发场景 |
|------|----------|----------|
| 财报拆解 | \`.github/prompts/ty-finance-report-analyzer.prompt.md\` | 上传财报 PDF/Excel |
| 可比公司 | \`.github/prompts/ty-comparable-company.prompt.md\` | 对比多家公司 |
| DCF估值 | \`.github/prompts/ty-valuation-model.prompt.md\` | 估值建模 |
| 行业研究 | \`.github/prompts/ty-industry-research.prompt.md\` | 行业分析 |

当用户提到财报分析、公司对比、估值建模、行业研究等场景时，请引用对应的 prompt 文件。

Excel 输出需先安装: \`npm install ty-research-toolkit\`
`;

  const githubDir = path.join(targetDir, '.github');
  fs.mkdirSync(githubDir, { recursive: true });
  fs.writeFileSync(path.join(githubDir, 'copilot-instructions.md'), instructions, 'utf-8');

  return promptsDir;
}

module.exports = { install };
