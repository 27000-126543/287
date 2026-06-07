import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Space,
  message,
  Tag,
  Card,
  Steps,
  Modal,
  Select,
  Timeline,
  Badge,
} from 'antd';
import {
  PlayCircleOutlined,
  PauseCircleOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  UserOutlined,
} from '@ant-design/icons';
import type { DonationRecord, Donor } from '../types';
import { dbService } from '../services/database';
import dayjs from 'dayjs';

const { Step } = Steps;

const DonationProcess: React.FC = () => {
  const [records, setRecords] = useState<DonationRecord[]>([]);
  const [donors, setDonors] = useState<Donor[]>([]);
  const [timelineVisible, setTimelineVisible] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<DonationRecord | null>(null);
  const [startDonationVisible, setStartDonationVisible] = useState(false);
  const [selectedDonorId, setSelectedDonorId] = useState<string>('');
  const [selectedPoint, setSelectedPoint] = useState<string>('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = () => {
    setRecords(dbService.getDonationRecords().sort((a, b) => dayjs(b.createTime).valueOf() - dayjs(a.createTime).valueOf()));
    setDonors(dbService.getDonors().filter(d => d.healthStatus === '合格' && d.bloodType));
  };

  const statusColor = (status: string) => {
    const colors: Record<string, string> = {
      '待初筛': 'default',
      '初筛中': 'processing',
      '采血中': 'processing',
      '留样': 'warning',
      '待检测': 'warning',
      '检测合格': 'success',
      '检测不合格': 'error',
      '已报废': 'error',
    };
    return colors[status] || 'default';
  };

  const getStatusStep = (status: string) => {
    const steps = ['待初筛', '初筛中', '采血中', '留样', '待检测', '检测合格'];
    return steps.indexOf(status);
  };

  const handleStartDonation = () => {
    setStartDonationVisible(true);
  };

  const confirmStartDonation = () => {
    if (!selectedDonorId || !selectedPoint) {
      message.warning('请选择献血者和采血点');
      return;
    }
    const donor = donors.find(d => d.id === selectedDonorId);
    const point = dbService.getDonationPoints().find(p => p.id === selectedPoint);
    if (!donor || !point) return;

    dbService.addDonationRecord({
      donorId: selectedDonorId,
      donationType: '全血',
      donationAmount: 400,
      donationPointId: selectedPoint,
      donationPointName: point.name,
      planId: null,
      status: '采血中',
      chairId: null,
      operatorId: dbService.getStaff().find(s => s.role === '护士')?.id || '',
      operatorName: dbService.getStaff().find(s => s.role === '护士')?.name || '',
      startTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      endTime: null,
      sampleId: null,
    });

    message.success('采血开始');
    setStartDonationVisible(false);
    setSelectedDonorId('');
    setSelectedPoint('');
    loadData();
  };

  const handleUpdateStatus = (record: DonationRecord, nextStatus: string) => {
    const updates: Partial<DonationRecord> = { status: nextStatus as any };
    if (nextStatus === '留样') {
      updates.endTime = dayjs().format('YYYY-MM-DD HH:mm:ss');
      updates.sampleId = 'SAMPLE' + Date.now().toString().slice(-6);
    }
    dbService.updateDonationRecord(record.id, updates);
    message.success(`状态已更新为：${nextStatus}`);
    loadData();
  };

  const showTimeline = (record: DonationRecord) => {
    setSelectedRecord(record);
    setTimelineVisible(true);
  };

  const columns = [
    {
      title: '献血者',
      key: 'donor',
      render: (_: any, record: DonationRecord) => {
        const donor = donors.find(d => d.id === record.donorId);
        return (
          <Space>
            <UserOutlined />
            <span>{donor?.name || '未知'}</span>
            {donor?.bloodType && <Tag color="blue">{donor.bloodType}型</Tag>}
          </Space>
        );
      },
    },
    { title: '采血类型', dataIndex: 'donationType', key: 'donationType', width: 100 },
    { title: '采血量', dataIndex: 'donationAmount', key: 'amount', width: 100, render: (v) => `${v}ml` },
    { title: '采血点', dataIndex: 'donationPointName', key: 'point', ellipsis: true },
    { title: '操作员', dataIndex: 'operatorName', key: 'operator', width: 100 },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (s) => <Tag color={statusColor(s)}>{s}</Tag>,
    },
    { title: '开始时间', dataIndex: 'startTime', key: 'startTime', width: 160 },
    {
      title: '进度',
      key: 'progress',
      width: 200,
      render: (_: any, record: DonationRecord) => (
        <Steps size="small" current={getStatusStep(record.status)} direction="horizontal">
          <Step />
          <Step />
          <Step />
          <Step />
          <Step />
        </Steps>
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 280,
      render: (_: any, record: DonationRecord) => (
        <Space size="small">
          <Button size="small" onClick={() => showTimeline(record)}>流程追溯</Button>
          {record.status === '采血中' && (
            <Button size="small" type="primary" onClick={() => handleUpdateStatus(record, '留样')}>
              完成采血，留样
            </Button>
          )}
          {record.status === '留样' && (
            <Button size="small" type="primary" onClick={() => handleUpdateStatus(record, '待检测')}>
              送检
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Card
        title="采血过程管理"
        extra={
          <Button type="primary" icon={<PlayCircleOutlined />} onClick={handleStartDonation}>
            开始采血
          </Button>
        }
      >
        <Table
          columns={columns}
          dataSource={records}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          scroll={{ x: 1400 }}
        />
      </Card>

      <Modal
        title="开始采血"
        open={startDonationVisible}
        onOk={confirmStartDonation}
        onCancel={() => setStartDonationVisible(false)}
        width={500}
      >
        <div style={{ marginBottom: 16 }}>
          <label style={{ display: 'block', marginBottom: 8 }}>选择献血者：</label>
          <Select
            style={{ width: '100%' }}
            placeholder="请选择已通过健康筛查的献血者"
            value={selectedDonorId || undefined}
            onChange={setSelectedDonorId}
            showSearch
            optionFilterProp="children"
          >
            {donors.map(d => (
              <Select.Option key={d.id} value={d.id}>
                {d.name} - {d.idCard} - {d.bloodType}型
              </Select.Option>
            ))}
          </Select>
        </div>
        <div>
          <label style={{ display: 'block', marginBottom: 8 }}>选择采血点：</label>
          <Select
            style={{ width: '100%' }}
            placeholder="请选择采血点"
            value={selectedPoint || undefined}
            onChange={setSelectedPoint}
          >
            {dbService.getDonationPoints().filter(p => p.status === '启用').map(p => (
              <Select.Option key={p.id} value={p.id}>
                {p.name} ({p.type})
              </Select.Option>
            ))}
          </Select>
        </div>
      </Modal>

      <Modal
        title="采血流程追溯"
        open={timelineVisible}
        onCancel={() => setTimelineVisible(false)}
        onOk={() => setTimelineVisible(false)}
        width={600}
        footer={null}
      >
        {selectedRecord && (
          <Timeline
            items={[
              {
                color: 'green',
                children: (
                  <div>
                    <p style={{ margin: 0, fontWeight: 'bold' }}>登记完成</p>
                    <p style={{ margin: 0, color: '#666' }}>{selectedRecord.createTime}</p>
                    <p style={{ margin: 0 }}>献血者信息已录入系统</p>
                  </div>
                ),
              },
              {
                color: selectedRecord.status !== '待初筛' ? 'green' : 'blue',
                children: (
                  <div>
                    <p style={{ margin: 0, fontWeight: 'bold' }}>健康筛查</p>
                    <p style={{ margin: 0, color: '#666' }}>{selectedRecord.startTime}</p>
                    <p style={{ margin: 0 }}>体温、血压、血红蛋白检测合格</p>
                  </div>
                ),
              },
              {
                color: ['采血中', '留样', '待检测', '检测合格', '检测不合格'].includes(selectedRecord.status) ? 'green' : 'gray',
                children: (
                  <div>
                    <p style={{ margin: 0, fontWeight: 'bold' }}>采血中</p>
                    <p style={{ margin: 0, color: '#666' }}>{selectedRecord.startTime}</p>
                    <p style={{ margin: 0 }}>
                      {selectedRecord.donationType} {selectedRecord.donationAmount}ml
                      {selectedRecord.endTime && ` - 完成于 ${selectedRecord.endTime}`}
                    </p>
                  </div>
                ),
              },
              {
                color: ['留样', '待检测', '检测合格', '检测不合格'].includes(selectedRecord.status) ? 'green' : 'gray',
                children: (
                  <div>
                    <p style={{ margin: 0, fontWeight: 'bold' }}>留样</p>
                    {selectedRecord.sampleId ? (
                      <>
                        <p style={{ margin: 0, color: '#666' }}>样本编号: {selectedRecord.sampleId}</p>
                        <p style={{ margin: 0 }}>血液样本已采集，准备送检</p>
                      </>
                    ) : (
                      <p style={{ margin: 0, color: '#999' }}>等待留样</p>
                    )}
                  </div>
                ),
              },
              {
                color: ['待检测', '检测合格', '检测不合格'].includes(selectedRecord.status) ? 'green' : 'gray',
                children: (
                  <div>
                    <p style={{ margin: 0, fontWeight: 'bold' }}>实验室检测</p>
                    {selectedRecord.status === '待检测' ? (
                      <p style={{ margin: 0 }}>样本检测中...</p>
                    ) : selectedRecord.status === '检测合格' ? (
                      <p style={{ margin: 0, color: '#52c41a' }}>检测合格，血液成分制备中</p>
                    ) : selectedRecord.status === '检测不合格' ? (
                      <p style={{ margin: 0, color: '#ff4d4f' }}>检测不合格，已通知献血者</p>
                    ) : (
                      <p style={{ margin: 0, color: '#999' }}>等待送检</p>
                    )}
                  </div>
                ),
              },
            ]}
          />
        )}
      </Modal>
    </div>
  );
};

export default DonationProcess;
