import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Space,
  Modal,
  message,
  Tag,
  Card,
  Row,
  Col,
  Statistic,
  Input,
  Select,
  Form,
  Alert,
} from 'antd';
import {
  SearchOutlined,
  WarningOutlined,
  EyeOutlined,
  DatabaseOutlined,
  FileTextOutlined,
} from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import type { Inventory, BloodType, BloodComponentType } from '../types';
import { dbService } from '../services/database';
import { StatisticsService } from '../services/statistics';
import dayjs from 'dayjs';

const InventoryManagement: React.FC = () => {
  const [inventories, setInventories] = useState<Inventory[]>([]);
  const [warnings, setWarnings] = useState<any[]>([]);
  const [searchText, setSearchText] = useState('');
  const [filterBloodType, setFilterBloodType] = useState<string>('');
  const [filterComponentType, setFilterComponentType] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [detailVisible, setDetailVisible] = useState(false);
  const [selectedItem, setSelectedItem] = useState<Inventory | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = () => {
    setInventories(dbService.getInventories().sort((a, b) => dayjs(a.expiryDate).valueOf() - dayjs(b.expiryDate).valueOf()));
    setWarnings(dbService.getInventoryWarnings().filter(w => w.status !== '已处理'));
  };

  const filteredInventories = inventories.filter(inv => {
    if (searchText && !inv.batchNumber.includes(searchText) && !inv.storageLocation.includes(searchText)) return false;
    if (filterBloodType && inv.bloodType !== filterBloodType) return false;
    if (filterComponentType && inv.componentType !== filterComponentType) return false;
    if (filterStatus && inv.status !== filterStatus) return false;
    return true;
  });

  const getExpiryColor = (expiryDate: string) => {
    const days = dayjs(expiryDate).diff(dayjs(), 'day');
    if (days <= 0) return 'error';
    if (days <= 7) return 'warning';
    return 'success';
  };

  const getExpiryText = (expiryDate: string) => {
    const days = dayjs(expiryDate).diff(dayjs(), 'day');
    if (days <= 0) return '已过期';
    if (days <= 7) return `${days}天后过期`;
    return `还有${days}天`;
  };

  const statusColor = (status: string) => {
    const colors: Record<string, string> = {
      '在库': 'success',
      '已出库': 'default',
      '已报废': 'error',
      '调拨中': 'processing',
    };
    return colors[status] || 'default';
  };

  const handleViewDetail = (item: Inventory) => {
    setSelectedItem(item);
    setDetailVisible(true);
  };

  const handleHandleWarning = (warning: any) => {
    Modal.confirm({
      title: '处理预警',
      content: `确定将预警标记为已处理吗？\n${warning.message}`,
      onOk: () => {
        const newWarnings = warnings.filter(w => w.id !== warning.id);
        localStorage.setItem('warnings', JSON.stringify(newWarnings));
        message.success('预警已处理');
        loadData();
      },
    });
  };

  const getStorageDistribution = () => {
    const data = StatisticsService.getInventoryHeatmapData();
    const xAxis = ['全血', '红细胞', '血浆', '血小板', '冷沉淀'];
    const yAxis = ['A型', 'B型', 'AB型', 'O型'];
    
    const heatmapData: any[] = [];
    const maxValue = Math.max(...data.flat().map(d => d.volume), 1);
    
    data.forEach((row, i) => {
      row.forEach((cell, j) => {
        heatmapData.push([j, i, cell.volume]);
      });
    });

    return {
      tooltip: {
        position: 'top',
        formatter: (params: any) => {
          const cell = data[params.data[1]][params.data[0]];
          return `${yAxis[params.data[1]]} ${xAxis[params.data[0]]}<br/>库存: ${cell.volume}ml<br/>近效期: ${cell.expiringSoon}ml`;
        },
      },
      grid: { height: '60%', top: '10%' },
      xAxis: { type: 'category', data: xAxis, splitArea: { show: true } },
      yAxis: { type: 'category', data: yAxis, splitArea: { show: true } },
      visualMap: {
        min: 0,
        max: maxValue,
        calculable: true,
        orient: 'horizontal',
        left: 'center',
        bottom: '5%',
        inRange: { color: ['#e0f3db', '#a8ddb5', '#43a2ca', '#0868ac'] },
      },
      series: [
        {
          type: 'heatmap',
          data: heatmapData,
          label: { show: true, formatter: (params: any) => params.data[2] + 'ml' },
          emphasis: { itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0, 0, 0, 0.5)' } },
        },
      ],
    };
  };

  const columns = [
    { title: '批次号', dataIndex: 'batchNumber', key: 'batchNumber', width: 140, render: (b) => <Tag color="blue">{b}</Tag> },
    { title: '成分类型', dataIndex: 'componentType', key: 'componentType', width: 100 },
    { title: '血型', dataIndex: 'bloodType', key: 'bloodType', width: 80, render: (bt) => <Tag>{bt}型</Tag> },
    { title: '数量(ml)', dataIndex: 'volume', key: 'volume', width: 100 },
    { title: '存储类型', dataIndex: 'storageType', key: 'storageType', width: 100, render: (t) => t === '冷藏' ? <Tag color="cyan">{t}</Tag> : <Tag color="purple">{t}</Tag> },
    { title: '储位', dataIndex: 'storageLocation', key: 'location', width: 120 },
    { title: '生产日期', dataIndex: 'productionDate', key: 'prodDate', width: 110 },
    {
      title: '有效期',
      key: 'expiry',
      width: 140,
      render: (_: any, record: Inventory) => (
        <Space>
          <span>{record.expiryDate}</span>
          <Tag color={getExpiryColor(record.expiryDate)}>{getExpiryText(record.expiryDate)}</Tag>
        </Space>
      ),
    },
    { title: '入库时间', dataIndex: 'inTime', key: 'inTime', width: 160 },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 80,
      render: (s) => <Tag color={statusColor(s)}>{s}</Tag>,
    },
    {
      title: '操作',
      key: 'action',
      width: 100,
      render: (_: any, record: Inventory) => (
        <Button size="small" icon={<EyeOutlined />} onClick={() => handleViewDetail(record)}>
          详情
        </Button>
      ),
    },
  ];

  const totalInStock = inventories.filter(i => i.status === '在库').reduce((sum, i) => sum + i.volume, 0);
  const expiringSoon = inventories.filter(i => i.status === '在库' && dayjs(i.expiryDate).diff(dayjs(), 'day') <= 7).length;

  return (
    <div>
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={6}>
          <Card>
            <Statistic title="库存总量(ml)" value={totalInStock} prefix={<DatabaseOutlined />} />
          </Card>
        </Col>
        <Col xs={24} sm={6}>
          <Card>
            <Statistic title="在库品种数" value={inventories.filter(i => i.status === '在库').length} />
          </Card>
        </Col>
        <Col xs={24} sm={6}>
          <Card>
            <Statistic title="近效期数量" value={expiringSoon} valueStyle={{ color: '#faad14' }} prefix={<WarningOutlined />} />
          </Card>
        </Col>
        <Col xs={24} sm={6}>
          <Card>
            <Statistic title="预警数量" value={warnings.length} valueStyle={{ color: '#ff4d4f' }} prefix={<WarningOutlined />} />
          </Card>
        </Col>
      </Row>

      {warnings.length > 0 && (
        <Card title="库存预警" style={{ marginBottom: 16 }}>
          {warnings.map(w => (
            <Alert
              key={w.id}
              message={w.message}
              type={w.type === '低库存' ? 'error' : 'warning'}
              showIcon
              action={
                <Button size="small" type="primary" ghost onClick={() => handleHandleWarning(w)}>
                  处理
                </Button>
              }
              style={{ marginBottom: 8 }}
            />
          ))}
        </Card>
      )}

      <Card title="库存热力图" style={{ marginBottom: 16 }}>
        <ReactECharts option={getStorageDistribution()} style={{ height: 400 }} />
      </Card>

      <Card title="库存明细">
        <div style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <Input
            placeholder="搜索批次号/储位"
            prefix={<SearchOutlined />}
            style={{ width: 200 }}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
          <Select
            placeholder="血型筛选"
            style={{ width: 120 }}
            allowClear
            value={filterBloodType || undefined}
            onChange={setFilterBloodType}
          >
            <Select.Option value="A">A型</Select.Option>
            <Select.Option value="B">B型</Select.Option>
            <Select.Option value="AB">AB型</Select.Option>
            <Select.Option value="O">O型</Select.Option>
          </Select>
          <Select
            placeholder="成分筛选"
            style={{ width: 120 }}
            allowClear
            value={filterComponentType || undefined}
            onChange={setFilterComponentType}
          >
            <Select.Option value="全血">全血</Select.Option>
            <Select.Option value="红细胞">红细胞</Select.Option>
            <Select.Option value="血浆">血浆</Select.Option>
            <Select.Option value="血小板">血小板</Select.Option>
            <Select.Option value="冷沉淀">冷沉淀</Select.Option>
          </Select>
          <Select
            placeholder="状态筛选"
            style={{ width: 120 }}
            allowClear
            value={filterStatus || undefined}
            onChange={setFilterStatus}
          >
            <Select.Option value="在库">在库</Select.Option>
            <Select.Option value="已出库">已出库</Select.Option>
            <Select.Option value="已报废">已报废</Select.Option>
          </Select>
        </div>

        <Table
          columns={columns}
          dataSource={filteredInventories}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          scroll={{ x: 1400 }}
        />
      </Card>

      <Modal
        title="库存详情"
        open={detailVisible}
        onCancel={() => setDetailVisible(false)}
        onOk={() => setDetailVisible(false)}
        width={600}
        footer={null}
      >
        {selectedItem && (
          <div>
            <Row gutter={16}>
              <Col span={12}>
                <p><strong>批次号：</strong>{selectedItem.batchNumber}</p>
                <p><strong>成分类型：</strong>{selectedItem.componentType}</p>
                <p><strong>血型：</strong>{selectedItem.bloodType}型Rh{selectedItem.rhFactor}</p>
                <p><strong>数量：</strong>{selectedItem.volume}ml</p>
                <p><strong>存储类型：</strong>{selectedItem.storageType}</p>
              </Col>
              <Col span={12}>
                <p><strong>储位：</strong>{selectedItem.storageLocation}</p>
                <p><strong>生产日期：</strong>{selectedItem.productionDate}</p>
                <p><strong>有效期：</strong>{selectedItem.expiryDate}</p>
                <p><strong>入库时间：</strong>{selectedItem.inTime}</p>
                <p><strong>状态：</strong>
                  <Tag color={statusColor(selectedItem.status)}>{selectedItem.status}</Tag>
                </p>
              </Col>
            </Row>
            {selectedItem.outTime && (
              <p><strong>出库时间：</strong>{selectedItem.outTime}</p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default InventoryManagement;
