const ExcelJS = require('exceljs');
const path = require('path');
const fs = require('fs');

/**
 * Excel 生成器核心类
 * 封装 exceljs，提供财报分析专用的表格生成方法
 */
class ExcelGenerator {
  constructor(filename) {
    this.filename = filename;
    this.workbook = new ExcelJS.Workbook();
    this.workbook.creator = '基本面研究工具包';
    this.workbook.created = new Date();
  }

  /**
   * 添加通用数据工作表
   */
  addSheet(name, headers, data, options = {}) {
    const sheet = this.workbook.addWorksheet(name);

    // 表头行
    const headerRow = sheet.addRow(headers);
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF4472C4' }
      };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = this._createBorder();
    });
    sheet.getRow(1).height = 28;

    // 数据行
    data.forEach((rowData, index) => {
      const row = sheet.addRow(rowData);
      row.eachCell((cell, colNumber) => {
        cell.border = this._createBorder();
        cell.alignment = { vertical: 'middle' };
        if (typeof cell.value === 'number') {
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
          if (options.numberFormat) {
            cell.numFmt = options.numberFormat;
          } else {
            cell.numFmt = '#,##0.00';
          }
        }
      });
      if (index % 2 === 1) {
        row.eachCell((cell) => {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFD9E2F3' }
          };
        });
      }
    });

    // 自动列宽
    sheet.columns.forEach((col, i) => {
      let maxLen = String(headers[i] || '').length;
      data.forEach(row => {
        const val = row[i];
        const len = val != null ? String(val).length : 0;
        if (len > maxLen) maxLen = len;
      });
      col.width = Math.max(maxLen * 1.8 + 2, 12);
    });

    return sheet;
  }

  /**
   * 添加异常信号工作表
   */
  addAnomalySheet(name, anomalies) {
    const headers = ['异常信号', '严重级别', '相关指标', '详细说明', '建议关注'];
    const data = anomalies.map(a => [
      a.signal,
      a.severity === 'high' ? '🚨 高' : a.severity === 'medium' ? '⚠️ 中' : '💡 低',
      a.metric || '',
      a.detail || '',
      a.suggestion || ''
    ]);
    const sheet = this.addSheet(name, headers, data);

    for (let i = 2; i <= anomalies.length + 1; i++) {
      const cell = sheet.getCell(`B${i}`);
      if (anomalies[i - 2].severity === 'high') {
        cell.font = { color: { argb: 'FFFF0000' }, bold: true };
      } else if (anomalies[i - 2].severity === 'medium') {
        cell.font = { color: { argb: 'FFFF8C00' }, bold: true };
      }
    }
    return sheet;
  }

  /**
   * 添加横向对比工作表
   */
  addComparisonSheet(name, companies, metrics) {
    const headers = ['指标', ...companies];
    const data = metrics.map(m => [m.name, ...m.values]);
    return this.addSheet(name, headers, data);
  }

  /**
   * 添加管理层表态工作表
   */
  addSentimentSheet(name, sentiment) {
    const headers = ['类别', '内容'];
    const data = [
      ['核心战略', sentiment.strategy || ''],
      ['业绩指引', sentiment.guidance || ''],
      ['风险提示', sentiment.risks || ''],
      ['资本开支计划', sentiment.capexPlan || ''],
      ['分红回购计划', sentiment.dividendPlan || '']
    ];
    return this.addSheet(name, headers, data);
  }

  /**
   * 保存 Excel 文件
   */
  async save(outputPath) {
    if (!fs.existsSync(outputPath)) {
      fs.mkdirSync(outputPath, { recursive: true });
    }
    const fullPath = path.join(outputPath, this.filename);
    await this.workbook.xlsx.writeFile(fullPath);
    return fullPath;
  }

  _createBorder() {
    return {
      top: { style: 'thin', color: { argb: 'FFD9D9D9' } },
      left: { style: 'thin', color: { argb: 'FFD9D9D9' } },
      bottom: { style: 'thin', color: { argb: 'FFD9D9D9' } },
      right: { style: 'thin', color: { argb: 'FFD9D9D9' } }
    };
  }
}

module.exports = ExcelGenerator;
