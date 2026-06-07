import dayjs from 'dayjs';
import { dbService } from './database';
import type {
  BloodType,
  BloodComponentType,
  StatisticsData,
  Inventory,
  DonationRecord,
  BloodIssue,
  ClinicalDemand,
} from '../types';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as echarts from 'echarts';

const isDateInRange = (dateStr: string, start: string, end: string): boolean => {
  const d = dayjs(dateStr).startOf('day');
  const s = dayjs(start).startOf('day');
  const e = dayjs(end).endOf('day');
  return (d.isAfter(s) || d.isSame(s, 'day')) && (d.isBefore(e) || d.isSame(e, 'day'));
};

export class StatisticsService {
  static getStatistics(startDate: string, endDate: string): StatisticsData {
    const donations = dbService.getDonationRecords().filter(d => 
      isDateInRange(d.createTime, startDate, endDate) && 
      d.status !== '待初筛'
    );
    const issues = dbService.getBloodIssues().filter(i =>
      isDateInRange(i.applyTime, startDate, endDate)
    );
    const demands = dbService.getClinicalDemands().filter(d =>
      isDateInRange(d.date, startDate, endDate)
    );

    const byBloodType = this.calculateByBloodType(donations, issues);
    const byDepartment = this.calculateByDepartment(issues, demands);
    const byComponentType = this.calculateByComponentType(donations, issues);
    const summary = this.calculateSummary(donations, issues, demands);

    return {
      dateRange: [startDate, endDate],
      byBloodType,
      byDepartment,
      byComponentType,
      summary,
    };
  }

  private static calculateByBloodType(
    donations: DonationRecord[],
    issues: BloodIssue[]
  ): StatisticsData['byBloodType'] {
    const bloodTypes: BloodType[] = ['A', 'B', 'AB', 'O'];
    return bloodTypes.map(bt => {
      const donorMap: Record<string, BloodType | null> = {};
      dbService.getDonors().forEach(d => { donorMap[d.id] = d.bloodType; });

      const collected = donations
        .filter(d => donorMap[d.donorId] === bt && d.status !== '检测不合格')
        .reduce((sum, d) => sum + d.donationAmount, 0);

      const issued = issues
        .filter(i => i.recipientBloodType === bt && i.status === '已发放')
        .reduce((sum, i) => sum + i.totalVolume, 0);

      const discarded = donations
        .filter(d => donorMap[d.donorId] === bt && d.status === '检测不合格')
        .reduce((sum, d) => sum + d.donationAmount, 0);

      return { bloodType: bt, collected, issued, discarded };
    });
  }

  private static calculateByDepartment(
    issues: BloodIssue[],
    demands: ClinicalDemand[]
  ): StatisticsData['byDepartment'] {
    const deptMap: Record<string, { issued: number; totalDemanded: number; satisfied: number }> = {};

    for (const d of demands) {
      if (!deptMap[d.department]) {
        deptMap[d.department] = { issued: 0, totalDemanded: 0, satisfied: 0 };
      }
      deptMap[d.department].totalDemanded += d.amount;
      if (d.status === '已满足') {
        deptMap[d.department].satisfied += d.amount;
      }
    }

    for (const i of issues) {
      if (i.status === '已发放') {
        if (!deptMap[i.department]) {
          deptMap[i.department] = { issued: 0, totalDemanded: 0, satisfied: 0 };
        }
        deptMap[i.department].issued += i.totalVolume;
      }
    }

    return Object.entries(deptMap).map(([department, data]) => ({
      department,
      issued: data.issued,
      satisfactionRate: data.totalDemanded > 0 ? Math.round((data.satisfied / data.totalDemanded) * 100) : 100,
    }));
  }

