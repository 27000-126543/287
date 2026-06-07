import React, { useState, useEffect } from 'react';
import {
  Card,
  Row,
  Col,
  DatePicker,
  Button,
  Space,
  Table,
  Tag,
  message,
  Select,
} from 'antd';
import { DownloadOutlined, BarChartOutlined, FileTextOutlined } from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import type { StatisticsData } from '../types';
import { StatisticsService } from '../services/statistics';
import dayjs from 'dayjs';

const { RangePicker } = DatePicker;

const StatisticsReport: React.FC = () => {
  const [dateRange, setDateRange] = useState<[string, string]>([
    dayjs().subtract(30, 'day').format('YYYY-MM-DD'),
    dayjs().format('YYYY-MM-DD'),
  ]);
  const [stats, setStats] = useState<StatisticsData | null>(null);
  const [selectedMonth, setSelectedMonth] = useState(dayjs().format('YYYY-MM'));

  useEffect(() => {
    loadStatistics();
  }, [dateRange]);

  const loadStatistics = () => {
    const data = StatisticsService.getStatistics(dateRange[0], dateRange[1]);
    setStats(data);
  };

  const handleExportPDF = async () => {
    try {
      await StatisticsService.exportMonthlyReport(selectedMonth);
      message.success('PDF报告已导出');
    } catch (e) {
      message.error('导出失败');
    }
  };

  const getBloodTypeChart = () => {
    if (!stats) return {};
    return {
      tooltip: { trigger: 'axis' },
      legend: { data: ['采集量', '供血量', '报废量'] },
      xAxis: { type: 'category', data: stats.byBloodType.map(d => d.bloodType + '型') },
      yAxis: { type: 'value', name: 'ml' },
      series: [
        { name: '采集量', type: 'bar', data: stats.byBloodType.map(d => d.collected), itemStyle: { color: '#1890ff' } },
        { name: '供血量', type: 'bar', data: stats.byBloodType.map(d => d.issued), itemStyle: { color: '#52c41a' } },
        { name: '报废量', type: 'bar', data: stats.byBloodType.map(d => d.discarded), itemStyle: { color: '#ff4d4f' } },
      ],
    };
  };

  const getDepartmentChart = () => {
    if (!stats) return {};
    return {
      tooltip: { trigger: 'axis' },
      xAxis: { type: 'category', data: stats.byDepartment.map(d => d.department) },
      yAxis: [
        { type: 'value', name: 'ml', position: 'left' },
        { type: 'value', name: '%', position: 'right', max: 100 },
      ],
      series: [
        { name: '供血量', type: 'bar', data: stats.byDepartment.map(d => d.issued), itemStyle: { color: '#1890ff' } },
        { name: '满足率', type: 'line', yAxisIndex: 1, data: stats.byDepartment.map(d => d.satisfactionRate), itemStyle: { color: '#faad14' } },
      ],
    };
  };

  const getComponentChart = () => {
    if (!stats) return {};
    return {
      tooltip: { trigger: 'item' },
      legend: { bottom: 0 },
      series: [
        {
          type: 'pie',
          radius: ['40%', '70%'],
          label: { formatter: '{b}: {c}ml' },
          data: stats.byComponentType.map(d => ({ name: d.componentType, value: d.collected })),
        },
      ],
    };
  };

  const bloodTypeColumns = [
    { title: '血型', dataIndex: 'bloodType', key: 'bloodType', render: (bt) => <Tag color="blue">{bt}型</Tag> },
    { title: '采集量(ml)', dataIndex: 'collected', key: 'collected' },
    { title: '供血量(ml)', dataIndex: 'issued', key: 'issued' },
    { title: '报废量(ml)', dataIndex: 'discarded', key: 'discarded' },
  ];

  const departmentColumns = [
    { title: '科室', dataIndex: 'department', key: 'department' },
    { title: '供血量(ml)', dataIndex: 'issued', key: 'issued' },
    { title: '临床满足率(%)', dataIndex: 'satisfactionRate', key: 'rate', render: (r) => `${r}%` },
  ];

  return (
    <div>
      <Card>
        <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <Space>
            <span>统计时间：</span>
            <RangePicker
              value={[dayjs(dateRange[0]), dayjs(dateRange[1])]}
              onChange={(dates) => {
                if (dates && dates[0] && dates[1]) {
                  setDateRange([dates[0].format('YYYY-MM-DD'), dates[1].format('YYYY-MM-DD')]);
                }
              }}
            />
            <Button type="primary" icon={<BarChartOutlined />} onClick={loadStatistics}>
              查询
            </Button>
          </Space>
          <Space>
            <Select
              style={{ width: 150 }}
              value={selectedMonth}
              onChange={setSelectedMonth}
              placeholder="选择月份"
            >
              {[0, 1, 2, 3, 4, 5].map(i => {
                const month = dayjs().subtract(i, 'month').format('YYYY-MM');
                return <Select.Option key={month} value={month}>{month}</Select.Option>;
              })}
            </Select>
            <Button icon={<DownloadOutlined />} onClick={handleExportPDF}>
              导出月度PDF报告
            </Button>
          </Space>
        </div>

        {stats && (
          <>
            <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
              <Col xs={24} sm={12} lg={6}>
                <div className="monitor-card">
                  <div className="label">总采集量</div>
                  <div className="value">{stats.summary.totalCollected.toLocaleString()} ml</div>
                </div>
              </Col>
              <Col xs={24} sm={12} lg={6}>
                <div className="monitor-card" style={{ background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)' }}>
                  <div className="label">总供血量</div>
                  <div className="value">{stats.summary.totalIssued.toLocaleString()} ml</div>
                </div>
              </Col>
              <Col xs={24} sm={12} lg={6}>
                <div className="monitor-card" style={{ background: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)' }}>
                  <div className="label">报废率</div>
                  <div className="value">{stats.summary.discardRate}%</div>
                </div>
              </Col>
              <Col xs={24} sm={12} lg={6}>
                <div className="monitor-card" style={{ background: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)' }}>
                  <div className="label">临床满足率</div>
                  <div className="value">{stats.summary.satisfactionRate}%</div>
                </div>
              </Col>
            </Row>

            <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
              <Col xs={24} lg={14}>
                <Card title="按血型统计">
                  <ReactECharts option={getBloodTypeChart()} style={{ height: 350 }} />
                </Card>
              </Col>
              <Col xs={24} lg={10}>
                <Card title="成分分布">
                  <ReactECharts option={getComponentChart()} style={{ height: 350 }} />
                </Card>
              </Col>
            </Row>

            <Card title="按科室统计" style={{ marginBottom: 16 }}>
              <ReactECharts option={getDepartmentChart()} style={{ height: 350 }} />
            </Card>

            <Row gutter={[16, 16]}>
              <Col xs={24} lg={12}>
                <Card title="血型统计表">
                  <Table
                    columns={bloodTypeColumns}
                    dataSource={stats.byBloodType}
                    rowKey="bloodType"
                    pagination={false}
                    size="small"
                  />
                </Card>
              </Col>
              <Col xs={24} lg={12}>
                <Card title="科室供血统计表">
                  <Table
                    columns={departmentColumns}
                    dataSource={stats.byDepartment}
                    rowKey="department"
                    pagination={false}
                    size="small"
                  />
                </Card>
              </Col>
            </Row>
          </>
        )}
      </Card>
    </div>
  );
};

export default StatisticsReport;
