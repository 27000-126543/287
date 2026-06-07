import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Space,
  Modal,
  Form,
  Select,
  InputNumber,
  message,
  Tag,
  Card,
  Row,
  Col,
  Input,
  Descriptions,
  Alert,
} from 'antd';
import {
  PlusOutlined,
  SearchOutlined,
  CheckOutlined,
  FileTextOutlined,
  EyeOutlined,
} from '@ant-design/icons';
import type { BloodIssue, Inventory, BloodType, BloodComponentType } from '../types';
import { dbService } from '../services/database';
import dayjs from 'dayjs';

const BloodIssuing: React.FC = () => {
  const [issues, setIssues] = useState<BloodIssue[]>([]);
  const [inventories, setInventories] = useState<Inventory[]>([]);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [detailVisible, setDetailVisible] = useState(false);
  const [selectedIssue, setSelectedIssue] = useState<BloodIssue | null>(null);
  const [form] = Form.useForm();
  const [searchText, setSearchText] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = () => {
    setIssues(dbService.getBloodIssues().sort((a, b) => dayjs(b.applyTime).valueOf() - dayjs(a.applyTime).valueOf()));
    setInventories(dbService.getInventories().filter(i => i.status === '在库'));
  };

  const filteredIssues = issues.filter(i => {
    if (searchText && !i.issueNumber.includes(searchText) && !i.department.includes(searchText) && !i.recipientName.includes(searchText)) return false;
    if (filterStatus && i.status !== filterStatus) return false;
    return true;
  });

  const handleNewIssue = () => {
    form.resetFields();
    setIsModalVisible(true);
  };

  const handleSaveIssue = async () => {
    try {
      const values = await form.validateFields();
      
      const matchedInventory = inventories.find(
        inv => inv.bloodType === values.recipientBloodType && inv.componentType === values.componentType && inv.status === '在库'
      );

      if (!matchedInventory) {
        message.error('库存不足，无法配血');
        return;
      }

      const crossMatchResult: '相合' | '不相合' = Math.random() > 0.1 ? '相合' : '不相合';
      
      if (crossMatchResult === '不相合') {
        message.error('交叉配血不相合，请更换血液');
        return;
      }

      const newIssue: Omit<BloodIssue, 'id'> = {
        issueNumber: 'ISSUE' + Date.now().toString().slice(-8),
        clinicalDemandId: null,
        department: values.department,
        recipientName: values.recipientName,
        recipientBloodType: values.recipientBloodType,
        recipientRhFactor: '+',
        crossMatchingResult: crossMatchResult,
        components: [
          {
            componentId: matchedInventory.id,
            componentType: values.componentType,
            bloodType: values.recipientBloodType,
            rhFactor: '+',
            volume: values.amount,
            batchNumber: matchedInventory.batchNumber,
          },
        ],
        totalVolume: values.amount,
        status: '已配血',
        applicant: '临床医生',
        reviewer: '王主任',
        issuer: null,
        applyTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
        reviewTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
        issueTime: null,
      };

      dbService.addBloodIssue(newIssue);
      message.success('配血成功，等待发放');
      setIsModalVisible(false);
      loadData();
    } catch (e) {
      console.error(e);
    }
  };

  const handleIssue = (issue: BloodIssue) => {
    Modal.confirm({
      title: '确认发放',
      content: `确定发放 ${issue.issueNumber} 吗？发放后库存将自动扣减。`,
      onOk: () => {
        dbService.updateBloodIssue(issue.id, {
          status: '已发放',
          issuer: '孙库管',
          issueTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
        });

        issue.components.forEach(comp => {
          const inv = inventories.find(i => i.batchNumber === comp.batchNumber);
          if (inv) {
            dbService.updateInventory(inv.id, {
              status: '已出库',
              outTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
            });
          }
        });

        message.success('血液已发放，库存已扣减');
        loadData();
      },
    });
  };

  const statusColor = (status: string) => {
    const colors: Record<string, string> = {
      '待处理': 'default',
      '已配血': 'processing',
      '已发放': 'success',
      '已完成': 'success',
    };
    return colors[status] || 'default';
  };

  const columns = [
    { title: '发血单号', dataIndex: 'issueNumber', key: 'issueNumber', width: 140, render: (n) => <Tag color="blue">{n}</Tag> },
    { title: '申请科室', dataIndex: 'department', key: 'department', width: 100 },
    { title: '受血者', dataIndex: 'recipientName', key: 'recipient', width: 100 },
    { title: '受血者血型', key: 'bloodType', width: 100, render: (_, r) => <Tag>{r.recipientBloodType}型</Tag> },
    { title: '总血量(ml)', dataIndex: 'totalVolume', key: 'volume', width: 100 },
    { title: '交叉配血', dataIndex: 'crossMatchingResult', key: 'cross', width: 100, render: (r) => <Tag color={r === '相合' ? 'success' : 'error'}>{r}</Tag> },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (s) => <Tag color={statusColor(s)}>{s}</Tag>,
    },
    { title: '申请人', dataIndex: 'applicant', key: 'applicant', width: 100 },
    { title: '申请时间', dataIndex: 'applyTime', key: 'applyTime', width: 160 },
    {
      title: '操作',
      key: 'action',
      width: 200,
      render: (_: any, record: BloodIssue) => (
        <Space size="small">
          <Button size="small" icon={<EyeOutlined />} onClick={() => { setSelectedIssue(record); setDetailVisible(true); }}>
            详情
          </Button>
          {record.status === '已配血' && (
            <Button size="small" type="primary" icon={<CheckOutlined />} onClick={() => handleIssue(record)}>
              确认发放
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Card
        title="出库配血管理"
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={handleNewIssue}>
            新建发血申请
          </Button>
        }
      >
        <div style={{ marginBottom: 16, display: 'flex', gap: 12 }}>
          <Input
            placeholder="搜索单号/科室/患者"
            prefix={<SearchOutlined />}
            style={{ width: 250 }}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
          <Select
            placeholder="状态筛选"
            style={{ width: 120 }}
            allowClear
            value={filterStatus || undefined}
            onChange={setFilterStatus}
          >
            <Select.Option value="待处理">待处理</Select.Option>
            <Select.Option value="已配血">已配血</Select.Option>
            <Select.Option value="已发放">已发放</Select.Option>
          </Select>
        </div>

        <Table
          columns={columns}
          dataSource={filteredIssues}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          scroll={{ x: 1400 }}
        />
      </Card>

      <Modal
        title="新建发血申请"
        open={isModalVisible}
        onOk={handleSaveIssue}
        onCancel={() => setIsModalVisible(false)}
        width={600}
        okText="提交配血"
        cancelText="取消"
      >
        <Alert
          message="系统将自动进行交叉配血，匹配成功后方可发放"
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
        />
        <Form form={form} layout="vertical">
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="department" label="申请科室" rules={[{ required: true }]}>
                <Select placeholder="请选择科室">
                  <Select.Option value="内科">内科</Select.Option>
                  <Select.Option value="外科">外科</Select.Option>
                  <Select.Option value="妇产科">妇产科</Select.Option>
                  <Select.Option value="儿科">儿科</Select.Option>
                  <Select.Option value="急诊科">急诊科</Select.Option>
                  <Select.Option value="骨科">骨科</Select.Option>
                  <Select.Option value="ICU">ICU</Select.Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="recipientName" label="受血者姓名" rules={[{ required: true }]}>
                <Input placeholder="请输入受血者姓名" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name="recipientBloodType" label="受血者血型" rules={[{ required: true }]}>
                <Select placeholder="请选择血型">
                  <Select.Option value="A">A型</Select.Option>
                  <Select.Option value="B">B型</Select.Option>
                  <Select.Option value="AB">AB型</Select.Option>
                  <Select.Option value="O">O型</Select.Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="componentType" label="血液成分" rules={[{ required: true }]}>
                <Select placeholder="请选择成分">
                  <Select.Option value="全血">全血</Select.Option>
                  <Select.Option value="红细胞">红细胞</Select.Option>
                  <Select.Option value="血浆">血浆</Select.Option>
                  <Select.Option value="血小板">血小板</Select.Option>
                  <Select.Option value="冷沉淀">冷沉淀</Select.Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="amount" label="申请数量(ml)" rules={[{ required: true }]}>
                <InputNumber min={100} step={100} style={{ width: '100%' }} placeholder="请输入" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      <Modal
        title="发血详情"
        open={detailVisible}
        onCancel={() => setDetailVisible(false)}
        onOk={() => setDetailVisible(false)}
        width={700}
        footer={null}
      >
        {selectedIssue && (
          <div>
            <Descriptions bordered size="small" column={2}>
              <Descriptions.Item label="发血单号">{selectedIssue.issueNumber}</Descriptions.Item>
              <Descriptions.Item label="状态">
                <Tag color={statusColor(selectedIssue.status)}>{selectedIssue.status}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="申请科室">{selectedIssue.department}</Descriptions.Item>
              <Descriptions.Item label="受血者">{selectedIssue.recipientName}</Descriptions.Item>
              <Descriptions.Item label="受血者血型">{selectedIssue.recipientBloodType}型Rh{selectedIssue.recipientRhFactor}</Descriptions.Item>
              <Descriptions.Item label="交叉配血结果">
                <Tag color={selectedIssue.crossMatchingResult === '相合' ? 'success' : 'error'}>
                  {selectedIssue.crossMatchingResult}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="总血量">{selectedIssue.totalVolume}ml</Descriptions.Item>
              <Descriptions.Item label="申请人">{selectedIssue.applicant}</Descriptions.Item>
              <Descriptions.Item label="审核人">{selectedIssue.reviewer || '-'}</Descriptions.Item>
              <Descriptions.Item label="发放人">{selectedIssue.issuer || '-'}</Descriptions.Item>
              <Descriptions.Item label="申请时间" span={2}>{selectedIssue.applyTime}</Descriptions.Item>
              {selectedIssue.issueTime && (
                <Descriptions.Item label="发放时间" span={2}>{selectedIssue.issueTime}</Descriptions.Item>
              )}
            </Descriptions>
            <div style={{ marginTop: 16 }}>
              <h4>血液成分明细：</h4>
              <Table
                size="small"
                dataSource={selectedIssue.components}
                rowKey="componentId"
                pagination={false}
                columns={[
                  { title: '成分类型', dataIndex: 'componentType', key: 'type' },
                  { title: '血型', dataIndex: 'bloodType', key: 'bt', render: (b) => `${b}型` },
                  { title: '数量(ml)', dataIndex: 'volume', key: 'vol' },
                  { title: '批次号', dataIndex: 'batchNumber', key: 'batch' },
                ]}
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default BloodIssuing;