  private static calculateByComponentType(
    donations: DonationRecord[],
    issues: BloodIssue[]
  ): StatisticsData['byComponentType'] {
    const componentTypes: BloodComponentType[] = ['全血', '红细胞', '血浆', '血小板', '冷沉淀'];

    return componentTypes.map(ct => {
      const collected = donations
        .filter(d => {
        if (ct === '全血') return d.donationType === '全血' && d.status !== '检测不合格';
        if (ct === '血小板') return d.donationType === '单采血小板' && d.status !== '检测不合格';
        return d.donationType === '全血' && d.status !== '检测不合格';
      })
        .reduce((sum, d) => sum + d.donationAmount, 0) / (ct === '全血' ? 1 : 2);

      const issued = issues
        .filter(i => i.status === '已发放')
        .reduce((sum, i) => {
          const comp = i.components.find(c => c.componentType === ct);
          return sum + (comp ? comp.volume : 0);
        }, 0);

      return { componentType: ct, collected: Math.round(collected), issued };
    });
  }

  private static calculateSummary(
    donations: DonationRecord[],
    issues: BloodIssue[],
    demands: ClinicalDemand[]
  ): StatisticsData['summary'] {
    const totalCollected = donations
      .filter(d => d.status !== '检测不合格')
      .reduce((sum, d) => sum + d.donationAmount, 0);

    const totalDiscarded = donations
      .filter(d => d.status === '检测不合格')
      .reduce((sum, d) => sum + d.donationAmount, 0);

    const totalIssued = issues
      .filter(i => i.status === '已发放')
      .reduce((sum, i) => sum + i.totalVolume, 0);

    const totalWithDiscard = totalCollected + totalDiscarded;
    const discardRate = totalWithDiscard > 0 ? Math.round((totalDiscarded / totalWithDiscard) * 10000) / 100 : 0;

    const totalDemanded = demands.reduce((sum, d) => sum + d.amount, 0);
    const totalSatisfied = demands.filter(d => d.status === '已满足').reduce((sum, d) => sum + d.amount, 0);
    const satisfactionRate = totalDemanded > 0 ? Math.round((totalSatisfied / totalDemanded) * 10000) / 100 : 100;

    return {
      totalCollected,
      totalIssued,
      totalDiscarded,
      discardRate,
      satisfactionRate,
    };
  }

  static getInventoryHeatmapData() {
    const inventories = dbService.getInventories().filter(i => i.status === '在库');
    const bloodTypes: BloodType[] = ['A', 'B', 'AB', 'O'];
    const componentTypes: BloodComponentType[] = ['全血', '红细胞', '血浆', '血小板', '冷沉淀'];

    const data: { bloodType: BloodType; componentType: BloodComponentType; volume: number; expiringSoon: number }[][] = [];

    for (const bt of bloodTypes) {
      const row: { bloodType: BloodType; componentType: BloodComponentType; volume: number; expiringSoon: number }[] = [];
      for (const ct of componentTypes) {
        const items = inventories.filter(i => i.bloodType === bt && i.componentType === ct);
        const volume = items.reduce((sum, i) => sum + i.volume, 0);
        const expiringSoon = items.filter(i => dayjs(i.expiryDate).diff(dayjs(), 'day') <= 7).reduce((sum, i) => sum + i.volume, 0);
        row.push({ bloodType: bt, componentType: ct, volume, expiringSoon });
      }
      data.push(row);
    }

    return data;
  }

  private static generateChartImage(option: any): Promise<string> {
    return new Promise((resolve) => {
      const chartDom = document.createElement('div');
      chartDom.style.width = '800px';
      chartDom.style.height = '400px';
      chartDom.style.position = 'absolute';
      chartDom.style.left = '-9999px';
      document.body.appendChild(chartDom);

      const chart = echarts.init(chartDom);
      chart.setOption(option);

      setTimeout(() => {
        const dataUrl = chart.getDataURL({
          type: 'png',
          pixelRatio: 2,
          backgroundColor: '#fff',
        });
        chart.dispose();
        document.body.removeChild(chartDom);
        resolve(dataUrl);
      }, 500);
    });
  }

