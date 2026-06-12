/**
 * ty-research 一键安装脚本
 *
 * 将核心提示词和生成器安装到目标平台
 * 支持平台: claude-code, gemini-cli, cursor, copilot, generic
 */

const path = require('path');

// 平台适配器映射
const ADAPTERS = {
  'claude-code': require('../adapters/claude-code'),
  'gemini-cli': require('../adapters/gemini-cli'),
  'cursor': require('../adapters/cursor'),
  'copilot': require('../adapters/copilot'),
  'generic': require('../adapters/generic'),
};

/**
 * 安装到指定平台
 * @param {string} platform - 平台名称
 * @param {string} targetDir - 目标项目根目录
 * @param {string} toolkitDir - ty-research 工具包根目录
 */
async function installPlatform(platform, targetDir, toolkitDir) {
  const adapter = ADAPTERS[platform];
  if (!adapter) {
    throw new Error(`不支持的平台: ${platform}。支持: ${Object.keys(ADAPTERS).join(', ')}`);
  }

  const outputDir = adapter.install(targetDir, toolkitDir);
  return outputDir;
}

/**
 * 显示安装信息
 */
function showInstallInfo(platform, outputDir) {
  const info = {
    'claude-code': {
      name: 'Claude Code',
      files: '.claude/skills/',
      usage: '在项目根目录运行 claude，技能会自动加载',
    },
    'gemini-cli': {
      name: 'Gemini CLI',
      files: '.gemini/skills/',
      usage: '在项目根目录运行 gemini，技能会自动加载',
    },
    'cursor': {
      name: 'Cursor',
      files: '.cursor/rules/',
      usage: '在 Cursor 编辑器中打开项目，规则会自动加载',
    },
    'copilot': {
      name: 'GitHub Copilot',
      files: '.github/prompts/',
      usage: '在 VS Code 中使用 Copilot Chat 时，输入 @prompt 引用',
    },
    'generic': {
      name: '通用 Markdown',
      files: 'prompts/',
      usage: '打开 .md 文件，复制内容粘贴到任何 AI 对话框',
    },
  };

  const p = info[platform];
  if (p) {
    console.log(`  📁 文件位置: ${p.files}`);
    console.log(`  📖 使用方式: ${p.usage}`);
  }
}

module.exports = { installPlatform, showInstallInfo };
