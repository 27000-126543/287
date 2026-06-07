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
  DatePicker,
  List,
  Descriptions,
  Divider,
} from 'antd';
import {
  PlusOutlined,
  CheckOutlined,
  CloseOutlined,
  EyeOutlined,
  FileTextOutlined,
  ExperimentOutlined,
} from '@ant-design/icons';
import type { CollectionPlan, PlanItem } from '../types';
import { dbService } from '../services/database';
import { PlanGeneratorService } from '../services/planGenerator';
import dayjs from 'dayjs';

const CollectionPlanPage: React.FC = () => {
  const [plans, setPlans] = useState<CollectionPlan[]>([]);
  const [planItems, setPlanItems] = useState<PlanItem[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [previewPlan, setPreviewPlan] = useState<{ plan: any; items: any[] } | null>(null);
  const [isPreviewVisible, setIsPreviewVisible] = useState(false);
  const [detailPlan, setDetailPlan] = useState<{ plan: CollectionPlan; items: PlanItem[] } | null>(null);
  const [isDetailVisible, setIsDetailVisible] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = () => {
    setPlans(dbService.getCollectionPlans().sort((a, b) => dayjs(b.planDate).valueOf() - dayjs(a.planDate).valueOf()));
    setPlanItems(dbService.getPlanItems());
  };

  const handleGeneratePlan = () => {
    Modal.confirm({
      title: '生成采血计划',
      content: (
        <div>
          <p>系统将根据以下因素智能生成次日采血计划：</p>
          <ul style={{ paddingLeft: 20 }}>
            <li>临床用血需求</li>
            <li>当前各血型库存水平</li>
            <li>安全库存阈值</li>
            <li>采血点和设备能力</li>
            <li>人员配置情况</li>
          </ul>
          <p style={{ marginTop: 12 }}>请选择计划日期：</p>
          <DatePicker
            defaultValue={dayjs().add(1, 'day')}
            disabledDate={(current) => current && current < dayjs().endOf('day')}
            onChange={(_, dateString) => {
              if (dateString && typeof dateString === 'string') {
                previewGeneratedPlan(dateString);
              }
            }}
          />
        </div>
      ),
      onOk: async () => {
        if (previewPlan) {
          const result = dbService.addCollectionPlan(previewPlan.plan, previewPlan.items);
          message.success('采血计划生成成功，已提交审批');
          loadData();
          setPreviewPlan(null);
        }
      },
      okText: '确认生成',
      cancelText: '取消',
      width: 500,
    });
  };

  const previewGeneratedPlan = async (targetDate: string) => {
    setIsGenerating(true);
    try {
      const result = await PlanGeneratorService.generateCollectionPlan(targetDate);
      setPreviewPlan(result);
      setIsPreviewVisible(true);
    } catch (e) {
      message.error('生成计划失败');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleViewDetail = (plan: CollectionPlan) => {
    const items = planItems.filter(item => item.planId === plan.id);
    setDetailPlan({ plan, items });
    setIsDetailVisible(true);
  };

  const handleApprove = (plan: CollectionPlan) => {
    Modal.confirm({
      title: '批准计划',
      content: `确定批准 ${dayjs(plan.planDate).format('YYYY年MM月DD日')} 的采血计划吗？`,
      onOk: () => {
        dbService.updateCollectionPlan(plan.id, {
          status: '已批准',
          approvalTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
          approvalBy: '王主任',
          approvalRemark: '同意执行',
        });
        message.success('计划已批准，已推送至各采血组');
        loadData();
      },
    });
  };

  const handleReject = (plan: CollectionPlan) => {
    Modal.confirm({
      title: '拒绝计划',
      content: `确定拒绝该采血计划吗？`,
      onOk: () => {
        dbService.updateCollectionPlan(plan.id, {
          status: '已拒绝',
          approvalTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
          approvalBy: '王主任',
          approvalRemark: '计划需要调整',
        });
        message.success('计划已拒绝');
        loadData();
      },
    });
  };

  const statusColor = (status: string) => {
    const colors: Record<string, string> = {
      '待审批': 'processing',
      '已批准': 'success',
      '已拒绝': 'error',
      '调整申请中': 'warning',
      '已执行': 'default',
    };
    return colors[status] || 'default';
  };

  const columns = [
    { title: '计划日期', dataIndex: 'planDate', key: 'planDate', width: 120, render: (d) => dayjs(d).format('YYYY-MM-DD') },
    { title: '计划采血量', dataIndex: 'targetAmount', key: 'targetAmount', width: 120, render: (v) => `${v}ml` },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (s) => <Tag color={statusColor(s)}>{s}</Tag>,
    },
    { title: '创建人', dataIndex: 'createBy', key: 'createBy', width: 120 },
    { title: '创建时间', dataIndex: 'createTime', key: 'createTime', width: 160 },
    { title: '审批人', dataIndex: 'approvalBy', key: 'approvalBy', width: 100 },
    { title: '审批时间', dataIndex: 'approvalTime', key: 'approvalTime', width: 160, render: (t) => t || '-' },
    {
      title: '操作',
      key: 'action',
      width: 240,
      render: (_: any, record: CollectionPlan) => (
        <Space size="small">
          <Button size="small" icon={<EyeOutlined />} onClick={() => handleViewDetail(record)}>
            查看详情
          </Button>
          {record.status === '待审批' && (
            <>
              <Button size="small" type="primary" icon={<CheckOutlined />} onClick={() => handleApprove(record)}>
                批准
              </Button>
              <Button size="small" danger icon={<CloseOutlined />} onClick={() => handleReject(record)}>
                拒绝
              </Button>
            </>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic title="本月计划总数" value={plans.filter(p => dayjs(p.planDate).isSame(dayjs(), 'month')).length} />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic title="待审批计划" value={plans.filter(p => p.status === '待审批').length} valueStyle={{ color: '#faad14' }} />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic title="已批准计划" value={plans.filter(p => p.status === '已批准').length} valueStyle={{ color: '#52c41a' }} />
          </Card>
        </Col>
      </Row>

      <Card
        title="采血计划管理"
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={handleGeneratePlan} loading={isGenerating}>
            智能生成计划
          </Button>
        }
      >
        <Table
          columns={columns}
          dataSource={plans}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          scroll={{ x: 1200 }}
        />
      </Card>

      <Modal
        title="计划预览"
        open={isPreviewVisible}
        onCancel={() => setIsPreviewVisible(false)}
        onOk={() => setIsPreviewVisible(false)}
        width={900}
        footer={[
          <Button key="cancel" onClick={() => setIsPreviewVisible(false)}>取消</Button>,
        ]}
      >
        {previewPlan && (
          <div>
            <Descriptions bordered size="small" column={2} style={{ marginBottom: 16 }}>
              <Descriptions.Item label="计划日期">{dayjs(previewPlan.plan.planDate).format('YYYY年MM月DD日')}</Descriptions.Item>
              <Descriptions.Item label="预计总采血量">{previewPlan.plan.targetAmount}ml</Descriptions.Item>
            </Descriptions>
            <Divider orientation="left">采血点安排</Divider>
            <List
              dataSource={previewPlan.items}
              renderItem={(item) => (
                <List.Item>
                  <List.Item.Meta
                    avatar={<FileTextOutlined style={{ fontSize: 24, color: '#1890ff' }} />}
                    title={
                      <Space>
                        <span style={{ fontWeight: 'bold' }}>{item.donationPointName}</span>
                        <Tag color="blue">目标: {item.targetAmount}ml</Tag>
                      </Space>
                    }
                    description={
                      <div>
                        <p>时间: {dayjs(item.startTime).format('HH:mm')} - {dayjs(item.endTime).format('HH:mm')}</p>
                        <p>分配人员: {item.staffIds.length} 人</p>
                      </div>
                    }
                  />
                </List.Item>
              )}
            />
            <p style={{ marginTop: 16, color: '#666' }}>
              请确认计划无误后点击"确认生成"按钮，生成后将提交主任审批。
            </p>
          </div>
        )}
      </Modal>

      <Modal
        title="计划详情"
        open={isDetailVisible}
        onCancel={() => setIsDetailVisible(false)}
        onOk={() => setIsDetailVisible(false)}
        width={900}
        footer={null}
      >
        {detailPlan && (
          <div>
            <Descriptions bordered size="small" column={2} style={{ marginBottom: 16 }}>
              <Descriptions.Item label="计划日期">{dayjs(detailPlan.plan.planDate).format('YYYY年MM月DD日')}</Descriptions.Item>
              <Descriptions.Item label="计划采血量">{detailPlan.plan.targetAmount}ml</Descriptions.Item>
              <Descriptions.Item label="状态">
                <Tag color={statusColor(detailPlan.plan.status)}>{detailPlan.plan.status}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="创建人">{detailPlan.plan.createBy}</Descriptions.Item>
              {detailPlan.plan.approvalBy && (
                <>
                  <Descriptions.Item label="审批人">{detailPlan.plan.approvalBy}</Descriptions.Item>
                  <Descriptions.Item label="审批时间">{detailPlan.plan.approvalTime}</Descriptions.Item>
                </>
              )}
            </Descriptions>
            {detailPlan.plan.approvalRemark && (
              <p style={{ marginBottom: 16 }}>
                <strong>审批意见：</strong>{detailPlan.plan.approvalRemark}
              </p>
            )}
            <Divider orientation="left">采血点详情</Divider>
            <List
              dataSource={detailPlan.items}
              renderItem={(item) => (
                <List.Item>
                  <List.Item.Meta
                    title={<span style={{ fontWeight: 'bold' }}>{item.donationPointName}</span>}
                    description={
                      <div>
                        <p>目标采血量: {item.targetAmount}ml</p>
                        <p>工作时间: {dayjs(item.startTime).format('HH:mm')} - {dayjs(item.endTime).format('HH:mm')}</p>
                      </div>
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

export default CollectionPlanPage;
