export type BloodType = 'A' | 'B' | 'AB' | 'O';
export type RhFactor = '+' | '-';
export type BloodComponentType = '全血' | '红细胞' | '血浆' | '血小板' | '冷沉淀';
export type StorageType = '冷藏' | '深低温';
export type DonationStatus = '待初筛' | '初筛中' | '采血中' | '留样' | '待检测' | '检测合格' | '检测不合格' | '已报废';
export type PlanStatus = '待审批' | '已批准' | '已拒绝' | '调整申请中' | '已执行';
export type OrderStatus = '待处理' | '已配血' | '已发放' | '已完成';
export type ApprovalStatus = '待审批' | '已批准' | '已拒绝';
export type InventoryStatus = '在库' | '已出库' | '已报废' | '调拨中';

export interface Donor {
  id: string;
  name: string;
  idCard: string;
  gender: '男' | '女';
  age: number;
  phone: string;
  address: string;
  bloodType: BloodType | null;
  rhFactor: RhFactor | null;
  lastDonationDate: string | null;
  donationCount: number;
  totalDonationAmount: number;
  healthStatus: '合格' | '不合格' | '待筛查';
  createTime: string;
  updateTime: string;
}

export interface HealthScreening {
  id: string;
  donorId: string;
  temperature: number;
  bloodPressureSystolic: number;
  bloodPressureDiastolic: number;
  pulse: number;
  hemoglobin: number;
  weight: number;
  height: number;
  hasInfectiousDisease: boolean;
  hasSurgeryRecently: boolean;
  hasVaccinationRecently: boolean;
  otherDiseases: string;
  screeningResult: '合格' | '不合格';
  screener: string;
  screeningTime: string;
}

export interface BloodPreliminaryTest {
  id: string;
  donorId: string;
  donationRecordId: string;
  bloodType: BloodType;
  rhFactor: RhFactor;
  hemoglobin: number;
  testResult: '合格' | '不合格';
  tester: string;
  testTime: string;
}

export interface DonationRecord {
  id: string;
  donorId: string;
  donationType: '全血' | '单采血小板';
  donationAmount: number;
  donationPointId: string;
  donationPointName: string;
  planId: string | null;
  status: DonationStatus;
  chairId: string | null;
  operatorId: string;
  operatorName: string;
  startTime: string | null;
  endTime: string | null;
  sampleId: string | null;
  createTime: string;
  updateTime: string;
}

export interface BloodTest {
  id: string;
  donationRecordId: string;
  sampleId: string;
  bloodType: BloodType;
  rhFactor: RhFactor;
  alt: number;
  hbsag: '阴性' | '阳性';
  antiHcv: '阴性' | '阳性';
  antiHiv: '阴性' | '阳性';
  antiSyphilis: '阴性' | '阳性';
  testResult: '合格' | '不合格';
  tester: string;
  testTime: string;
  remark: string;
}

export interface BloodComponent {
  id: string;
  donationRecordId: string;
  componentType: BloodComponentType;
  volume: number;
  bloodType: BloodType;
  rhFactor: RhFactor;
  productionDate: string;
  expiryDate: string;
  storageType: StorageType;
  storageLocation: string;
  status: InventoryStatus;
  batchNumber: string;
  separatorId: string | null;
  operatorName: string;
  createTime: string;
}

export interface DonationPoint {
  id: string;
  name: string;
  type: '固定献血点' | '流动献血车';
  address: string;
  lat: number;
  lng: number;
  chairCount: number;
  contactPerson: string;
  phone: string;
  status: '启用' | '停用';
}

export interface Staff {
  id: string;
  name: string;
  role: '主任' | '医生' | '护士' | '检验师' | '采血员' | '库管员';
  skills: string[];
  phone: string;
  status: '在岗' | '休假' | '离职';
}

export interface Equipment {
  id: string;
  name: string;
  type: '采血椅' | '分离机' | '冷藏箱' | '深低温冰箱';
  model: string;
  status: '正常' | '维护中' | '故障';
  location: string;
}

export interface ClinicalDemand {
  id: string;
  date: string;
  department: string;
  bloodType: BloodType;
  rhFactor: RhFactor;
  componentType: BloodComponentType;
  amount: number;
  urgency: '常规' | '紧急';
  status: '未满足' | '部分满足' | '已满足';
  createTime: string;
}

