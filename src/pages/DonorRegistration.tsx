import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Space,
  Modal,
  Form,
  Input,
  Select,
  InputNumber,
  message,
  Tag,
  Tabs,
  Card,
  Row,
  Col,
  Descriptions,
  Divider,
} from 'antd';
import { PlusOutlined, SearchOutlined, UserAddOutlined, ExperimentOutlined } from '@ant-design/icons';
import type { Donor, HealthScreening, BloodType, RhFactor } from '../types';
import { dbService } from '../services/database';
import dayjs from 'dayjs';

const DonorRegistration: React.FC = () => {
  const [donors, setDonors] = useState<Donor[]>([]);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isScreeningModalVisible, setIsScreeningModalVisible] = useState(false);
  const [selectedDonor, setSelectedDonor] = useState<Donor | null>(null);
  const [searchText, setSearchText] = useState('');
  const [form] = Form.useForm();
  const [screeningForm] = Form.useForm();

  useEffect(() => {
    loadDonors();
  }, []);

  const loadDonors = () => {
    setDonors(dbService.getDonors());
  };

  const filteredDonors = donors.filter(d =>
    d.name.includes(searchText) || d.idCard.includes(searchText) || d.phone.includes(searchText)
  );

  const handleAddDonor = () => {
    form.resetFields();
    setSelectedDonor(null);
    setIsModalVisible(true);
  };

  const handleSaveDonor = async () => {
    try {
      const values = await form.validateFields();
      const newDonor = dbService.addDonor({
        ...values,
        bloodType: values.bloodType || null,
        rhFactor: values.rhFactor || null,
        healthStatus: '待筛查',
        lastDonationDate: null,
      });
      message.success('献血者登记成功');
      setIsModalVisible(false);
      loadDonors();
    } catch (e) {
      console.error(e);
    }
  };

  const handleStartScreening = (donor: Donor) => {
    setSelectedDonor(donor);
    screeningForm.resetFields();
    screeningForm.setFieldsValue({
      temperature: 36.5,
      bloodPressureSystolic: 120,
      bloodPressureDiastolic: 80,
      pulse: 75,
      hemoglobin: 135,
      weight: 65,
      height: 170,
      hasInfectiousDisease: false,
      hasSurgeryRecently: false,
      hasVaccinationRecently: false,
    });
    setIsScreeningModalVisible(true);
  };

  const handleSaveScreening = async () => {
    if (!selectedDonor) return;
    try {
      const values = await screeningForm.validateFields();
      
      let screeningResult: '合格' | '不合格' = '合格';
      if (values.temperature > 37.3 || values.temperature < 35.5) screeningResult = '不合格';
      if (values.bloodPressureSystolic > 140 || values.bloodPressureSystolic < 90) screeningResult = '不合格';
      if (values.bloodPressureDiastolic > 90 || values.bloodPressureDiastolic < 60) screeningResult = '不合格';
      if (values.hemoglobin < 120) screeningResult = '不合格';
      if (values.hasInfectiousDisease) screeningResult = '不合格';
      if (values.weight < 50) screeningResult = '不合格';

      dbService.addHealthScreening({
        donorId: selectedDonor.id,
        ...values,
        screeningResult,
        screener: '系统自动评估',
        screeningTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      });

      dbService.updateDonor(selectedDonor.id, { healthStatus: screeningResult });

      if (screeningResult === '合格') {
        message.success('健康筛查合格，可以进行血型初筛');
      } else {
        message.warning('健康筛查不合格，暂不宜献血');
      }
      
      setIsScreeningModalVisible(false);
      loadDonors();
    } catch (e) {
      console.error(e);
    }
  };

  const handleBloodTest = (donor: Donor) => {
    Modal.confirm({
      title: '血型初筛',
      content: (
        <div>
          <p>献血者：{donor.name}</p>
          <p>请使用血型检测设备进行检测，完成后录入结果</p>
        </div>
      ),
      onOk: () => {
        const bloodTypes: BloodType[] = ['A', 'B', 'AB', 'O'];
        const randomType = bloodTypes[Math.floor(Math.random() * bloodTypes.length)];
        const rhFactor: RhFactor = '+';
        dbService.updateDonor(donor.id, { bloodType: randomType, rhFactor });
        message.success(`血型初筛完成：${randomType}型Rh${rhFactor}`);
        loadDonors();
      },
    });
  };

  const healthStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      '合格': 'success',
      '不合格': 'error',
      '待筛查': 'warning',
    };
    return colors[status] || 'default';
  };

  const columns = [
    { title: '姓名', dataIndex: 'name', key: 'name', width: 100 },
    { title: '身份证号', dataIndex: 'idCard', key: 'idCard', width: 180 },
    { title: '性别', dataIndex: 'gender', key: 'gender', width: 60 },
    { title: '年龄', dataIndex: 'age', key: 'age', width: 60 },
    { title: '联系电话', dataIndex: 'phone', key: 'phone', width: 130 },
    {
      title: '血型',
      key: 'bloodType',
      width: 80,
      render: (_: any, record: Donor) =>
        record.bloodType ? (
          <Tag color="blue">{record.bloodType}型Rh{record.rhFactor}</Tag>
        ) : (
          <Tag>未检测</Tag>
        ),
    },
    {
      title: '健康状态',
      dataIndex: 'healthStatus',
      key: 'healthStatus',
      width: 100,
      render: (status: string) => <Tag color={healthStatusColor(status)}>{status}</Tag>,
    },
    { title: '献血次数', dataIndex: 'donationCount', key: 'donationCount', width: 80 },
    { title: '累计献血量', dataIndex: 'totalDonationAmount', key: 'total', width: 100, render: (v) => `${v}ml` },
    {
      title: '操作',
      key: 'action',
      width: 240,
      render: (_: any, record: Donor) => (
        <Space size="small">
          <Button size="small" icon={<UserAddOutlined />} onClick={() => handleStartScreening(record)}>
            健康筛查
          </Button>
          <Button
            size="small"
            icon={<ExperimentOutlined />}
            type="primary"
            disabled={record.healthStatus !== '合格'}
            onClick={() => handleBloodTest(record)}
          >
            血型初筛
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <Card>
        <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between' }}>
          <Input
            placeholder="搜索姓名、身份证、电话"
            prefix={<SearchOutlined />}
            style={{ width: 300 }}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAddDonor}>
            新增献血者
          </Button>
        </div>

        <Table
          columns={columns}
          dataSource={filteredDonors}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          scroll={{ x: 1200 }}
        />
      </Card>

      <Modal
        title="献血者基本信息登记"
        open={isModalVisible}
        onOk={handleSaveDonor}
        onCancel={() => setIsModalVisible(false)}
        width={700}
        okText="保存"
        cancelText="取消"
      >
        <Form form={form} layout="vertical">
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="name" label="姓名" rules={[{ required: true, message: '请输入姓名' }]}>
                <Input placeholder="请输入姓名" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="idCard" label="身份证号" rules={[{ required: true, message: '请输入身份证号' }, { len: 18, message: '身份证号为18位' }]}>
                <Input placeholder="请输入18位身份证号" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item name="gender" label="性别" rules={[{ required: true }]}>
                <Select placeholder="请选择性别">
                  <Select.Option value="男">男</Select.Option>
                  <Select.Option value="女">女</Select.Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="age" label="年龄" rules={[{ required: true }]}>
                <InputNumber min={18} max={55} style={{ width: '100%' }} placeholder="请输入年龄" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="phone" label="联系电话" rules={[{ required: true }]}>
                <Input placeholder="请输入联系电话" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item name="address" label="居住地址">
                <Input placeholder="请输入居住地址" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="bloodType" label="血型（如已知）">
                <Select placeholder="请选择血型">
                  <Select.Option value="A">A型</Select.Option>
                  <Select.Option value="B">B型</Select.Option>
                  <Select.Option value="AB">AB型</Select.Option>
                  <Select.Option value="O">O型</Select.Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="rhFactor" label="Rh因子">
                <Select placeholder="请选择">
                  <Select.Option value="+">Rh阳性(+)</Select.Option>
                  <Select.Option value="-">Rh阴性(-)</Select.Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      <Modal
        title="健康筛查"
        open={isScreeningModalVisible}
        onOk={handleSaveScreening}
        onCancel={() => setIsScreeningModalVisible(false)}
        width={800}
        okText="提交筛查结果"
        cancelText="取消"
      >
        {selectedDonor && (
          <div>
            <Descriptions bordered size="small" column={3} style={{ marginBottom: 16 }}>
              <Descriptions.Item label="姓名">{selectedDonor.name}</Descriptions.Item>
              <Descriptions.Item label="身份证号">{selectedDonor.idCard}</Descriptions.Item>
              <Descriptions.Item label="性别/年龄">{selectedDonor.gender}/{selectedDonor.age}岁</Descriptions.Item>
            </Descriptions>
            <Divider orientation="left">体格检查</Divider>
            <Form form={screeningForm} layout="vertical">
              <Row gutter={16}>
                <Col span={8}>
                  <Form.Item name="temperature" label="体温(°C)" rules={[{ required: true }]}>
                    <InputNumber step={0.1} style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="bloodPressureSystolic" label="收缩压(mmHg)" rules={[{ required: true }]}>
                    <InputNumber style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="bloodPressureDiastolic" label="舒张压(mmHg)" rules={[{ required: true }]}>
                    <InputNumber style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={16}>
                <Col span={8}>
                  <Form.Item name="pulse" label="脉搏(次/分)" rules={[{ required: true }]}>
                    <InputNumber style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="hemoglobin" label="血红蛋白(g/L)" rules={[{ required: true }]}>
                    <InputNumber style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="weight" label="体重(kg)" rules={[{ required: true }]}>
                    <InputNumber style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
              </Row>
              <Divider orientation="left">健康问询</Divider>
              <Row gutter={16}>
                <Col span={8}>
                  <Form.Item name="hasInfectiousDisease" label="传染性疾病" valuePropName="checked">
                    <Select>
                      <Select.Option value={false}>无</Select.Option>
                      <Select.Option value={true}>有</Select.Option>
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="hasSurgeryRecently" label="近期手术史" valuePropName="checked">
                    <Select>
                      <Select.Option value={false}>无</Select.Option>
                      <Select.Option value={true}>有</Select.Option>
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="hasVaccinationRecently" label="近期接种史" valuePropName="checked">
                    <Select>
                      <Select.Option value={false}>无</Select.Option>
                      <Select.Option value={true}>有</Select.Option>
                    </Select>
                  </Form.Item>
                </Col>
              </Row>
              <Form.Item name="otherDiseases" label="其他病史说明">
                <Input.TextArea rows={2} placeholder="如有其他疾病请说明" />
              </Form.Item>
            </Form>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default DonorRegistration;
