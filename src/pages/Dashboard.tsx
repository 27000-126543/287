import React, { useEffect, useState } from 'react';
import { Row, Col, Card, Statistic, Table, Tag, List, Badge, Button, Space } from 'antd';
import {
  HeartOutlined,
  DatabaseOutlined,
  AlertOutlined,
  ArrowUpOutlined,
  ArrowDownOutlined,
  EyeOutlined,
} from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import { dbService } from '../services/database';
import dayjs from 'dayjs';
import { useNavigate } from 'react-router-dom';

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    todayCollected: 0,
    todayIssued: 0,
    totalInventory: 0,
    warningCount: 0,
  });
  const [recentDonations, setRecentDonations] = useState<any[]>([]);
  const [warnings, setWarnings] = useState<any[]>([]);
  const [bloodTypeData, setBloodTypeData] = useState<any>({});

  useEffect(() => {
    loadData();
  }, []);

  const loadData = () => {
    const donations = dbService.getDonationRecords();
    const issues = dbService.getBloodIssues();
    const inventories = dbService.getInventories().filter(i => i.status === '在库');
    const warnings = dbService.getInventoryWarnings();

    const today = dayjs().format('YYYY-MM-DD');
    const todayCollected = donations
      .filter(d => dayjs(d.createTime).format('YYYY-MM-DD') === today && d.status !== '检测不合格')
      .reduce((sum, d) => sum + d.donationAmount, 0);

    const todayIssued = issues
      .filter(i => dayjs(i.applyTime).format('YYYY-MM-DD') === today && i.status === '已发放')
      .reduce((sum, i) => sum + i.totalVolume, 0);

    const totalInventory = inventories.reduce((sum, i) => sum + i.volume, 0);

    setStats({
      todayCollected,
      todayIssued,
      totalInventory,
      warningCount: warnings.filter(w => w.status === '未处理').length,
    });

    const donorMap: Record<string, any> = {};
    dbService.getDonors().forEach(d => { donorMap[d.id] = d; });

    const recent = donations.slice(-8).reverse().map(d => ({
      ...d,
      donorName: donorMap[d.donorId]?.name || '未知',
      bloodType: donorMap[d.donorId]?.bloodType || '-',
    }));
    setRecentDonations(recent);
    setWarnings(warnings.filter(w => w.status === '未处理'));

    const bloodTypeStats: Record<string, number> = { A: 0, B: 0, AB: 0, O: 0 };
    for (const inv of inventories) {
      bloodTypeStats[inv.bloodType] = (bloodTypeStats[inv.bloodType] || 0) + inv.volume;
    }
    setBloodTypeData(bloodTypeStats);
  };

  const getTrendChart = () => {
    const days = [];
    const collected = [];
    const issued = [];
    
    for (let i = 6; i >= 0; i--) {
      const date = dayjs().subtract(i, 'day').format('MM-DD');
      days.push(date);
      const dayStr = dayjs().subtract(i, 'day').format('YYYY-MM-DD');
      
      const dayCollected = dbService.getDonationRecords()
        .filter(d => dayjs(d.createTime).format('YYYY-MM-DD') === dayStr && d.status !== '检测不合格')
        .reduce((sum, d) => sum + d.donationAmount, 0);
      const dayIssued = dbService.getBloodIssues()
        .filter(i => dayjs(i.applyTime).format('YYYY-MM-DD') === dayStr && i.status === '已发放')
        .reduce((sum, i) => sum + i.totalVolume, 0);
      
      collected.push(dayCollected);
      issued.push(dayIssued);
    }

    return {
      tooltip: { trigger: 'axis' },
      legend: { data: ['采集量', '供血量'] },
      xAxis: { type: 'category', data: days },
      yAxis: { type: 'value', name: 'ml' },
      series: [
        { name: '采集量', type: 'bar', data: collected, itemStyle: { color: '#1890ff' } },
        { name: '供血量', type: 'bar', data: issued, itemStyle: { color: '#52c41a' } },
      ],
    };
  };

  const getBloodTypePie = () => ({
    tooltip: { trigger: 'item' },
    legend: { orient: 'vertical', left: 'left' },
    series: [{
      type: 'pie',
      radius: ['40%', '70%'],
      avoidLabelOverlap: false,
      label: { show: true, formatter: '{b}: {c}ml ({d}%)' },
      data: [
        { value: bloodTypeData.A || 0, name: 'A型' },
        { value: bloodTypeData.B || 0, name: 'B型' },
        { value: bloodTypeData.AB || 0, name: 'AB型' },
        { value: bloodTypeData.O || 0, name: 'O型' },
      ],
      color: ['#1890ff', '#52c41a', '#faad14', '#ff4d4f'],
    }],
  });

  const statusColor = (status: string) => {
    const colors: Record<string, string> = {
      '待初筛': 'default',
      '初筛中': 'processing',
      '采血中': 'processing',
      '留样': 'processing',
      '待检测': 'warning',
      '检测合格': 'success',
      '检测不合格': 'error',
      '已报废': 'error',
    };
    return colors[status] || 'default';
  };

  return (
    <div>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card className="dashboard-stat-card">
            <Statistic
              title="今日采集量"
              value={stats.todayCollected}
              suffix="ml"
              valueStyle={{ color: '#1890ff' }}
              prefix={<HeartOutlined />}
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#52c41a' }}>
              <ArrowUpOutlined /> 较昨日 +12%
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="dashboard-stat-card">
            <Statistic
              title="今日供血量"
              value={stats.todayIssued}
              suffix="ml"
              valueStyle={{ color: '#52c41a' }}
              prefix={<DatabaseOutlined />}
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#faad14' }}>
              <ArrowDownOutlined /> 较昨日 -5%
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="dashboard-stat-card">
            <Statistic
              title="库存总量"
              value={stats.totalInventory}
              suffix="ml"
              valueStyle={{ color: '#722ed1' }}
              prefix={<DatabaseOutlined />}
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#1890ff' }}>
              安全库存水平良好
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card className="dashboard-stat-card" style={{ cursor: 'pointer' }} onClick={() => navigate('/inventory')}>
            <Statistic
              title="预警数量"
              value={stats.warningCount}
              valueStyle={{ color: '#ff4d4f' }}
              prefix={<AlertOutlined />}
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#ff4d4f' }}>
              需要及时处理
            </div>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={16}>
          <Card title="近7天采供血趋势" extra={<Button type="link" onClick={() => navigate('/statistics')}>查看详情</Button>}>
            <ReactECharts option={getTrendChart()} style={{ height: 320 }} />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="血型库存分布">
            <ReactECharts option={getBloodTypePie()} style={{ height: 320 }} />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={14}>
          <Card 
            title="最近采血记录" 
            extra={<Button type="link" onClick={() => navigate('/donation')}>查看全部</Button>}
          >
            <Table
              dataSource={recentDonations}
              rowKey="id"
              size="small"
              pagination={false}
              columns={[
                { title: '献血者', dataIndex: 'donorName', key: 'donorName' },
                { title: '血型', dataIndex: 'bloodType', key: 'bloodType', width: 60, render: (bt) => <Tag color="blue">{bt}</Tag> },
                { title: '类型', dataIndex: 'donationType', key: 'donationType', width: 100 },
                { title: '数量(ml)', dataIndex: 'donationAmount', key: 'donationAmount', width: 80 },
                { title: '状态', dataIndex: 'status', key: 'status', width: 100, render: (s) => <Tag className="status-tag" color={statusColor(s)}>{s}</Tag> },
                { title: '采血点', dataIndex: 'donationPointName', key: 'point', ellipsis: true },
              ]}
            />
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Card title="库存预警">
            <List
              dataSource={warnings}
              renderItem={(item) => (
                <List.Item
                  actions={[
                    <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => navigate('/inventory')}>
                      查看
                    </Button>
                  ]}
                >
                  <List.Item.Meta
                    avatar={<Badge status="error" />}
                    title={
                      <Space>
                        <Tag color="red">{item.bloodType}型</Tag>
                        <Tag color="orange">{item.componentType}</Tag>
                        {item.type === '低库存' ? '库存不足' : '近效期'}
                      </Space>
                    }
                    description={item.message}
                  />
                </List.Item>
              )}
            />
            {warnings.length === 0 && (
              <div style={{ textAlign: 'center', padding: '40px 0', color: '#999' }}>
                暂无预警信息
              </div>
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default Dashboard;
