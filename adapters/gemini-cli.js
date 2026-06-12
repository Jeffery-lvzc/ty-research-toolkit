/**
 * Gemini CLI 适配器
 * 输出格式: .gemini/skills/<skill-name>/SKILL.md
 *
 * Gemini CLI 使用与 Claude Code 相同的 SKILL.md 格式（agentskills.io 标准）
 */

const fs = require('fs');
const path = require('path');
const claudeAdapter = require('./claude-code');

function install(targetDir, toolkitDir) {
  const skillsDir = path.join(targetDir, '.gemini', 'skills');
  const coreDir = path.join(toolkitDir, 'core');

  // 复用 Claude Code 适配器的逻辑，只改目标目录
  const SKILLS = claudeAdapter.SKILLS;

  // 安装共享资源
  const sharedDir = path.join(skillsDir, '_ty-shared');
  const generatorsDir = path.join(sharedDir, 'generators');
  fs.mkdirSync(path.join(generatorsDir, 'templates'), { recursive: true });

  // 复制 generators
  const genFiles = fs.readdirSync(path.join(coreDir, 'generators')).filter(f => f.endsWith('.js'));
  for (const f of genFiles) {
    fs.copyFileSync(path.join(coreDir, 'generators', f), path.join(generatorsDir, f));
  }
  const templateDir = path.join(coreDir, 'generators', 'templates');
  if (fs.existsSync(templateDir)) {
    for (const f of fs.readdirSync(templateDir)) {
      fs.copyFileSync(path.join(templateDir, f), path.join(generatorsDir, 'templates', f));
    }
  }

  // 安装各技能
  for (const skill of SKILLS) {
    const skillDir = path.join(skillsDir, skill.name);
    const refsDir = path.join(skillDir, 'refs');
    fs.mkdirSync(refsDir, { recursive: true });

    // 生成 SKILL.md（格式与 Claude Code 相同）
    const skillContent = claudeAdapter.formatSkillMarkdown(skill, coreDir)
      // 替换路径：.claude/skills/ → .gemini/skills/
      .replace(/\.claude\/skills\//g, '.gemini/skills/');

    fs.writeFileSync(path.join(skillDir, 'SKILL.md'), skillContent, 'utf-8');

    // 复制 refs
    const refsDirSource = path.join(coreDir, 'prompts', 'refs');
    if (fs.existsSync(refsDirSource)) {
      for (const f of fs.readdirSync(refsDirSource).filter(f => f.endsWith('.md'))) {
        fs.copyFileSync(path.join(refsDirSource, f), path.join(refsDir, f));
      }
    }
  }

  return skillsDir;
}

module.exports = { install };