  static async exportMonthlyReport(month: string): Promise<void> {
    const startDate = dayjs(month + '-01').format('YYYY-MM-DD');
    const endDate = dayjs(month + '-01').endOf('month').format('YYYY-MM-DD');
    const stats = this.getStatistics(startDate, endDate);

    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const centerX = pageWidth / 2;

    doc.setFontSize(22);
    doc.setFont('helvetica', 'bold');
    doc.text('血站采供血质量月度报告', centerX, 25, { align: 'center' });
    
    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.5);
    doc.line(20, 32, pageWidth - 20, 32);
    
    doc.text(`报告期间: ${startDate} 至 ${endDate}`, 20, 42);
    doc.text(`生成时间: ${dayjs().format('YYYY-MM-DD HH:mm:ss')}`, 20, 50);
    doc.text(`报告编号: BB-${dayjs().format('YYYYMMDDHHmmss')}`, 20, 58);
    doc.text('编制单位: 血站质量管理科', pageWidth - 60, 50, { align: 'right' });

    let currentY = 70;

    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('一、总体情况', 20, currentY);
    currentY += 8;

    autoTable(doc, {
      startY: currentY,
      head: [['指标名称', '数值', '单位']],
      body: [
        ['总采血量', stats.summary.totalCollected.toLocaleString(), 'ml'],
        ['总供血量', stats.summary.totalIssued.toLocaleString(), 'ml'],
        ['报废量', stats.summary.totalDiscarded.toLocaleString(), 'ml'],
        ['报废率', stats.summary.discardRate.toFixed(2) + '%', ''],
        ['临床满足率', stats.summary.satisfactionRate.toFixed(2) + '%', ''],
      ],
      theme: 'grid',
      headStyles: { fillColor: [24, 144, 255], textColor: 255, fontSize: 11, fontStyle: 'bold' },
      bodyStyles: { fontSize: 10 },
      alternateRowStyles: { fillColor: [240, 248, 255] },
      styles: { cellPadding: 5 },
    });

    currentY = (doc as any).lastAutoTable.finalY + 15;

    if (currentY > 250) {
      doc.addPage();
      currentY = 30;
    }

    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('二、血型统计图表', 20, currentY);
    currentY += 10;

    const bloodTypeChartOption = {
      tooltip: { trigger: 'axis' },
      legend: { data: ['采集量', '供血量', '报废量'], bottom: 0 },
      xAxis: { type: 'category', data: stats.byBloodType.map(d => d.bloodType + '型') },
      yAxis: { type: 'value', name: 'ml' },
      series: [
        { name: '采集量', type: 'bar', data: stats.byBloodType.map(d => d.collected), itemStyle: { color: '#1890ff' } },
        { name: '供血量', type: 'bar', data: stats.byBloodType.map(d => d.issued), itemStyle: { color: '#52c41a' } },
        { name: '报废量', type: 'bar', data: stats.byBloodType.map(d => d.discarded), itemStyle: { color: '#ff4d4f' } },
      ],
      grid: { left: '10%', right: '5%', bottom: '15%', top: '10%' },
    };

    const bloodTypeImg = await this.generateChartImage(bloodTypeChartOption);
    const imgWidth = pageWidth - 40;
    const imgHeight = (imgWidth * 400) / 800;
    doc.addImage(bloodTypeImg, 'PNG', 20, currentY, imgWidth, imgHeight);
    currentY += imgHeight + 15;

    if (currentY > 230) {
      doc.addPage();
      currentY = 30;
    }

    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('三、按血型统计明细', 20, currentY);
    currentY += 8;

