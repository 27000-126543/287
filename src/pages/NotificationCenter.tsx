import React, { useState, useEffect } from 'react';
import {
  Card,
  List,
  Tag,
  Button,
  Space,
  Tabs,
  Badge,
  Empty,
  Modal,
  message,
  Select,
  Input,
} from 'antd';
import {
  BellOutlined,
  CheckOutlined,
  DeleteOutlined,
  ReadOutlined,
  WarningOutlined,
  InfoCircleOutlined,
  CheckCircleOutlined,
  FileTextOutlined,
} from '@ant-design/icons';
import type { Notification, NotificationType } from '../types';
import { dbService } from '../services/database';
import dayjs from 'dayjs';

const { Search } = Input;

const NotificationCenter: React.FC = () => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [filterType, setFilterType] = useState<string>('');
  const [filterRead, setFilterRead] = useState<string>('all');
  const [searchText, setSearchText] = useState('');
  const [detailVisible, setDetailVisible] = useState(false);
  const [selectedNotification, setSelectedNotification] = useState<Notification | null>(null);

  useEffect(() => {
    loadNotifications();
  }, []);

  const loadNotifications = () => {
    setNotifications(dbService.getNotifications());
  };

  const filteredNotifications = notifications.filter(n => {
    if (filterType && n.type !== filterType) return false;
    if (filterRead === 'unread' && n.isRead) return false;
    if (filterRead === 'read' && !n.isRead) return false;
    if (searchText && !n.title.includes(searchText) && !n.content.includes(searchText)) return false;
    return true;
  });

  const getTypeIcon = (type: NotificationType) => {
    const icons: Record<NotificationType, React.ReactNode> = {
      '检测不合格': <WarningOutlined style={{ color: '#ff4d4f' }} />,
      '检测合格': <CheckCircleOutlined style={{ color: '#52c41a' }} />,
      '库存预警': <WarningOutlined style={{ color: '#faad14' }} />,
      '计划审批': <FileTextOutlined style={{ color: '#1890ff' }} />,
      '系统通知': <InfoCircleOutlined style={{ color: '#722ed1' }} />,
      '献血邀请': <BellOutlined style={{ color: '#eb2f96' }} />,
    };
    return icons[type] || <InfoCircleOutlined />;
  };

  const getTypeColor = (type: NotificationType) => {
    const colors: Record<NotificationType, string> = {
      '检测不合格': 'error',
      '检测合格': 'success',
      '库存预警': 'warning',
      '计划审批': 'processing',
      '系统通知': 'purple',
      '献血邀请': 'pink',
    };
    return colors[type] || 'default';
  };

  const getPriorityColor = (priority: string) => {
    const colors: Record<string, string> = {
      '高': '#ff4d4f',
      '中': '#faad14',
      '低': '#52c41a',
    };
    return colors[priority] || '#999';
  };

  const handleViewDetail = (notification: Notification) => {
    setSelectedNotification(notification);
    setDetailVisible(true);
    if (!notification.isRead) {
      dbService.markNotificationAsRead(notification.id);
      loadNotifications();
    }
  };

  const handleMarkAllAsRead = () => {
    Modal.confirm({
      title: '全部标记已读',
      content: '确定将所有通知标记为已读吗？',
      onOk: () => {
        dbService.markAllNotificationsAsRead();
        message.success('已全部标记为已读');
        loadNotifications();
      },
    });
  };

  const handleDelete = (id: string) => {
    Modal.confirm({
      title: '删除通知',
      content: '确定删除这条通知吗？',
      onOk: () => {
        dbService.deleteNotification(id);
        message.success('通知已删除');
        loadNotifications();
      },
    });
  };

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const tabItems = [
    {
      key: 'all',
      label: `全部通知 (${notifications.length})`,
      children: (
        <div>
          <div style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Search
              placeholder="搜索通知标题或内容"
              style={{ width: 250 }}
              allowClear
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
            <Select
              placeholder="通知类型"
              style={{ width: 150 }}
              allowClear
              value={filterType || undefined}
              onChange={setFilterType}
            >
              <Select.Option value="检测不合格">检测不合格</Select.Option>
              <Select.Option value="检测合格">检测合格</Select.Option>
              <Select.Option value="库存预警">库存预警</Select.Option>
              <Select.Option value="计划审批">计划审批</Select.Option>
              <Select.Option value="系统通知">系统通知</Select.Option>
              <Select.Option value="献血邀请">献血邀请</Select.Option>
            </Select>
            <Select
              placeholder="阅读状态"
              style={{ width: 120 }}
              value={filterRead}
              onChange={setFilterRead}
            >
              <Select.Option value="all">全部</Select.Option>
              <Select.Option value="unread">未读</Select.Option>
              <Select.Option value="read">已读</Select.Option>
            </Select>
            <Button type="primary" ghost icon={<ReadOutlined />} onClick={handleMarkAllAsRead}>
              全部已读
            </Button>
          </div>

          <List
            dataSource={filteredNotifications}
            locale={{ emptyText: <Empty description="暂无通知" /> }}
            renderItem={(item) => (
              <List.Item
                style={{
                  background: item.isRead ? '#fff' : '#f0f8ff',
                  padding: '12px 16px',
                  marginBottom: 8,
                  borderRadius: 8,
                  border: '1px solid #f0f0f0',
                }}
                actions={[
                  <Button
                    key="view"
                    type="link"
                    size="small"
                    onClick={() => handleViewDetail(item)}
                  >
                    查看详情
                  </Button>,
                  <Button
                    key="delete"
                    type="link"
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                    onClick={() => handleDelete(item.id)}
                  >
                    删除
                  </Button>,
                ]}
              >
                <List.Item.Meta
                  avatar={
                    <Badge dot={!item.isRead} offset={[-2, 2]}>
                      <div style={{ fontSize: 24 }}>{getTypeIcon(item.type)}</div>
                    </Badge>
                  }
                  title={
                    <Space>
                      {!item.isRead && <Badge status="processing" />}
                      <span style={{ fontWeight: item.isRead ? 'normal' : 'bold' }}>{item.title}</span>
                      <Tag color={getTypeColor(item.type)}>{item.type}</Tag>
                      <Tag color={getPriorityColor(item.priority)} style={{ border: 'none', background: 'transparent', padding: 0 }}>
                        ● {item.priority}优先级
                      </Tag>
                    </Space>
                  }
                  description={
                    <div>
                      <p style={{ color: '#666', marginBottom: 4 }}>
                        {item.content.length > 100 ? item.content.substring(0, 100) + '...' : item.content}
                      </p>
                      <Space split={<span style={{ color: '#d9d9d9' }}>|</span>}>
                        <span style={{ color: '#999', fontSize: 12 }}>
                          发送时间：{item.createTime}
                        </span>
                        {item.recipientName && (
                          <span style={{ color: '#999', fontSize: 12 }}>
                            接收人：{item.recipientName}
                          </span>
                        )}
                      </Space>
                    </div>
                  }
                />
              </List.Item>
            )}
          />
        </div>
      ),
    },
    {
      key: 'unread',
      label: (
        <span>
          未读通知
          {unreadCount > 0 && (
            <Badge count={unreadCount} style={{ marginLeft: 8 }} />
          )}
        </span>
      ),
      children: (
        <List
          dataSource={notifications.filter(n => !n.isRead)}
          locale={{ emptyText: <Empty description="暂无未读通知" /> }}
          renderItem={(item) => (
            <List.Item
              style={{
                background: '#f0f8ff',
                padding: '12px 16px',
                marginBottom: 8,
                borderRadius: 8,
                border: '1px solid #f0f0f0',
              }}
              actions={[
                <Button
                  key="read"
                  type="link"
                  size="small"
                  icon={<CheckOutlined />}
                  onClick={() => {
                    dbService.markNotificationAsRead(item.id);
                    loadNotifications();
                    message.success('已标记为已读');
                  }}
                >
                  标记已读
                </Button>,
                <Button
                  key="view"
                  type="link"
                  size="small"
                  onClick={() => handleViewDetail(item)}
                >
                  查看
                </Button>,
              ]}
            >
              <List.Item.Meta
                avatar={<div style={{ fontSize: 24 }}>{getTypeIcon(item.type)}</div>}
                title={
                  <Space>
                    <span style={{ fontWeight: 'bold' }}>{item.title}</span>
                    <Tag color={getTypeColor(item.type)}>{item.type}</Tag>
                  </Space>
                }
                description={
                  <div>
                    <p style={{ color: '#666', margin: 0 }}>{item.content}</p>
                    <p style={{ color: '#999', fontSize: 12, margin: '4px 0 0 0' }}>{item.createTime}</p>
                  </div>
                }
              />
            </List.Item>
          )}
        />
      ),
    },
  ];

  return (
    <div>
      <Card
        title={
          <Space>
            <BellOutlined />
            <span>消息通知中心</span>
            <Badge count={unreadCount} offset={[2, 0]}>
              <span style={{ fontSize: 12, color: '#999' }}>条未读</span>
            </Badge>
          </Space>
        }
      >
        <Tabs items={tabItems} />
      </Card>

      <Modal
        title="通知详情"
        open={detailVisible}
        onCancel={() => setDetailVisible(false)}
        onOk={() => setDetailVisible(false)}
        width={600}
        footer={[
          <Button key="close" onClick={() => setDetailVisible(false)}>关闭</Button>,
          selectedNotification && !selectedNotification.isRead && (
            <Button
              key="markRead"
              type="primary"
              icon={<CheckOutlined />}
              onClick={() => {
                if (selectedNotification) {
                  dbService.markNotificationAsRead(selectedNotification.id);
                  loadNotifications();
                  message.success('已标记为已读');
                }
                setDetailVisible(false);
              }}
            >
              标记已读
            </Button>
          ),
        ]}
      >
        {selectedNotification && (
          <div>
            <div style={{ marginBottom: 16 }}>
              <Space style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 32 }}>{getTypeIcon(selectedNotification.type)}</div>
                <div>
                  <h3 style={{ margin: 0 }}>{selectedNotification.title}</h3>
                  <Space>
                    <Tag color={getTypeColor(selectedNotification.type)}>{selectedNotification.type}</Tag>
                    <Tag color={getPriorityColor(selectedNotification.priority)}>
                      {selectedNotification.priority}优先级
                    </Tag>
                  </Space>
                </div>
              </Space>
            </div>

            <div style={{ background: '#f5f5f5', padding: 16, borderRadius: 8, marginBottom: 16 }}>
              <p style={{ margin: 0, lineHeight: 1.8, fontSize: 15 }}>{selectedNotification.content}</p>
            </div>

            <div style={{ borderTop: '1px solid #f0f0f0', paddingTop: 16 }}>
              <Space split={<span style={{ color: '#d9d9d9' }}>|</span>}>
                <span style={{ color: '#666' }}>发送时间：{selectedNotification.createTime}</span>
                {selectedNotification.recipientName && (
                  <span style={{ color: '#666' }}>接收人：{selectedNotification.recipientName}</span>
                )}
                {selectedNotification.readTime && (
                  <span style={{ color: '#666' }}>阅读时间：{selectedNotification.readTime}</span>
                )}
              </Space>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default NotificationCenter;