export interface CollectionPlan {
  id: string;
  planDate: string;
  targetAmount: number;
  status: PlanStatus;
  createTime: string;
  createBy: string;
  approvalTime: string | null;
  approvalBy: string | null;
  approvalRemark: string | null;
}

export interface PlanItem {
  id: string;
  planId: string;
  donationPointId: string;
  donationPointName: string;
  targetAmount: number;
  startTime: string;
  endTime: string;
  staffIds: string[];
  equipmentIds: string[];
  donorIds: string[];
}

export interface RoutePlan {
  id: string;
  planId: string;
  vehicleId: string;
  vehicleName: string;
  driver: string;
  waypoints: {
    pointId: string;
    pointName: string;
    arrivalTime: string;
    departureTime: string;
  }[];
}

export interface AdjustmentRequest {
  id: string;
  planId: string;
  requestBy: string;
  requestTime: string;
  reason: string;
  originalPlan: any;
  adjustedPlan: any;
  status: ApprovalStatus;
  approvalBy: string | null;
  approvalTime: string | null;
  approvalRemark: string | null;
}

export interface Inventory {
  id: string;
  componentId: string;
  componentType: BloodComponentType;
  bloodType: BloodType;
  rhFactor: RhFactor;
  volume: number;
  storageType: StorageType;
  storageLocation: string;
  productionDate: string;
  expiryDate: string;
  status: InventoryStatus;
  batchNumber: string;
  inTime: string;
  outTime: string | null;
  temperatureLogs: {
    time: string;
    temperature: number;
  }[];
}

export interface BloodIssue {
  id: string;
  issueNumber: string;
  clinicalDemandId: string | null;
  department: string;
  recipientName: string;
  recipientBloodType: BloodType;
  recipientRhFactor: RhFactor;
  crossMatchingResult: '相合' | '不相合';
  components: {
    componentId: string;
    componentType: BloodComponentType;
    bloodType: BloodType;
    rhFactor: RhFactor;
    volume: number;
    batchNumber: string;
  }[];
  totalVolume: number;
  status: OrderStatus;
  applicant: string;
  reviewer: string | null;
  issuer: string | null;
  applyTime: string;
  reviewTime: string | null;
  issueTime: string | null;
}

export interface ColdChainVehicle {
  id: string;
  plateNumber: string;
  driver: string;
  phone: string;
  currentTemperature: number;
  targetTemperature: number;
  temperatureThreshold: { min: number; max: number };
  status: '空闲' | '运输中' | '维护中';
  currentLocation: { lat: number; lng: number } | null;
  currentTaskId: string | null;
  temperatureLogs: {
    time: string;
    temperature: number;
    location: { lat: number; lng: number };
  }[];
}

export interface TransportationTask {
  id: string;
  vehicleId: string;
  issueIds: string[];
  origin: string;
  destination: string;
  departTime: string | null;
  arriveTime: string | null;
  status: '待出发' | '运输中' | '已送达' | '异常';
  temperatureAlerts: {
    time: string;
    temperature: number;
    message: string;
    handled: boolean;
  }[];
}

export interface InventoryWarning {
  id: string;
  type: '低库存' | '近效期' | '温度异常';
  bloodType: BloodType;
  componentType: BloodComponentType;
  currentAmount: number;
  threshold: number;
  message: string;
  status: '未处理' | '处理中' | '已处理';
  createTime: string;
  handleTime: string | null;
  handleBy: string | null;
}

export interface StatisticsData {
  dateRange: [string, string];
  byBloodType: {
    bloodType: BloodType;
    collected: number;
    issued: number;
    discarded: number;
  }[];
  byDepartment: {
    department: string;
    issued: number;
    satisfactionRate: number;
  }[];
  byComponentType: {
    componentType: BloodComponentType;
    collected: number;
    issued: number;
  }[];
  summary: {
    totalCollected: number;
    totalIssued: number;
    totalDiscarded: number;
    discardRate: number;
    satisfactionRate: number;
  };
}

export type NotificationType = '检测不合格' | '检测合格' | '库存预警' | '计划审批' | '系统通知' | '献血邀请';

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  content: string;
  recipientType: '献血者' | '员工' | '全体';
  recipientId: string | null;
  recipientName: string | null;
  relatedRecordId: string | null;
  isRead: boolean;
  readTime: string | null;
  createTime: string;
  priority: '低' | '中' | '高';
}
