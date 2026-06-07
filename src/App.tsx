import React, { useState, useEffect } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { Layout, Menu, theme, Badge, Button, Popover, List, Tag, Space } from 'antd';
import {
  DashboardOutlined,
  UserOutlined,
  FileTextOutlined,
  ExperimentOutlined,
  DatabaseOutlined,
  ShoppingCartOutlined,
  CarOutlined,
  BarChartOutlined,
  MonitorOutlined,
  SettingOutlined,
  SafetyOutlined,
  CheckCircleOutlined,
  BellOutlined,
  WarningOutlined,
  CheckCircleOutlined as CheckCircleOutlined2,
} from '@ant-design/icons';
import Dashboard from './pages/Dashboard';
import DonorRegistration from './pages/DonorRegistration';
import CollectionPlan from './pages/CollectionPlan';
import DonationProcess from './pages/DonationProcess';
import BloodTesting from './pages/BloodTesting';
import InventoryManagement from './pages/InventoryManagement';
import BloodIssuing from './pages/BloodIssuing';
import ColdChainMonitor from './pages/ColdChainMonitor';
import StatisticsReport from './pages/StatisticsReport';
import MonitorScreen from './pages/MonitorScreen';
import ApprovalCenter from './pages/ApprovalCenter';
import NotificationCenter from './pages/NotificationCenter';
import { dbService } from './services/database';
import type { Notification } from './types';
import dayjs from 'dayjs';

const { Header, Sider, Content } = Layout;

const App: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const [unreadCount, setUnreadCount] = useState(0);
  const [recentNotifications, setRecentNotifications] = useState<Notification[]>([]);
  const {
    token: { colorBgContainer, borderRadiusLG },
  } = theme.useToken();

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(loadNotifications, 5000);
    return () => clearInterval(interval);
  }, []);

  const loadNotifications = () => {
    setUnreadCount(dbService.getUnreadNotificationCount());
    setRecentNotifications(dbService.getNotifications().slice(0, 5));
  };

  const getTypeIcon = (type: string) => {
    const icons: Record<string, React.ReactNode> = {
      '检测不合格': <WarningOutlined style={{ color: '#ff4d4f' }} />,
      '检测合格': <CheckCircleOutlined2 style={{ color: '#52c41a' }} />,
      '库存预警': <WarningOutlined style={{ color: '#faad14' }} />,
      '计划审批': <FileTextOutlined style={{ color: '#1890ff' }} />,
      '系统通知': <BellOutlined style={{ color: '#722ed1' }} />,
      '献血邀请': <BellOutlined style={{ color: '#eb2f96' }} />,
    };
    return icons[type] || <BellOutlined />;
  };

  const notificationPopoverContent = (
    <div style={{ width: 360 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <strong>最近通知</strong>
        <Button type="link" size="small" onClick={() => navigate('/notifications')}>
          查看全部
        </Button>
      </div>
      {recentNotifications.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '20px 0', color: '#999' }}>
          暂无通知
        </div>
      ) : (
        <List
          dataSource={recentNotifications}
          renderItem={(item) => (
            <List.Item
              style={{ cursor: 'pointer', padding: '8px 0', borderBottom: '1px solid #f0f0f0' }}
              onClick={() => {
                dbService.markNotificationAsRead(item.id);
                navigate('/notifications');
              }}
            >
              <List.Item.Meta
                avatar={getTypeIcon(item.type)}
                title={
                  <Space>
                    {!item.isRead && <Badge status="processing" />}
                    <span style={{ fontWeight: item.isRead ? 'normal' : 600 }}>{item.title}</span>
                  </Space>
                }
                description={
                  <div>
                    <div style={{ fontSize: 12, color: '#666' }}>
                      {item.content.length > 40 ? item.content.substring(0, 40) + '...' : item.content}
                    </div>
                    <div style={{ fontSize: 11, color: '#999', marginTop: 2 }}>
                      {dayjs(item.createTime).fromNow()}
                    </div>
                  </div>
                }
              />
            </List.Item>
          )}
        />
      )}
    </div>
  );

  const menuItems = [
    { key: '/', icon: <DashboardOutlined />, label: '工作台' },
    { key: '/donors', icon: <UserOutlined />, label: '献血者管理' },
    { key: '/plans', icon: <FileTextOutlined />, label: '采血计划' },
    { key: '/approval', icon: <CheckCircleOutlined />, label: '审批中心' },
    { key: '/donation', icon: <SafetyOutlined />, label: '采血过程' },
    { key: '/testing', icon: <ExperimentOutlined />, label: '血液检测' },
    { key: '/inventory', icon: <DatabaseOutlined />, label: '库存管理' },
    { key: '/issuing', icon: <ShoppingCartOutlined />, label: '出库配血' },
    { key: '/coldchain', icon: <CarOutlined />, label: '冷链监控' },
    { key: '/statistics', icon: <BarChartOutlined />, label: '统计报表' },
    { key: '/notifications', icon: <BellOutlined />, label: '消息通知' },
    { key: '/monitor', icon: <MonitorOutlined />, label: '监控大屏' },
  ];

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider collapsible collapsed={collapsed} onCollapse={setCollapsed} theme="dark">
        <div className="app-logo">
          {collapsed ? '血站' : '血站智能调度系统'}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <Layout>
        <Header style={{ padding: '0 24px', background: colorBgContainer, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #f0f0f0' }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>
            {menuItems.find(m => m.key === location.pathname)?.label as string || '血站采供血智能调度与质量追溯系统'}
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <Popover
              content={notificationPopoverContent}
              title={null}
              trigger="click"
              placement="bottomRight"
            >
              <Badge count={unreadCount} size="small">
                <Button
                  type="text"
                  icon={<BellOutlined style={{ fontSize: 18 }} />}
                  style={{ padding: '4px 12px' }}
                />
              </Badge>
            </Popover>
            <span style={{ color: '#666' }}>当前用户：系统管理员</span>
          </div>
        </Header>
        <Content
          style={{
            margin: '16px',
            padding: 24,
            minHeight: 280,
            background: colorBgContainer,
            borderRadius: borderRadiusLG,
            overflow: 'auto',
          }}
        >
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/donors" element={<DonorRegistration />} />
            <Route path="/plans" element={<CollectionPlan />} />
            <Route path="/approval" element={<ApprovalCenter />} />
            <Route path="/donation" element={<DonationProcess />} />
            <Route path="/testing" element={<BloodTesting />} />
            <Route path="/inventory" element={<InventoryManagement />} />
            <Route path="/issuing" element={<BloodIssuing />} />
            <Route path="/coldchain" element={<ColdChainMonitor />} />
            <Route path="/statistics" element={<StatisticsReport />} />
            <Route path="/notifications" element={<NotificationCenter />} />
            <Route path="/monitor" element={<MonitorScreen />} />
          </Routes>
        </Content>
      </Layout>
    </Layout>
  );
};

export default App;
