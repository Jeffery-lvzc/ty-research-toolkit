/**
 * Claude Code 适配器
 * 输出格式: .claude/skills/<skill-name>/SKILL.md
 */

const fs = require('fs');
const path = require('path');

// 4 个技能的定义
const SKILLS = [
  {
    name: 'finance-report-analyzer',
    sourceFile: '01-finance-report-analyzer.md',
    description: '上市公司财报深度拆解分析 — 提取核心指标、检测异常信号、提炼管理层表态、网络搜索补充。上传 PDF/Excel 财报文件后自动触发。',
    triggers: ['分析财报', '拆解年报', '分析年报', '财报分析', '财务异常', '批量分析财报', '对比财报', '提炼管理层表态'],
  },
  {
    name: 'comparable-company',
    sourceFile: '02-comparable-company.md',
    description: '可比公司分析 — 同业估值对比、行业供需分析、波特五力分析、综合排名。输入多家公司名称或财报后自动触发。',
    triggers: ['对比公司', '可比公司', '行业分析', '产业链分析', '同业对比', '估值对比', '竞争格局', '波特五力'],
  },
  {
    name: 'valuation-model',
    sourceFile: '03-valuation-model.md',
    description: '财务估值模型 — DCF 自由现金流折现、三情景测算、敏感性分析、目标价推导。输入财务数据后自动生成完整估值模型。',
    triggers: ['估值模型', 'DCF', '估值测算', '敏感性分析', '三情景', '自由现金流', '目标价', '内在价值'],
  },
  {
    name: 'industry-research',
    sourceFile: '04-industry-research.md',
    description: '产业链/政策/舆情汇总 — 行业发展阶段判断、政策条款梳理、产业链上中下游分析、卖方观点汇总、催化剂与风险识别。',
    triggers: ['行业研究', '行业梳理', '政策梳理', '舆情汇总', '卖方观点', '产业链', '催化剂', '行业分析'],
  },
  {
    name: 'ty-full-analysis',
    sourceFile: '05-ty-full-analysis.md',
    description: '投研全景分析 — 一站式完成财报拆解、行业研究、可比公司、DCF估值全流程。输入"全景分析"或"完整投研"自动触发全部4个模块。',
    triggers: ['全景分析', '完整投研', '一站式分析', '全面分析', '投研报告', '深度覆盖', '完整分析', '投研全景'],
  },
];

/**
 * 将 <!-- include: refs/xxx.md --> 标记替换为 Claude Code 的 Read 指令
 */
function transformIncludes(content, skillName) {
  // 替换 <!-- include: refs/xxx.md --> 为 Claude Code 的 Read 指令
  content = content.replace(
    /<!-- include: refs\/([\w-]+\.md) -->/g,
    (match, filename) => {
      return `**请先读取子提示词：** 读取 \`.claude/skills/${skillName}/refs/${filename}\` 并按其中的规则执行。`;
    }
  );
  return content;
}

/**
 * 添加 Claude Code 特有的工具调用指令
 */
function addToolInstructions(content, skillName) {
  // 替换 CLI 命令为 Claude Code 的 node -e 命令
  content = content.replace(
    /npx ty-research generate (excel|html) --input <json文件> --type (\S+) --output <输出目录>/g,
    (match, format, type) => {
      if (format === 'excel') {
        return `将 JSON 数据写入临时文件后，运行 node 脚本生成 Excel（具体命令见下方）`;
      }
      return `读取模板文件 \`.claude/skills/${skillName}/templates/report-base.html\` 并填充数据`;
    }
  );
  return content;
}

/**
 * 为 Claude Code 格式化单个技能
 */
function formatSkillMarkdown(skill, coreDir) {
  const sourcePath = path.join(coreDir, 'prompts', skill.sourceFile);
  let content = fs.readFileSync(sourcePath, 'utf-8');

  // 转换 include 标记
  content = transformIncludes(content, skill.name);

  // 添加 YAML frontmatter
  const frontmatter = [
    '---',
    `name: ${skill.name}`,
    `description: ${skill.description}`,
    'triggers:',
    ...skill.triggers.map(t => `  - ${t}`),
    '---',
    '',
  ].join('\n');

  // 替换通用的 CLI 指令为 Claude Code 特有指令
  content = content.replace(
    /```bash\nnpx ty-research generate excel --input <json文件> --type (\S+) --output <输出目录>\n```/g,
    (match, type) => {
      const generatorMap = {
        'financial-report': 'financial-report',
        'comparable': 'comparable-table',
        'valuation-dcf': 'valuation-dcf',
        'industry-report': 'industry-report',
      };
      const gen = generatorMap[type] || type;
      return '```bash\n' +
        `node -e "const m = require('./.claude/skills/_ty-shared/generators/${gen}'); const d = require('./<json文件>'); Object.values(m)[0](d, './output').then(p => console.log('生成完成:', p))"\n` +
        '```';
    }
  );

  return frontmatter + content;
}

/**
 * 安装到目标目录
 */
function install(targetDir, toolkitDir) {
  const skillsDir = path.join(targetDir, '.claude', 'skills');
  const sharedDir = path.join(skillsDir, '_ty-shared');
  const coreDir = path.join(toolkitDir, 'core');

  // 安装共享资源
  const generatorsDir = path.join(sharedDir, 'generators');
  fs.mkdirSync(generatorsDir, { recursive: true });
  fs.mkdirSync(path.join(sharedDir, 'generators', 'templates'), { recursive: true });

  // 复制 generators
  const genFiles = fs.readdirSync(path.join(coreDir, 'generators')).filter(f => f.endsWith('.js'));
  for (const f of genFiles) {
    fs.copyFileSync(
      path.join(coreDir, 'generators', f),
      path.join(generatorsDir, f)
    );
  }
  // 复制 HTML 模板
  const templateDir = path.join(coreDir, 'generators', 'templates');
  if (fs.existsSync(templateDir)) {
    const htmlFiles = fs.readdirSync(templateDir);
    for (const f of htmlFiles) {
      fs.copyFileSync(path.join(templateDir, f), path.join(generatorsDir, 'templates', f));
    }
  }

  // 安装各技能
  for (const skill of SKILLS) {
    const skillDir = path.join(skillsDir, skill.name);
    const refsDir = path.join(skillDir, 'refs');
    fs.mkdirSync(refsDir, { recursive: true });

    // 生成 SKILL.md
    const skillContent = formatSkillMarkdown(skill, coreDir);
    fs.writeFileSync(path.join(skillDir, 'SKILL.md'), skillContent, 'utf-8');

    // 复制 refs 子提示词
    const refsDirSource = path.join(coreDir, 'prompts', 'refs');
    if (fs.existsSync(refsDirSource)) {
      const refFiles = fs.readdirSync(refsDirSource).filter(f => f.endsWith('.md'));
      for (const f of refFiles) {
        fs.copyFileSync(path.join(refsDirSource, f), path.join(refsDir, f));
      }
    }
  }

  return skillsDir;
}

module.exports = { install, SKILLS, formatSkillMarkdown };
