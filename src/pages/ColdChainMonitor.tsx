import React, { useState, useEffect } from 'react';
import {
  Table,
  Card,
  Tag,
  Button,
  Space,
  Modal,
  message,
  Row,
  Col,
  Statistic,
  Alert,
  List,
  Badge,
  Descriptions,
} from 'antd';
import {
  CarOutlined,
  WarningOutlined,
  EyeOutlined,
  EnvironmentOutlined,
  CheckCircleOutlined,
  BellOutlined,
} from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import type { ColdChainVehicle } from '../types';
import { coldChainSimulator, VehicleData } from '../services/coldChainSimulator';
import dayjs from 'dayjs';

const ColdChainMonitor: React.FC = () => {
  const [vehicles, setVehicles] = useState<VehicleData[]>([]);
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleData | null>(null);
  const [detailVisible, setDetailVisible] = useState(false);
  const [alertsVisible, setAlertsVisible] = useState(false);

  useEffect(() => {
    const unsubscribe = coldChainSimulator.subscribe((data) => {
      setVehicles(data);
      
      data.forEach(vehicle => {
        const unhandledAlerts = vehicle.temperatureAlerts.filter(a => !a.handled);
        if (unhandledAlerts.length > 0) {
          const latestAlert = unhandledAlerts[unhandledAlerts.length - 1];
          if (dayjs(latestAlert.time).isAfter(dayjs().subtract(5, 'second'))) {
            message.warning(`${vehicle.plateNumber}: ${latestAlert.message}`);
          }
        }
      });
    });

    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (selectedVehicle) {
      const updated = vehicles.find(v => v.id === selectedVehicle.id);
      if (updated) {
        setSelectedVehicle(updated);
      }
    }
  }, [vehicles]);

  const getTemperatureColor = (temp: number, thresholds: { min: number; max: number }) => {
    if (temp < thresholds.min || temp > thresholds.max) return 'danger';
    if (temp < thresholds.min + 0.5 || temp > thresholds.max - 0.5) return 'warning';
    return 'normal';
  };

  const handleViewDetail = (vehicle: VehicleData) => {
    setSelectedVehicle(vehicle);
    setDetailVisible(true);
  };

  const handleViewAlerts = (vehicle: VehicleData) => {
    setSelectedVehicle(vehicle);
    setAlertsVisible(true);
  };

  const handleAlert = (alertId: string) => {
    if (selectedVehicle) {
      coldChainSimulator.handleAlert(selectedVehicle.id, alertId);
      message.success('预警已处理');
    }
  };

  const getTemperatureChart = () => {
    if (!selectedVehicle || selectedVehicle.temperatureLogs.length === 0) return null;
    
    const data = selectedVehicle.temperatureLogs.slice(-60);
    const minTemp = Math.min(...data.map(d => d.temperature)) - 2;
    const maxTemp = Math.max(...data.map(d => d.temperature)) + 2;
    
    return {
      tooltip: {
        trigger: 'axis',
        formatter: (params: any) => {
          const param = params[0];
          return `${param.name}<br/>温度: ${param.value}°C`;
        },
      },
      grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
      xAxis: {
        type: 'category',
        data: data.map(d => dayjs(d.time).format('HH:mm:ss')),
        axisLabel: { rotate: 45, fontSize: 10 },
      },
      yAxis: {
        type: 'value',
        name: '温度(°C)',
        min: minTemp,
        max: maxTemp,
      },
      series: [
        {
          name: '温度',
          type: 'line',
          smooth: true,
          data: data.map(d => d.temperature),
          markLine: {
            silent: true,
            lineStyle: { color: '#faad14', type: 'dashed' },
            data: [
              { 
                yAxis: selectedVehicle.temperatureThreshold.min, 
                name: '下限',
                label: { formatter: '下限 {c}°C', position: 'insideEndTop' },
              },
              { 
                yAxis: selectedVehicle.temperatureThreshold.max, 
                name: '上限',
                label: { formatter: '上限 {c}°C', position: 'insideEndBottom' },
              },
            ],
          },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0, y: 0, x2: 0, y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(24, 144, 255, 0.5)' },
                { offset: 1, color: 'rgba(24, 144, 255, 0.05)' },
              ],
            },
          },
          itemStyle: {
            color: (params: any) => {
              const temp = params.value;
              if (temp < selectedVehicle.temperatureThreshold.min || temp > selectedVehicle.temperatureThreshold.max) {
                return '#ff4d4f';
              }
              if (temp < selectedVehicle.temperatureThreshold.min + 0.5 || temp > selectedVehicle.temperatureThreshold.max - 0.5) {
                return '#faad14';
              }
              return '#1890ff';
            },
          },
        },
      ],
    };
  };

  const statusColor = (status: string) => {
    const colors: Record<string, string> = {
      '空闲': 'success',
      '运输中': 'processing',
      '维护中': 'warning',
    };
    return colors[status] || 'default';
  };

  const totalAlertCount = vehicles.reduce((sum, v) => 
    sum + v.temperatureAlerts.filter(a => !a.handled).length, 0
  );

  const alertCount = vehicles.filter(v => {
    const color = getTemperatureColor(v.currentTemperature, v.temperatureThreshold);
    return color === 'danger' || color === 'warning';
  }).length;

  const columns = [
    { title: '车牌号', dataIndex: 'plateNumber', key: 'plateNumber', width: 120, render: (p) => <strong>{p}</strong> },
    { title: '司机', dataIndex: 'driver', key: 'driver', width: 100 },
    { title: '联系电话', dataIndex: 'phone', key: 'phone', width: 130 },
    {
      title: '当前温度',
      key: 'temp',
      width: 180,
      render: (_: any, record: VehicleData) => {
        const colorClass = getTemperatureColor(record.currentTemperature, record.temperatureThreshold);
        const unhandledCount = record.temperatureAlerts.filter(a => !a.handled).length;
        return (
          <Space>
            <span className={`temperature-${colorClass}`} style={{ fontSize: 20, fontWeight: 'bold' }}>
              {record.currentTemperature.toFixed(1)}°C
            </span>
            {colorClass !== 'normal' && (
              <Badge count={unhandledCount} size="small" offset={[0, -5]}>
                <WarningOutlined style={{ color: colorClass === 'danger' ? '#ff4d4f' : '#faad14', fontSize: 18 }} />
              </Badge>
            )}
          </Space>
        );
      },
    },
    { title: '目标温度', key: 'target', width: 100, render: (_, r) => `${r.targetTemperature}°C` },
    { title: '阈值范围', key: 'range', width: 130, render: (_, r) => <Tag color="blue">{r.temperatureThreshold.min}~{r.temperatureThreshold.max}°C</Tag> },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (s) => <Tag color={statusColor(s)}>{s}</Tag>,
    },
    {
      title: '当前位置',
      key: 'location',
      width: 180,
      render: (_, r) => r.currentLocation ? (
        <Space>
          <EnvironmentOutlined style={{ color: '#1890ff' }} />
          <span style={{ fontSize: 12 }}>
            {r.currentLocation.lat.toFixed(4)}, {r.currentLocation.lng.toFixed(4)}
          </span>
        </Space>
      ) : '-',
    },
    {
      title: '操作',
      key: 'action',
      width: 200,
      render: (_: any, record: VehicleData) => (
        <Space size="small">
          <Button size="small" icon={<EyeOutlined />} onClick={() => handleViewDetail(record)}>
            温度详情
          </Button>
          {record.temperatureAlerts.filter(a => !a.handled).length > 0 && (
            <Button size="small" type="primary" danger icon={<BellOutlined />} onClick={() => handleViewAlerts(record)}>
              预警({record.temperatureAlerts.filter(a => !a.handled).length})
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={6}>
          <Card>
            <Statistic title="车辆总数" value={vehicles.length} prefix={<CarOutlined />} />
          </Card>
        </Col>
        <Col xs={24} sm={6}>
          <Card>
            <Statistic title="运输中" value={vehicles.filter(v => v.status === '运输中').length} valueStyle={{ color: '#1890ff' }} />
          </Card>
        </Col>
        <Col xs={24} sm={6}>
          <Card>
            <Statistic title="空闲车辆" value={vehicles.filter(v => v.status === '空闲').length} valueStyle={{ color: '#52c41a' }} />
          </Card>
        </Col>
        <Col xs={24} sm={6}>
          <Card>
            <Statistic 
              title="未处理预警" 
              value={totalAlertCount} 
              valueStyle={{ color: totalAlertCount > 0 ? '#ff4d4f' : '#52c41a' }} 
              prefix={<WarningOutlined />} 
            />
          </Card>
        </Col>
      </Row>

      {alertCount > 0 && (
        <Alert
          message={`有 ${alertCount} 辆车温度异常，${totalAlertCount} 条预警未处理`}
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          action={
            <Button size="small" type="primary" ghost onClick={() => setAlertsVisible(true)}>
              查看全部预警
            </Button>
          }
        />
      )}

      <Card 
        title="冷链车辆实时监控"
        extra={
          <Space>
            <Tag color="green">数据来源：冷链模拟器服务</Tag>
            <span style={{ color: '#999', fontSize: 12 }}>每3秒自动刷新</span>
          </Space>
        }
      >
        <Table
          columns={columns}
          dataSource={vehicles}
          rowKey="id"
          pagination={false}
        />
      </Card>

      <Modal
        title="温度监控详情"
        open={detailVisible}
        onCancel={() => setDetailVisible(false)}
        onOk={() => setDetailVisible(false)}
        width={1000}
        footer={[
          <Button key="close" onClick={() => setDetailVisible(false)}>关闭</Button>,
          selectedVehicle && selectedVehicle.temperatureAlerts.filter(a => !a.handled).length > 0 && (
            <Button key="alerts" type="primary" onClick={() => { setDetailVisible(false); handleViewAlerts(selectedVehicle); }}>
              处理预警 ({selectedVehicle.temperatureAlerts.filter(a => !a.handled).length})
            </Button>
          ),
        ]}
      >
        {selectedVehicle && (
          <div>
            <Descriptions bordered size="small" column={4} style={{ marginBottom: 16 }}>
              <Descriptions.Item label="车牌号">{selectedVehicle.plateNumber}</Descriptions.Item>
              <Descriptions.Item label="司机">{selectedVehicle.driver}</Descriptions.Item>
              <Descriptions.Item label="联系电话">{selectedVehicle.phone}</Descriptions.Item>
              <Descriptions.Item label="状态">
                <Tag color={statusColor(selectedVehicle.status)}>{selectedVehicle.status}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="当前温度" span={2}>
                <span className={`temperature-${getTemperatureColor(selectedVehicle.currentTemperature, selectedVehicle.temperatureThreshold)}`} 
                      style={{ fontSize: 24, fontWeight: 'bold' }}>
                  {selectedVehicle.currentTemperature.toFixed(1)}°C
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="目标温度">{selectedVehicle.targetTemperature}°C</Descriptions.Item>
              <Descriptions.Item label="阈值范围">{selectedVehicle.temperatureThreshold.min}~{selectedVehicle.temperatureThreshold.max}°C</Descriptions.Item>
            </Descriptions>

            <Card title="近60条温度记录趋势" size="small">
              <div style={{ height: 350 }}>
                <ReactECharts option={getTemperatureChart() || {}} style={{ height: '100%' }} />
              </div>
            </Card>
          </div>
        )}
      </Modal>

      <Modal
        title="温度预警处理"
        open={alertsVisible}
        onCancel={() => setAlertsVisible(false)}
        onOk={() => setAlertsVisible(false)}
        width={800}
        footer={null}
      >
        {selectedVehicle && (
          <div>
            <div style={{ marginBottom: 16 }}>
              <Space>
                <CarOutlined style={{ fontSize: 20, color: '#1890ff' }} />
                <strong style={{ fontSize: 16 }}>{selectedVehicle.plateNumber}</strong>
                <Tag color={statusColor(selectedVehicle.status)}>{selectedVehicle.status}</Tag>
              </Space>
            </div>

            <List
              dataSource={[...selectedVehicle.temperatureAlerts].reverse()}
              locale={{ emptyText: '暂无预警记录' }}
              renderItem={(alert) => (
                <List.Item
                  style={{
                    background: alert.handled ? '#f5f5f5' : '#fff2f0',
                    padding: '12px 16px',
                    marginBottom: 8,
                    borderRadius: 8,
                    border: alert.handled ? '1px solid #d9d9d9' : '1px solid #ffccc7',
                  }}
                  actions={[
                    !alert.handled && (
                      <Button
                        key="handle"
                        type="primary"
                        size="small"
                        icon={<CheckCircleOutlined />}
                        onClick={() => handleAlert(alert.id)}
                      >
                        标记已处理
                      </Button>
                    ),
                  ]}
                >
                  <List.Item.Meta
                    avatar={
                      alert.handled 
                        ? <CheckCircleOutlined style={{ fontSize: 24, color: '#52c41a' }} />
                        : <WarningOutlined style={{ fontSize: 24, color: '#ff4d4f' }} />
                    }
                    title={
                      <Space>
                        <span style={{ fontWeight: alert.handled ? 'normal' : 'bold' }}>{alert.message}</span>
                        {alert.handled && <Tag color="success">已处理</Tag>}
                        {!alert.handled && <Tag color="error">待处理</Tag>}
                      </Space>
                    }
                    description={
                      <Space split="|">
                        <span>发生时间：{alert.time}</span>
                        <span>当前温度：{alert.temperature}°C</span>
                      </Space>
                    }
                  />
                </List.Item>
              )}
            />
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ColdChainMonitor;