    autoTable(doc, {
      startY: currentY,
      head: [['血型', '采集量(ml)', '供血量(ml)', '报废量(ml)', '报废率(%)']],
      body: stats.byBloodType.map(d => [
        d.bloodType + '型',
        d.collected.toLocaleString(),
        d.issued.toLocaleString(),
        d.discarded.toLocaleString(),
        d.collected > 0 ? ((d.discarded / (d.collected + d.discarded)) * 100).toFixed(2) : '0.00',
      ]),
      theme: 'grid',
      headStyles: { fillColor: [82, 196, 26], textColor: 255, fontSize: 11, fontStyle: 'bold' },
      bodyStyles: { fontSize: 10 },
      alternateRowStyles: { fillColor: [246, 255, 240] },
      styles: { cellPadding: 5 },
    });

    currentY = (doc as any).lastAutoTable.finalY + 15;

    if (currentY > 220) {
      doc.addPage();
      currentY = 30;
    }

    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('四、科室供血统计', 20, currentY);
    currentY += 8;

    autoTable(doc, {
      startY: currentY,
      head: [['科室', '供血量(ml)', '临床满足率(%)']],
      body: stats.byDepartment.map(d => [
        d.department,
        d.issued.toLocaleString(),
        d.satisfactionRate.toFixed(2),
      ]),
      theme: 'grid',
      headStyles: { fillColor: [114, 46, 209], textColor: 255, fontSize: 11, fontStyle: 'bold' },
      bodyStyles: { fontSize: 10 },
      alternateRowStyles: { fillColor: [249, 240, 255] },
      styles: { cellPadding: 5 },
    });

    currentY = (doc as any).lastAutoTable.finalY + 15;

    if (currentY > 220) {
      doc.addPage();
      currentY = 30;
    }

    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('五、按成分统计', 20, currentY);
    currentY += 8;

    autoTable(doc, {
      startY: currentY,
      head: [['成分类型', '采集量(ml)', '供血量(ml)']],
      body: stats.byComponentType.map(d => [
        d.componentType,
        d.collected.toLocaleString(),
        d.issued.toLocaleString(),
      ]),
      theme: 'grid',
      headStyles: { fillColor: [250, 173, 20], textColor: 255, fontSize: 11, fontStyle: 'bold' },
      bodyStyles: { fontSize: 10 },
      alternateRowStyles: { fillColor: [255, 251, 230] },
      styles: { cellPadding: 5 },
    });

    currentY = (doc as any).lastAutoTable.finalY + 15;

    if (currentY > 200) {
      doc.addPage();
      currentY = 30;
    }

    const componentChartOption = {
      tooltip: { trigger: 'item', formatter: '{b}: {c}ml ({d}%)' },
      legend: { orient: 'vertical', left: 'left' },
      series: [{
        type: 'pie',
        radius: ['40%', '70%'],
        center: ['50%', '50%'],
        data: stats.byComponentType.filter(d => d.collected > 0).map(d => ({
          name: d.componentType,
          value: d.collected,
        })),
        label: {
          formatter: '{b}\n{c}ml\n({d}%)',
        },
      }],
      color: ['#1890ff', '#52c41a', '#faad14', '#722ed1', '#eb2f96'],
    };

    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('六、成分占比分布图', 20, currentY);
    currentY += 10;

    const componentImg = await this.generateChartImage(componentChartOption);
    doc.addImage(componentImg, 'PNG', 20, currentY, imgWidth, imgHeight);
    currentY += imgHeight + 20;

    const pageCount = (doc as any).internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      const pageHeight = doc.internal.pageSize.getHeight();
      
      doc.setFontSize(8);
      doc.setTextColor(150, 150, 150);
      doc.setDrawColor(200, 200, 200);
      doc.setLineWidth(0.3);
      doc.line(20, pageHeight - 20, pageWidth - 20, pageHeight - 20);
      
      doc.text(`第 ${i} 页 / 共 ${pageCount} 页`, centerX, pageHeight - 12, { align: 'center' });
      doc.text('血站采供血智能调度与质量追溯系统', 20, pageHeight - 12);
      doc.text('本报告由系统自动生成', pageWidth - 20, pageHeight - 12, { align: 'right' });
    }

    doc.save(`血站质量报告_${month}.pdf`);
  }
}
