import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Space,
  Modal,
  Form,
  InputNumber,
  Select,
  message,
  Tag,
  Card,
  Row,
  Col,
  Descriptions,
  Input,
  Alert,
} from 'antd';
import {
  CheckOutlined,
  CloseOutlined,
  ExperimentOutlined,
  FileTextOutlined,
} from '@ant-design/icons';
import type { DonationRecord, BloodTest, Donor } from '../types';
import { dbService } from '../services/database';
import dayjs from 'dayjs';

const BloodTesting: React.FC = () => {
  const [pendingRecords, setPendingRecords] = useState<DonationRecord[]>([]);
  const [testedRecords, setTestedRecords] = useState<BloodTest[]>([]);
  const [donors, setDonors] = useState<Donor[]>([]);
  const [testModalVisible, setTestModalVisible] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<DonationRecord | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    loadData();
  }, []);

  const loadData = () => {
    const allRecords = dbService.getDonationRecords();
    setPendingRecords(allRecords.filter(r => r.status === '待检测'));
    setTestedRecords(dbService.getBloodTests());
    setDonors(dbService.getDonors());
  };

  const handleInputResult = (record: DonationRecord) => {
    const donor = donors.find(d => d.id === record.donorId);
    setSelectedRecord(record);
    form.resetFields();
    form.setFieldsValue({
      bloodType: donor?.bloodType || 'A',
      rhFactor: donor?.rhFactor || '+',
      alt: 25,
      hbsag: '阴性',
      antiHcv: '阴性',
      antiHiv: '阴性',
      antiSyphilis: '阴性',
    });
    setTestModalVisible(true);
  };

  const handleSaveTest = async () => {
    if (!selectedRecord) return;
    try {
      const values = await form.validateFields();
      
      const testResult: '合格' | '不合格' = 
        values.hbsag === '阴性' && 
        values.antiHcv === '阴性' && 
        values.antiHiv === '阴性' && 
        values.antiSyphilis === '阴性' &&
        values.alt <= 40
          ? '合格' : '不合格';

      dbService.addBloodTest({
        donationRecordId: selectedRecord.id,
        sampleId: selectedRecord.sampleId || '',
        bloodType: values.bloodType,
        rhFactor: values.rhFactor,
        alt: values.alt,
        hbsag: values.hbsag,
        antiHcv: values.antiHcv,
        antiHiv: values.antiHiv,
        antiSyphilis: values.antiSyphilis,
        testResult,
        tester: '陈检验师',
        testTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
        remark: testResult === '不合格' ? '检测不合格，已通知献血者' : '',
      });

      dbService.updateDonationRecord(selectedRecord.id, {
        status: testResult === '合格' ? '检测合格' : '检测不合格',
      });

      const donor = donors.find(d => d.id === selectedRecord.donorId);
      if (donor) {
        if (testResult === '不合格') {
          const abnormalItems = [];
          if (values.hbsag === '阳性') abnormalItems.push('乙肝表面抗原(HBsAg)');
          if (values.antiHcv === '阳性') abnormalItems.push('丙肝抗体(Anti-HCV)');
          if (values.antiHiv === '阳性') abnormalItems.push('艾滋病毒抗体(Anti-HIV)');
          if (values.antiSyphilis === '阳性') abnormalItems.push('梅毒抗体');
          if (values.alt > 40) abnormalItems.push(`丙氨酸氨基转移酶(ALT:${values.alt}U/L)`);

          dbService.addNotification({
            type: '检测不合格',
            title: `血液检测结果通知 - ${donor.name}`,
            content: `尊敬的${donor.name}同志：\n\n您于${dayjs(selectedRecord.createTime).format('YYYY年MM月DD日')}在${selectedRecord.donationPointName}捐献的血液样本（编号：${selectedRecord.sampleId}）经实验室检测，结果如下：\n\n检测项目异常：${abnormalItems.join('、')}\n\n很抱歉通知您，本次血液检测不合格，您的血液将无法用于临床用血。这并不意味着您一定患有相关疾病，建议您到正规医院做进一步检查。\n\n如有疑问，请联系血站咨询电话：010-12345678\n\n感谢您的爱心奉献，祝您身体健康！\n\n血站检验科\n${dayjs().format('YYYY年MM月DD日')}`,
            recipientType: '献血者',
            recipientId: donor.id,
            recipientName: donor.name,
            relatedRecordId: selectedRecord.id,
            priority: '高',
          });
        } else {
          dbService.addNotification({
            type: '检测合格',
            title: `血液检测合格通知 - ${donor.name}`,
            content: `尊敬的${donor.name}同志：\n\n您于${dayjs(selectedRecord.createTime).format('YYYY年MM月DD日')}在${selectedRecord.donationPointName}捐献的血液样本（编号：${selectedRecord.sampleId}）经实验室检测，各项指标均合格，您的血液将用于临床救治患者。\n\n感谢您的无私奉献，您的爱心将拯救生命！\n\n温馨提示：\n1. 献血后24小时内避免剧烈运动\n2. 多喝水，适当补充营养\n3. 下次献血请间隔6个月以上\n\n血站检验科\n${dayjs().format('YYYY年MM月DD日')}`,
            recipientType: '献血者',
            recipientId: donor.id,
            recipientName: donor.name,
            relatedRecordId: selectedRecord.id,
            priority: '低',
          });
        }
      }

      if (testResult === '合格') {
        const expiryDays = 35;
        dbService.addBloodComponent({
          donationRecordId: selectedRecord.id,
          componentType: '红细胞',
          volume: selectedRecord.donationAmount,
          bloodType: values.bloodType,
          rhFactor: values.rhFactor,
          productionDate: dayjs().format('YYYY-MM-DD'),
          expiryDate: dayjs().add(expiryDays, 'day').format('YYYY-MM-DD'),
          storageType: '冷藏',
          storageLocation: 'A区-A-' + Math.floor(Math.random() * 50),
          status: '在库',
          batchNumber: 'BATCH' + Date.now().toString().slice(-6),
          separatorId: dbService.getEquipment().find(e => e.type === '分离机')?.id || null,
          operatorName: '孙库管',
        });

        const inventories = dbService.getInventories();
        dbService['db'].inventories.push({
          id: Date.now().toString(),
          componentId: Date.now().toString() + '-comp',
          componentType: '红细胞',
          bloodType: values.bloodType,
          rhFactor: values.rhFactor,
          volume: selectedRecord.donationAmount,
          storageType: '冷藏',
          storageLocation: 'A区-A-' + Math.floor(Math.random() * 50),
          productionDate: dayjs().format('YYYY-MM-DD'),
          expiryDate: dayjs().add(expiryDays, 'day').format('YYYY-MM-DD'),
          status: '在库',
          batchNumber: 'BATCH' + Date.now().toString().slice(-6),
          inTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
          outTime: null,
          temperatureLogs: [],
        });
      }

      if (testResult === '合格') {
        message.success('检测合格，血液已入库');
      } else {
        message.warning('检测不合格，已标记报废并通知献血者');
      }
      
      setTestModalVisible(false);
      loadData();
    } catch (e) {
      console.error(e);
    }
  };

  const pendingColumns = [
    {
      title: '样本编号',
      dataIndex: 'sampleId',
      key: 'sampleId',
      render: (id: string) => <Tag color="blue">{id}</Tag>,
    },
    {
      title: '献血者',
      key: 'donor',
      render: (_: any, record: DonationRecord) => {
        const donor = donors.find(d => d.id === record.donorId);
        return donor?.name || '未知';
      },
    },
    { title: '采血点', dataIndex: 'donationPointName', key: 'point' },
    { title: '采血量', dataIndex: 'donationAmount', key: 'amount', render: (v) => `${v}ml` },
    { title: '送检时间', dataIndex: 'createTime', key: 'time' },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: DonationRecord) => (
        <Button type="primary" size="small" icon={<ExperimentOutlined />} onClick={() => handleInputResult(record)}>
          录入结果
        </Button>
      ),
    },
  ];

  const testedColumns = [
    { title: '样本编号', dataIndex: 'sampleId', key: 'sampleId', render: (id) => <Tag>{id}</Tag> },
    { title: '血型', key: 'bloodType', render: (_, r) => `${r.bloodType}型Rh${r.rhFactor}` },
    { title: 'ALT(U/L)', dataIndex: 'alt', key: 'alt' },
    { title: '乙肝表面抗原', dataIndex: 'hbsag', key: 'hbsag' },
    { title: '丙肝抗体', dataIndex: 'antiHcv', key: 'antiHcv' },
    { title: '艾滋抗体', dataIndex: 'antiHiv', key: 'antiHiv' },
    { title: '梅毒抗体', dataIndex: 'antiSyphilis', key: 'antiSyphilis' },
    {
      title: '结果',
      dataIndex: 'testResult',
      key: 'testResult',
      render: (r) => <Tag color={r === '合格' ? 'success' : 'error'}>{r}</Tag>,
    },
    { title: '检验师', dataIndex: 'tester', key: 'tester' },
    { title: '检测时间', dataIndex: 'testTime', key: 'testTime' },
  ];

  return (
    <div>
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={8}>
          <Card>
            <p style={{ color: '#666', margin: 0 }}>待检测样本</p>
            <p style={{ fontSize: 28, fontWeight: 'bold', color: '#faad14', margin: 0 }}>{pendingRecords.length}</p>
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <p style={{ color: '#666', margin: 0 }}>今日检测</p>
            <p style={{ fontSize: 28, fontWeight: 'bold', color: '#1890ff', margin: 0 }}>
              {testedRecords.filter(t => dayjs(t.testTime).isSame(dayjs(), 'day')).length}
            </p>
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <p style={{ color: '#666', margin: 0 }}>合格率</p>
            <p style={{ fontSize: 28, fontWeight: 'bold', color: '#52c41a', margin: 0 }}>
              {testedRecords.length > 0 
                ? Math.round((testedRecords.filter(t => t.testResult === '合格').length / testedRecords.length) * 100) 
                : 0}%
            </p>
          </Card>
        </Col>
      </Row>

      <Card title="待检测样本" style={{ marginBottom: 16 }}>
        <Table
          columns={pendingColumns}
          dataSource={pendingRecords}
          rowKey="id"
          pagination={{ pageSize: 5 }}
        />
        {pendingRecords.length === 0 && (
          <div style={{ textAlign: 'center', padding: '40px 0', color: '#999' }}>
            暂无待检测样本
          </div>
        )}
      </Card>

      <Card title="已检测记录">
        <Table
          columns={testedColumns}
          dataSource={testedRecords}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          scroll={{ x: 1200 }}
        />
      </Card>

      <Modal
        title="血液检测结果录入"
        open={testModalVisible}
        onOk={handleSaveTest}
        onCancel={() => setTestModalVisible(false)}
        width={700}
        okText="提交结果"
        cancelText="取消"
      >
        {selectedRecord && (
          <div>
            <Descriptions bordered size="small" column={2} style={{ marginBottom: 16 }}>
              <Descriptions.Item label="样本编号">{selectedRecord.sampleId}</Descriptions.Item>
              <Descriptions.Item label="采血量">{selectedRecord.donationAmount}ml</Descriptions.Item>
              <Descriptions.Item label="采血点">{selectedRecord.donationPointName}</Descriptions.Item>
              <Descriptions.Item label="献血者">
                {donors.find(d => d.id === selectedRecord.donorId)?.name}
              </Descriptions.Item>
            </Descriptions>

            <Alert
              message="注意：检测结果将直接影响血液是否可用，请认真核对"
              type="warning"
              showIcon
              style={{ marginBottom: 16 }}
            />

            <Form form={form} layout="vertical">
              <Row gutter={16}>
                <Col span={8}>
                  <Form.Item name="bloodType" label="ABO血型" rules={[{ required: true }]}>
                    <Select>
                      <Select.Option value="A">A型</Select.Option>
                      <Select.Option value="B">B型</Select.Option>
                      <Select.Option value="AB">AB型</Select.Option>
                      <Select.Option value="O">O型</Select.Option>
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="rhFactor" label="Rh因子" rules={[{ required: true }]}>
                    <Select>
                      <Select.Option value="+">Rh阳性(+)</Select.Option>
                      <Select.Option value="-">Rh阴性(-)</Select.Option>
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item name="alt" label="丙氨酸氨基转移酶(ALT)" rules={[{ required: true }]}>
                    <InputNumber style={{ width: '100%' }} min={0} max={100} />
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="hbsag" label="乙肝表面抗原(HBsAg)" rules={[{ required: true }]}>
                    <Select>
                      <Select.Option value="阴性">阴性</Select.Option>
                      <Select.Option value="阳性">阳性</Select.Option>
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="antiHcv" label="丙肝抗体(Anti-HCV)" rules={[{ required: true }]}>
                    <Select>
                      <Select.Option value="阴性">阴性</Select.Option>
                      <Select.Option value="阳性">阳性</Select.Option>
                    </Select>
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item name="antiHiv" label="艾滋抗体(Anti-HIV)" rules={[{ required: true }]}>
                    <Select>
                      <Select.Option value="阴性">阴性</Select.Option>
                      <Select.Option value="阳性">阳性</Select.Option>
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="antiSyphilis" label="梅毒抗体" rules={[{ required: true }]}>
                    <Select>
                      <Select.Option value="阴性">阴性</Select.Option>
                      <Select.Option value="阳性">阳性</Select.Option>
                    </Select>
                  </Form.Item>
                </Col>
              </Row>
              <Form.Item name="remark" label="备注">
                <Input.TextArea rows={2} />
              </Form.Item>
            </Form>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default BloodTesting;
