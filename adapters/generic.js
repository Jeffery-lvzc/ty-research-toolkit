/**
 * 通用 Markdown 适配器
 * 输出格式: prompts/<name>.md（纯 Markdown，可粘贴到任何 AI 对话）
 *
 * 特点：
 * - 内联所有子提示词（自包含）
 * - 去掉所有 CLI 命令，改为"直接输出以下格式"
 * - 无 frontmatter
 */

const fs = require('fs');
const path = require('path');

const PROMPTS = [
  {
    name: '01-finance-report-analyzer',
    sourceFile: '01-finance-report-analyzer.md',
  },
  {
    name: '02-comparable-company',
    sourceFile: '02-comparable-company.md',
  },
  {
    name: '03-valuation-model',
    sourceFile: '03-valuation-model.md',
  },
  {
    name: '04-industry-research',
    sourceFile: '04-industry-research.md',
  },
  {
    name: '05-ty-full-analysis',
    sourceFile: '05-ty-full-analysis.md',
  },
];

/**
 * 内联所有 include 标记
 */
function transformForGeneric(content, coreDir) {
  // 内联替换 <!-- include: refs/xxx.md -->
  content = content.replace(
    /<!-- include: refs\/([\w-]+\.md) -->/g,
    (match, filename) => {
      const refPath = path.join(coreDir, 'prompts', 'refs', filename);
      if (fs.existsSync(refPath)) {
        const refContent = fs.readFileSync(refPath, 'utf-8');
        return refContent.trim();
      }
      return `[引用文件: ${filename}]`;
    }
  );

  // 替换 CLI 命令为纯文本指令
  content = content.replace(
    /```bash\nnpx ty-research generate excel --input <json文件> --type \S+ --output <输出目录>\n```/g,
    '如果已安装 ty-research-toolkit，可将 JSON 保存到文件后运行 `npx ty-research generate excel --input <文件> --type <类型> --output <目录>` 生成格式化 Excel。否则直接按以下 Markdown 格式输出。'
  );
  content = content.replace(
    /```bash\nnpx ty-research generate html --input <json文件> --type \S+ --output <输出目录>\n```/g,
    '如果已安装 ty-research-toolkit，可运行 `npx ty-research generate html` 生成 HTML 报告。否则直接按以下 Markdown 格式输出。'
  );

  return content;
}

function install(targetDir, toolkitDir) {
  const outputDir = path.join(targetDir, 'prompts');
  const coreDir = path.join(toolkitDir, 'core');
  fs.mkdirSync(outputDir, { recursive: true });

  for (const prompt of PROMPTS) {
    const sourcePath = path.join(coreDir, 'prompts', prompt.sourceFile);
    let content = fs.readFileSync(sourcePath, 'utf-8');
    content = transformForGeneric(content, coreDir);

    fs.writeFileSync(path.join(outputDir, `${prompt.name}.md`), content, 'utf-8');
  }

  // 生成使用说明
  const readme = `# TY 投研工具包 — 通用提示词

本目录包含 4 个投研分析提示词，可直接复制粘贴到任何 AI 对话中使用（ChatGPT、Claude.ai、Kimi、Gemini 等）。

## 使用方法

1. 打开对应的 .md 文件
2. 复制全部内容
3. 粘贴到 AI 对话框
4. 同时上传财报/研报 PDF 文件
5. AI 将按提示词中的流程进行分析

## 模块说明

| 文件 | 功能 | 使用场景 |
|------|------|----------|
| 01-finance-report-analyzer.md | 财报深度拆解 | 上传年报/季报 PDF，要求全面分析 |
| 02-comparable-company.md | 可比公司分析 | 上传多家公司财报，要求横向对比 |
| 03-valuation-model.md | DCF 估值模型 | 上传财务数据，要求测算目标价 |
| 04-industry-research.md | 行业深度研究 | 上传研报/政策文件，要求梳理行业 |

## Excel 生成（可选）

如果需要生成格式化的 Excel 文件，需要额外安装：

\`\`\`bash
npm install -g ty-research-toolkit
\`\`\`

然后将 AI 输出的 JSON 数据保存到文件，运行：

\`\`\`bash
ty generate excel --input data.json --type financial-report --output ./output
\`\`\`
`;

  fs.writeFileSync(path.join(outputDir, 'README.md'), readme, 'utf-8');

  return outputDir;
}

module.exports = { install };
