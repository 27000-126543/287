import React, { useState, useEffect } from 'react';
import { Table, Button, Space, Modal, message, Tag, Card, Tabs, Descriptions, List } from 'antd';
import { CheckOutlined, CloseOutlined, EyeOutlined, FileTextOutlined } from '@ant-design/icons';
import type { CollectionPlan, AdjustmentRequest } from '../types';
import { dbService } from '../services/database';
import dayjs from 'dayjs';

const ApprovalCenter: React.FC = () => {
  const [plans, setPlans] = useState<CollectionPlan[]>([]);
  const [adjustments, setAdjustments] = useState<AdjustmentRequest[]>([]);
  const [detailVisible, setDetailVisible] = useState(false);
  const [selectedItem, setSelectedItem] = useState<any>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = () => {
    setPlans(dbService.getCollectionPlans().filter(p => p.status === '待审批' || p.status === '调整申请中'));
    setAdjustments([]);
  };

  const handleApprovePlan = (plan: CollectionPlan) => {
    Modal.confirm({
      title: '批准采血计划',
      content: `确定批准 ${dayjs(plan.planDate).format('YYYY年MM月DD日')} 的采血计划？批准后将推送至各采血组。`,
      onOk: () => {
        dbService.updateCollectionPlan(plan.id, {
          status: '已批准',
          approvalTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
          approvalBy: '王主任',
          approvalRemark: '同意执行，严格按照计划落实',
        });
        message.success('计划已批准，已推送至采血组终端');
        loadData();
      },
    });
  };

  const handleRejectPlan = (plan: CollectionPlan) => {
    Modal.confirm({
      title: '拒绝采血计划',
      content: '请输入拒绝原因：',
      onOk: () => {
        dbService.updateCollectionPlan(plan.id, {
          status: '已拒绝',
          approvalTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
          approvalBy: '王主任',
          approvalRemark: '计划需要调整优化',
        });
        message.success('计划已拒绝');
        loadData();
      },
    });
  };

  const planColumns = [
    { title: '计划日期', dataIndex: 'planDate', key: 'planDate', render: (d) => dayjs(d).format('YYYY-MM-DD') },
    { title: '目标采血量', dataIndex: 'targetAmount', key: 'targetAmount', render: (v) => `${v}ml` },
    { title: '创建人', dataIndex: 'createBy', key: 'createBy' },
    { title: '创建时间', dataIndex: 'createTime', key: 'createTime' },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (s: string) => <Tag color={s === '待审批' ? 'processing' : 'warning'}>{s}</Tag>,
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: CollectionPlan) => (
        <Space size="small">
          <Button size="small" icon={<EyeOutlined />} onClick={() => { setSelectedItem(record); setDetailVisible(true); }}>
            查看
          </Button>
          <Button size="small" type="primary" icon={<CheckOutlined />} onClick={() => handleApprovePlan(record)}>
            批准
          </Button>
          <Button size="small" danger icon={<CloseOutlined />} onClick={() => handleRejectPlan(record)}>
            拒绝
          </Button>
        </Space>
      ),
    },
  ];

  const adjustmentColumns = [
    { title: '申请日期', dataIndex: 'requestTime', key: 'requestTime' },
    { title: '申请人', dataIndex: 'requestBy', key: 'requestBy' },
    { title: '申请原因', dataIndex: 'reason', key: 'reason', ellipsis: true },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (s: string) => <Tag color="processing">{s}</Tag>,
    },
    {
      title: '操作',
      key: 'action',
      render: () => (
        <Space size="small">
          <Button size="small" type="primary" icon={<CheckOutlined />}>批准</Button>
          <Button size="small" danger icon={<CloseOutlined />}>拒绝</Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Card>
        <Tabs
          items={[
            {
              key: 'plans',
              label: `采血计划审批 (${plans.length})`,
              children: (
                <div>
                  <Table
                    columns={planColumns}
                    dataSource={plans}
                    rowKey="id"
                    pagination={{ pageSize: 10 }}
                  />
                  {plans.length === 0 && (
                    <div style={{ textAlign: 'center', padding: '60px 0', color: '#999' }}>
                      暂无待审批的采血计划
                    </div>
                  )}
                </div>
              ),
            },
            {
              key: 'adjustments',
              label: `调整申请审批 (${adjustments.length})`,
              children: (
                <div>
                  <Table
                    columns={adjustmentColumns}
                    dataSource={adjustments}
                    rowKey="id"
                    pagination={{ pageSize: 10 }}
                  />
                  {adjustments.length === 0 && (
                    <div style={{ textAlign: 'center', padding: '60px 0', color: '#999' }}>
                      暂无待审批的调整申请
                    </div>
                  )}
                </div>
              ),
            },
          ]}
        />
      </Card>

      <Modal
        title="计划详情"
        open={detailVisible}
        onCancel={() => setDetailVisible(false)}
        onOk={() => setDetailVisible(false)}
        width={800}
      >
        {selectedItem && (
          <div>
            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="计划日期">{dayjs(selectedItem.planDate).format('YYYY年MM月DD日')}</Descriptions.Item>
              <Descriptions.Item label="目标采血量">{selectedItem.targetAmount}ml</Descriptions.Item>
              <Descriptions.Item label="创建人">{selectedItem.createBy}</Descriptions.Item>
              <Descriptions.Item label="创建时间">{selectedItem.createTime}</Descriptions.Item>
              <Descriptions.Item label="状态" span={2}>
                <Tag color="processing">{selectedItem.status}</Tag>
              </Descriptions.Item>
            </Descriptions>
            <div style={{ marginTop: 16 }}>
              <h4>采血点安排：</h4>
              <List
                dataSource={dbService.getPlanItems().filter(i => i.planId === selectedItem.id)}
                renderItem={(item) => (
                  <List.Item>
                    <List.Item.Meta
                      avatar={<FileTextOutlined style={{ color: '#1890ff' }} />}
                      title={item.donationPointName}
                      description={`目标采血量: ${item.targetAmount}ml`}
                    />
                  </List.Item>
                )}
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ApprovalCenter;
