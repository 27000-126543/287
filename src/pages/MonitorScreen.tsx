import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Statistic, Tag, List, Badge, Table } from 'antd';
import {
  HeartOutlined,
  DatabaseOutlined,
  AlertOutlined,
  UserOutlined,
  CheckCircleOutlined,
  FireOutlined,
  CarOutlined,
} from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import { dbService } from '../services/database';
import { StatisticsService } from '../services/statistics';
import dayjs from 'dayjs';

const MonitorScreen: React.FC = () => {
  const [currentTime, setCurrentTime] = useState(dayjs().format('YYYY年MM月DD日 HH:mm:ss'));
  const [stats, setStats] = useState<any>({});
  const [recentDonations, setRecentDonations] = useState<any[]>([]);
  const [recentIssues, setRecentIssues] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(dayjs().format('YYYY年MM月DD日 HH:mm:ss'));
    }, 1000);

    loadData();
    const dataTimer = setInterval(loadData, 10000);

    return () => {
      clearInterval(timer);
      clearInterval(dataTimer);
    };
  }, []);

  const loadData = () => {
    const donations = dbService.getDonationRecords();
    const issues = dbService.getBloodIssues();
    const inventories = dbService.getInventories().filter(i => i.status === '在库');
    const donors = dbService.getDonors();

    const today = dayjs().format('YYYY-MM-DD');
    const todayCollected = donations
      .filter(d => dayjs(d.createTime).format('YYYY-MM-DD') === today && d.status !== '检测不合格')
      .reduce((sum, d) => sum + d.donationAmount, 0);
    const todayIssued = issues
      .filter(i => dayjs(i.applyTime).format('YYYY-MM-DD') === today && i.status === '已发放')
      .reduce((sum, i) => sum + i.totalVolume, 0);

    const bloodTypeStats: Record<string, number> = { A: 0, B: 0, AB: 0, O: 0 };
    for (const inv of inventories) {
      bloodTypeStats[inv.bloodType] = (bloodTypeStats[inv.bloodType] || 0) + inv.volume;
    }

    const expiringSoon = inventories.filter(i => dayjs(i.expiryDate).diff(dayjs(), 'day') <= 7).length;

    setStats({
      todayCollected,
      todayIssued,
      totalInventory: inventories.reduce((sum, i) => sum + i.volume, 0),
      totalDonors: donors.length,
      todayDonationCount: donations.filter(d => dayjs(d.createTime).format('YYYY-MM-DD') === today).length,
      bloodTypeStats,
      expiringSoon,
      warningCount: dbService.getInventoryWarnings().filter(w => w.status === '未处理').length,
    });

    const donorMap: Record<string, any> = {};
    donors.forEach(d => { donorMap[d.id] = d; });

    setRecentDonations(
      donations.slice(-10).reverse().map(d => ({
        ...d,
        donorName: donorMap[d.donorId]?.name || '未知',
        bloodType: donorMap[d.donorId]?.bloodType || '-',
      }))
    );

    setRecentIssues(issues.slice(-8).reverse());
    setVehicles(dbService.getColdChainVehicles());
  };

  const getRealtimeTrend = () => {
    const hours = [];
    const collected = [];
    const issued = [];
    
    for (let i = 23; i >= 0; i--) {
      const hour = dayjs().subtract(i, 'hour').format('HH:00');
      hours.push(hour);
      
      const hourStart = dayjs().subtract(i, 'hour').startOf('hour');
      const hourEnd = dayjs().subtract(i, 'hour').endOf('hour');
      
      const hourCollected = dbService.getDonationRecords()
        .filter(d => {
          const t = dayjs(d.createTime);
          return t.isAfter(hourStart) && t.isBefore(hourEnd) && d.status !== '检测不合格';
        })
        .reduce((sum, d) => sum + d.donationAmount, 0);
      
      const hourIssued = dbService.getBloodIssues()
        .filter(i => {
          const t = dayjs(i.applyTime);
          return t.isAfter(hourStart) && t.isBefore(hourEnd) && i.status === '已发放';
        })
        .reduce((sum, i) => sum + i.totalVolume, 0);
      
      collected.push(hourCollected);
      issued.push(hourIssued);
    }

    return {
      tooltip: { trigger: 'axis' },
      legend: { data: ['采集量', '供血量'], textStyle: { color: '#fff' } },
      xAxis: {
        type: 'category',
        data: hours,
        axisLine: { lineStyle: { color: '#666' } },
        axisLabel: { color: '#aaa' },
      },
      yAxis: {
        type: 'value',
        name: 'ml',
        axisLine: { lineStyle: { color: '#666' } },
        axisLabel: { color: '#aaa' },
        splitLine: { lineStyle: { color: '#333' } },
      },
      series: [
        { name: '采集量', type: 'line', smooth: true, data: collected, itemStyle: { color: '#1890ff' }, areaStyle: {} },
        { name: '供血量', type: 'line', smooth: true, data: issued, itemStyle: { color: '#52c41a' }, areaStyle: {} },
      ],
    };
  };

  const getBloodTypeGauge = () => {
    const data = StatisticsService.getInventoryHeatmapData();
    const xAxis = ['全血', '红细胞', '血浆', '血小板', '冷沉淀'];
    const yAxis = ['A型', 'B型', 'AB型', 'O型'];
    
    const heatmapData: any[] = [];
    data.forEach((row, i) => {
      row.forEach((cell, j) => {
        heatmapData.push([j, i, cell.volume]);
      });
    });

    return {
      tooltip: {
        formatter: (params: any) => {
          const cell = data[params.data[1]][params.data[0]];
          return `${yAxis[params.data[1]]} ${xAxis[params.data[0]]}<br/>库存: ${cell.volume}ml`;
        },
      },
      grid: { height: '70%', top: '10%' },
      xAxis: { type: 'category', data: xAxis, axisLabel: { color: '#aaa' } },
      yAxis: { type: 'category', data: yAxis, axisLabel: { color: '#aaa' } },
      visualMap: {
        min: 0,
        max: 5000,
        calculable: true,
        orient: 'horizontal',
        left: 'center',
        bottom: '0%',
        inRange: { color: ['#e0f3db', '#43a2ca', '#0868ac'] },
        textStyle: { color: '#aaa' },
      },
      series: [{
        type: 'heatmap',
        data: heatmapData,
        label: { show: true, color: '#fff', formatter: (params: any) => params.data[2] },
      }],
    };
  };

  const statusColor = (status: string) => {
    const colors: Record<string, string> = {
      '采血中': 'processing',
      '待检测': 'warning',
      '检测合格': 'success',
      '检测不合格': 'error',
      '已发放': 'success',
      '已配血': 'processing',
    };
    return colors[status] || 'default';
  };

  return (
    <div style={{ background: '#001529', minHeight: '100%', margin: -24, padding: 24 }}>
      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <h1 style={{ color: '#fff', fontSize: 32, margin: 0, fontWeight: 'bold' }}>
          血站采供血实时监控大屏
        </h1>
        <p style={{ color: '#1890ff', fontSize: 18, margin: '8px 0 0 0' }}>{currentTime}</p>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} lg={6}>
          <Card style={{ background: '#002140', border: 'none' }}>
            <Statistic
              title={<span style={{ color: '#aaa' }}>今日采集量</span>}
              value={stats.todayCollected || 0}
              suffix="ml"
              prefix={<HeartOutlined />}
              valueStyle={{ color: '#1890ff', fontSize: 28 }}
            />
          </Card>
        </Col>
        <Col xs={12} lg={6}>
          <Card style={{ background: '#002140', border: 'none' }}>
            <Statistic
              title={<span style={{ color: '#aaa' }}>今日供血量</span>}
              value={stats.todayIssued || 0}
              suffix="ml"
              prefix={<DatabaseOutlined />}
              valueStyle={{ color: '#52c41a', fontSize: 28 }}
            />
          </Card>
        </Col>
        <Col xs={12} lg={6}>
          <Card style={{ background: '#002140', border: 'none' }}>
            <Statistic
              title={<span style={{ color: '#aaa' }}>库存总量</span>}
              value={stats.totalInventory || 0}
              suffix="ml"
              prefix={<DatabaseOutlined />}
              valueStyle={{ color: '#722ed1', fontSize: 28 }}
            />
          </Card>
        </Col>
        <Col xs={12} lg={6}>
          <Card style={{ background: '#002140', border: 'none' }}>
            <Statistic
              title={<span style={{ color: '#aaa' }}>献血总人数</span>}
              value={stats.totalDonors || 0}
              prefix={<UserOutlined />}
              valueStyle={{ color: '#faad14', fontSize: 28 }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} lg={14}>
          <Card title={<span style={{ color: '#fff' }}>24小时采供血趋势</span>} style={{ background: '#002140', border: 'none' }}>
            <ReactECharts option={getRealtimeTrend()} style={{ height: 280 }} />
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Card title={<span style={{ color: '#fff' }}>库存热力图</span>} style={{ background: '#002140', border: 'none' }}>
            <ReactECharts option={getBloodTypeGauge()} style={{ height: 280 }} />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={8}>
          <Card title={<span style={{ color: '#fff' }}>最近采血</span>} style={{ background: '#002140', border: 'none' }}>
            <List
              dataSource={recentDonations}
              renderItem={(item) => (
                <List.Item style={{ borderBottom: '1px solid #333' }}>
                  <List.Item.Meta
                    avatar={<Badge status={statusColor(item.status) === 'success' ? 'success' : 'processing'} />}
                    title={<span style={{ color: '#fff' }}>{item.donorName} - {item.bloodType}型</span>}
                    description={
                      <span style={{ color: '#888' }}>
                        {item.donationAmount}ml · {item.donationPointName}
                      </span>
                    }
                  />
                  <Tag color={statusColor(item.status)}>{item.status}</Tag>
                </List.Item>
              )}
            />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title={<span style={{ color: '#fff' }}>最近发血</span>} style={{ background: '#002140', border: 'none' }}>
            <List
              dataSource={recentIssues}
              renderItem={(item) => (
                <List.Item style={{ borderBottom: '1px solid #333' }}>
                  <List.Item.Meta
                    avatar={<CheckCircleOutlined style={{ color: '#52c41a', fontSize: 20 }} />}
                    title={<span style={{ color: '#fff' }}>{item.department} - {item.recipientName}</span>}
                    description={
                      <span style={{ color: '#888' }}>
                        {item.recipientBloodType}型 · {item.totalVolume}ml
                      </span>
                    }
                  />
                  <Tag color={statusColor(item.status)}>{item.status}</Tag>
                </List.Item>
              )}
            />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title={<span style={{ color: '#fff' }}>冷链车辆监控</span>} style={{ background: '#002140', border: 'none' }}>
            <List
              dataSource={vehicles}
              renderItem={(item) => (
                <List.Item style={{ borderBottom: '1px solid #333' }}>
                  <List.Item.Meta
                    avatar={<CarOutlined style={{ color: '#1890ff', fontSize: 20 }} />}
                    title={<span style={{ color: '#fff' }}>{item.plateNumber}</span>}
                    description={
                      <span style={{ color: '#888' }}>
                        {item.driver} · {item.status}
                      </span>
                    }
                  />
                  <span style={{ 
                    color: item.currentTemperature > 6 || item.currentTemperature < 2 ? '#ff4d4f' : '#52c41a',
                    fontWeight: 'bold'
                  }}>
                    {item.currentTemperature.toFixed(1)}°C
                  </span>
                </List.Item>
              )}
            />
          </Card>
        </Col>
      </Row>

      <div style={{ marginTop: 16, textAlign: 'center', color: '#666' }}>
        <p>血站采供血智能调度与质量追溯系统 © 2024</p>
      </div>
    </div>
  );
};

export default MonitorScreen;
