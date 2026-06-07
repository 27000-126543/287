import { v4 as uuidv4 } from 'uuid';
import dayjs from 'dayjs';
import type {
  Donor,
  HealthScreening,
  DonationRecord,
  BloodTest,
  BloodComponent,
  DonationPoint,
  Staff,
  Equipment,
  ClinicalDemand,
  CollectionPlan,
  PlanItem,
  Inventory,
  BloodIssue,
  ColdChainVehicle,
  TransportationTask,
  InventoryWarning,
  Notification,
  NotificationType,
} from '../types';

const STORAGE_KEY = 'blood_bank_database';

interface Database {
  donors: Donor[];
  healthScreenings: HealthScreening[];
  donationRecords: DonationRecord[];
  bloodTests: BloodTest[];
  bloodComponents: BloodComponent[];
  donationPoints: DonationPoint[];
  staff: Staff[];
  equipment: Equipment[];
  clinicalDemands: ClinicalDemand[];
  collectionPlans: CollectionPlan[];
  planItems: PlanItem[];
  inventories: Inventory[];
  bloodIssues: BloodIssue[];
  coldChainVehicles: ColdChainVehicle[];
  transportationTasks: TransportationTask[];
  inventoryWarnings: InventoryWarning[];
  notifications: Notification[];
}

const defaultDatabase: Database = {
  donors: [],
  healthScreenings: [],
  donationRecords: [],
  bloodTests: [],
  bloodComponents: [],
  donationPoints: [],
  staff: [],
  equipment: [],
  clinicalDemands: [],
  collectionPlans: [],
  planItems: [],
  inventories: [],
  bloodIssues: [],
  coldChainVehicles: [],
  transportationTasks: [],
  inventoryWarnings: [],
  notifications: [],
};

export class DatabaseService {
  private static instance: DatabaseService;
  private db: Database;

  private constructor() {
    this.db = this.loadFromStorage();
    if (this.db.donationPoints.length === 0) {
      this.initializeMockData();
    }
  }

  static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }

  private loadFromStorage(): Database {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (data) {
        return JSON.parse(data);
      }
    } catch (e) {
      console.error('加载数据库失败', e);
    }
    return { ...defaultDatabase };
  }

  private saveToStorage(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.db));
    } catch (e) {
      console.error('保存数据库失败', e);
    }
  }

  private initializeMockData(): void {
    this.db.donationPoints = [
      { id: uuidv4(), name: '市中心献血屋', type: '固定献血点', address: '市中心广场东侧', lat: 39.9042, lng: 116.4074, chairCount: 8, contactPerson: '张主任', phone: '13800138001', status: '启用' },
      { id: uuidv4(), name: '东区献血点', type: '固定献血点', address: '东区商业中心', lat: 39.9142, lng: 116.4274, chairCount: 6, contactPerson: '李主任', phone: '13800138002', status: '启用' },
      { id: uuidv4(), name: '西区献血点', type: '固定献血点', address: '西区医院门口', lat: 39.8942, lng: 116.3874, chairCount: 5, contactPerson: '王主任', phone: '13800138003', status: '启用' },
      { id: uuidv4(), name: '流动献血车1号', type: '流动献血车', address: '大学城区域', lat: 39.9242, lng: 116.4474, chairCount: 4, contactPerson: '赵队长', phone: '13800138004', status: '启用' },
      { id: uuidv4(), name: '流动献血车2号', type: '流动献血车', address: '工业园区', lat: 39.8842, lng: 116.3674, chairCount: 4, contactPerson: '钱队长', phone: '13800138005', status: '启用' },
    ];

    this.db.staff = [
      { id: uuidv4(), name: '王主任', role: '主任', skills: ['审批', '管理', '采血'], phone: '13900139001', status: '在岗' },
      { id: uuidv4(), name: '李医生', role: '医生', skills: ['健康筛查', '采血'], phone: '13900139002', status: '在岗' },
      { id: uuidv4(), name: '张护士', role: '护士', skills: ['采血', '护理'], phone: '13900139003', status: '在岗' },
      { id: uuidv4(), name: '刘护士', role: '护士', skills: ['采血', '护理'], phone: '13900139004', status: '在岗' },
      { id: uuidv4(), name: '陈检验师', role: '检验师', skills: ['血型检测', '生化检测'], phone: '13900139005', status: '在岗' },
      { id: uuidv4(), name: '赵检验师', role: '检验师', skills: ['血型检测', '免疫检测'], phone: '13900139006', status: '在岗' },
      { id: uuidv4(), name: '孙库管', role: '库管员', skills: ['库存管理', '出库审核'], phone: '13900139007', status: '在岗' },
      { id: uuidv4(), name: '周采血员', role: '采血员', skills: ['采血'], phone: '13900139008', status: '在岗' },
    ];

    this.db.equipment = [
      { id: uuidv4(), name: '采血椅01', type: '采血椅', model: 'BC-Y2023', status: '正常', location: '市中心献血屋' },
      { id: uuidv4(), name: '采血椅02', type: '采血椅', model: 'BC-Y2023', status: '正常', location: '市中心献血屋' },
      { id: uuidv4(), name: '采血椅03', type: '采血椅', model: 'BC-Y2023', status: '正常', location: '市中心献血屋' },
      { id: uuidv4(), name: '分离机01', type: '分离机', model: 'COBE Spectra', status: '正常', location: '成分科' },
      { id: uuidv4(), name: '分离机02', type: '分离机', model: 'COBE Spectra', status: '正常', location: '成分科' },
      { id: uuidv4(), name: '冷藏箱A区', type: '冷藏箱', model: '海尔 HYC-310', status: '正常', location: '血库A区' },
      { id: uuidv4(), name: '冷藏箱B区', type: '冷藏箱', model: '海尔 HYC-310', status: '正常', location: '血库B区' },
      { id: uuidv4(), name: '深低温冰箱1号', type: '深低温冰箱', model: '海尔 DW-86L', status: '正常', location: '血库C区' },
    ];

    this.db.coldChainVehicles = [
      { id: uuidv4(), plateNumber: '京A·12345', driver: '吴师傅', phone: '13700137001', currentTemperature: 4.2, targetTemperature: 4, temperatureThreshold: { min: 2, max: 6 }, status: '空闲', currentLocation: { lat: 39.9042, lng: 116.4074 }, currentTaskId: null, temperatureLogs: [] },
      { id: uuidv4(), plateNumber: '京A·67890', driver: '郑师傅', phone: '13700137002', currentTemperature: 4.0, targetTemperature: 4, temperatureThreshold: { min: 2, max: 6 }, status: '运输中', currentLocation: { lat: 39.9142, lng: 116.4174 }, currentTaskId: null, temperatureLogs: [] },
    ];

    const bloodTypes = ['A', 'B', 'AB', 'O'] as const;
    const names = ['张三', '李四', '王五', '赵六', '钱七', '孙八', '周九', '吴十', '郑十一', '冯十二'];
    for (let i = 0; i < 30; i++) {
      const bt = bloodTypes[i % 4];
      this.db.donors.push({
        id: uuidv4(),
        name: names[i % names.length] + (i > 9 ? i : ''),
        idCard: '110101199' + (i % 10) + '0101' + String(1000 + i).slice(-4),
        gender: i % 2 === 0 ? '男' : '女',
        age: 20 + (i % 30),
        phone: '136' + String(10000000 + i).slice(-8),
        address: '北京市某区某街道' + i + '号',
        bloodType: bt,
        rhFactor: '+',
        lastDonationDate: i < 20 ? dayjs().subtract(i % 6, 'month').format('YYYY-MM-DD') : null,
        donationCount: Math.floor(Math.random() * 10),
        totalDonationAmount: Math.floor(Math.random() * 5000),
        healthStatus: '合格',
        createTime: dayjs().subtract(365 + i, 'day').format('YYYY-MM-DD HH:mm:ss'),
        updateTime: dayjs().subtract(i, 'day').format('YYYY-MM-DD HH:mm:ss'),
      });
    }

    for (let i = 0; i < 50; i++) {
      const donor = this.db.donors[i % 30];
      const donationDate = dayjs().subtract(i, 'day');
      const record: DonationRecord = {
        id: uuidv4(),
        donorId: donor.id,
        donationType: i % 5 === 0 ? '单采血小板' : '全血',
        donationAmount: i % 5 === 0 ? 200 : 400,
        donationPointId: this.db.donationPoints[i % 5].id,
        donationPointName: this.db.donationPoints[i % 5].name,
        planId: null,
        status: i < 40 ? '检测合格' : (i < 45 ? '待检测' : '采血中'),
        chairId: null,
        operatorId: this.db.staff[2 + (i % 4)].id,
        operatorName: this.db.staff[2 + (i % 4)].name,
        startTime: donationDate.format('YYYY-MM-DD HH:mm:ss'),
        endTime: donationDate.add(20, 'minute').format('YYYY-MM-DD HH:mm:ss'),
        sampleId: 'SAMPLE' + String(10000 + i),
        createTime: donationDate.format('YYYY-MM-DD HH:mm:ss'),
        updateTime: donationDate.format('YYYY-MM-DD HH:mm:ss'),
      };
      this.db.donationRecords.push(record);

      if (i < 45) {
        this.db.bloodTests.push({
          id: uuidv4(),
          donationRecordId: record.id,
          sampleId: record.sampleId!,
          bloodType: donor.bloodType!,
          rhFactor: donor.rhFactor!,
          alt: 20 + Math.random() * 30,
          hbsag: i % 20 === 0 ? '阳性' : '阴性',
          antiHcv: '阴性',
          antiHiv: '阴性',
          antiSyphilis: '阴性',
          testResult: i % 20 === 0 ? '不合格' : '合格',
          tester: this.db.staff[4 + (i % 2)].name,
          testTime: donationDate.add(2, 'hour').format('YYYY-MM-DD HH:mm:ss'),
          remark: i % 20 === 0 ? '乙肝表面抗原阳性' : '',
        });
      }

      if (i < 40 && i % 20 !== 0) {
        const expDate = donationDate.add(35, 'day');
        const component: BloodComponent = {
          id: uuidv4(),
          donationRecordId: record.id,
          componentType: i % 4 === 0 ? '红细胞' : (i % 4 === 1 ? '血浆' : (i % 4 === 2 ? '血小板' : '全血')),
          volume: record.donationAmount,
          bloodType: donor.bloodType!,
          rhFactor: donor.rhFactor!,
          productionDate: donationDate.format('YYYY-MM-DD'),
          expiryDate: expDate.format('YYYY-MM-DD'),
          storageType: i % 4 === 1 || i % 4 === 2 ? '深低温' : '冷藏',
          storageLocation: 'A区-' + String.fromCharCode(65 + (i % 5)) + '-' + (i % 20),
          status: i < 30 ? '在库' : '已出库',
          batchNumber: 'BATCH' + String(1000 + i),
          separatorId: i % 4 !== 3 ? this.db.equipment[3 + (i % 2)].id : null,
          operatorName: this.db.staff[6].name,
          createTime: donationDate.add(4, 'hour').format('YYYY-MM-DD HH:mm:ss'),
        };
        this.db.bloodComponents.push(component);

        if (i < 35) {
          this.db.inventories.push({
            id: uuidv4(),
            componentId: component.id,
            componentType: component.componentType,
            bloodType: component.bloodType,
            rhFactor: component.rhFactor,
            volume: component.volume,
            storageType: component.storageType,
            storageLocation: component.storageLocation,
            productionDate: component.productionDate,
            expiryDate: component.expiryDate,
            status: i < 25 ? '在库' : '已出库',
            batchNumber: component.batchNumber,
            inTime: component.createTime,
            outTime: i >= 25 ? donationDate.add(5 + (i % 10), 'day').format('YYYY-MM-DD HH:mm:ss') : null,
            temperatureLogs: [],
          });
        }
      }
    }

    const departments = ['内科', '外科', '妇产科', '儿科', '急诊科', '骨科', 'ICU'];
    for (let i = 0; i < 30; i++) {
      const demandDate = dayjs().subtract(i, 'day');
      this.db.clinicalDemands.push({
        id: uuidv4(),
        date: demandDate.format('YYYY-MM-DD'),
        department: departments[i % departments.length],
        bloodType: bloodTypes[i % 4],
        rhFactor: '+',
        componentType: i % 4 === 0 ? '红细胞' : (i % 4 === 1 ? '血浆' : (i % 4 === 2 ? '血小板' : '全血')),
        amount: (1 + Math.floor(Math.random() * 5)) * 100,
        urgency: i % 7 === 0 ? '紧急' : '常规',
        status: i < 25 ? '已满足' : (i < 28 ? '部分满足' : '未满足'),
        createTime: demandDate.format('YYYY-MM-DD HH:mm:ss'),
      });
    }

    for (let i = 0; i < 20; i++) {
      const issueDate = dayjs().subtract(i, 'day');
      const bt = bloodTypes[i % 4];
      this.db.bloodIssues.push({
        id: uuidv4(),
        issueNumber: 'ISSUE' + String(20240000 + i),
        clinicalDemandId: null,
        department: departments[i % departments.length],
        recipientName: '患者' + i,
        recipientBloodType: bt,
        recipientRhFactor: '+',
        crossMatchingResult: '相合',
        components: [
          {
            componentId: uuidv4(),
            componentType: i % 4 === 0 ? '红细胞' : '血浆',
            bloodType: bt,
            rhFactor: '+',
            volume: 200,
            batchNumber: 'BATCH' + String(1000 + i),
          },
        ],
        totalVolume: 200,
        status: i < 18 ? '已发放' : (i < 20 ? '已配血' : '待处理'),
        applicant: '医生' + i,
        reviewer: this.db.staff[0].name,
        issuer: this.db.staff[6].name,
        applyTime: issueDate.format('YYYY-MM-DD HH:mm:ss'),
        reviewTime: issueDate.add(10, 'minute').format('YYYY-MM-DD HH:mm:ss'),
        issueTime: issueDate.add(30, 'minute').format('YYYY-MM-DD HH:mm:ss'),
      });
    }

    this.db.inventoryWarnings = [
      { id: uuidv4(), type: '低库存', bloodType: 'AB', componentType: '血小板', currentAmount: 200, threshold: 500, message: 'AB型血小板库存低于安全线', status: '未处理', createTime: dayjs().subtract(1, 'hour').format('YYYY-MM-DD HH:mm:ss'), handleTime: null, handleBy: null },
      { id: uuidv4(), type: '近效期', bloodType: 'O', componentType: '红细胞', currentAmount: 800, threshold: 7, message: 'O型红细胞7天内即将过期', status: '处理中', createTime: dayjs().subtract(3, 'hour').format('YYYY-MM-DD HH:mm:ss'), handleTime: null, handleBy: null },
    ];

    this.saveToStorage();
  }

  resetDatabase(): void {
    this.db = { ...defaultDatabase };
    this.initializeMockData();
  }

  getDonors(): Donor[] { return [...this.db.donors]; }
  getDonorById(id: string): Donor | undefined { return this.db.donors.find(d => d.id === id); }
  addDonor(donor: Omit<Donor, 'id' | 'createTime' | 'updateTime' | 'donationCount' | 'totalDonationAmount'>): Donor {
    const newDonor: Donor = {
      ...donor,
      id: uuidv4(),
      donationCount: 0,
      totalDonationAmount: 0,
      createTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    };
    this.db.donors.push(newDonor);
    this.saveToStorage();
    return newDonor;
  }
  updateDonor(id: string, data: Partial<Donor>): Donor | undefined {
    const index = this.db.donors.findIndex(d => d.id === id);
    if (index !== -1) {
      this.db.donors[index] = { ...this.db.donors[index], ...data, updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss') };
      this.saveToStorage();
      return this.db.donors[index];
    }
    return undefined;
  }

  getHealthScreenings(): HealthScreening[] { return [...this.db.healthScreenings]; }
  addHealthScreening(screening: Omit<HealthScreening, 'id'>): HealthScreening {
    const newScreening = { ...screening, id: uuidv4() };
    this.db.healthScreenings.push(newScreening);
    this.saveToStorage();
    return newScreening;
  }

  getDonationRecords(): DonationRecord[] { return [...this.db.donationRecords]; }
  getDonationRecordById(id: string): DonationRecord | undefined { return this.db.donationRecords.find(d => d.id === id); }
  addDonationRecord(record: Omit<DonationRecord, 'id' | 'createTime' | 'updateTime'>): DonationRecord {
    const newRecord: DonationRecord = {
      ...record,
      id: uuidv4(),
      createTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    };
    this.db.donationRecords.push(newRecord);
    this.saveToStorage();
    return newRecord;
  }
  updateDonationRecord(id: string, data: Partial<DonationRecord>): DonationRecord | undefined {
    const index = this.db.donationRecords.findIndex(d => d.id === id);
    if (index !== -1) {
      this.db.donationRecords[index] = { ...this.db.donationRecords[index], ...data, updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss') };
      this.saveToStorage();
      return this.db.donationRecords[index];
    }
    return undefined;
  }

  getBloodTests(): BloodTest[] { return [...this.db.bloodTests]; }
  addBloodTest(test: Omit<BloodTest, 'id'>): BloodTest {
    const newTest = { ...test, id: uuidv4() };
    this.db.bloodTests.push(newTest);
    this.saveToStorage();
    return newTest;
  }

  getBloodComponents(): BloodComponent[] { return [...this.db.bloodComponents]; }
  addBloodComponent(component: Omit<BloodComponent, 'id' | 'createTime'>): BloodComponent {
    const newComponent: BloodComponent = {
      ...component,
      id: uuidv4(),
      createTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    };
    this.db.bloodComponents.push(newComponent);
    this.saveToStorage();
    return newComponent;
  }

  getDonationPoints(): DonationPoint[] { return [...this.db.donationPoints]; }
  getStaff(): Staff[] { return [...this.db.staff]; }
  getEquipment(): Equipment[] { return [...this.db.equipment]; }

  getClinicalDemands(): ClinicalDemand[] { return [...this.db.clinicalDemands]; }
  addClinicalDemand(demand: Omit<ClinicalDemand, 'id' | 'createTime' | 'status'>): ClinicalDemand {
    const newDemand: ClinicalDemand = {
      ...demand,
      id: uuidv4(),
      status: '未满足',
      createTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    };
    this.db.clinicalDemands.push(newDemand);
    this.saveToStorage();
    return newDemand;
  }

  getCollectionPlans(): CollectionPlan[] { return [...this.db.collectionPlans]; }
  getPlanItems(): PlanItem[] { return [...this.db.planItems]; }
  addCollectionPlan(plan: Omit<CollectionPlan, 'id' | 'createTime'>, items: Omit<PlanItem, 'id' | 'planId'>[]): { plan: CollectionPlan; items: PlanItem[] } {
    const newPlan: CollectionPlan = {
      ...plan,
      id: uuidv4(),
      createTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    };
    this.db.collectionPlans.push(newPlan);
    
    const newItems: PlanItem[] = items.map(item => ({
      ...item,
      id: uuidv4(),
      planId: newPlan.id,
    }));
    this.db.planItems.push(...newItems);
    
    this.saveToStorage();
    return { plan: newPlan, items: newItems };
  }
  updateCollectionPlan(id: string, data: Partial<CollectionPlan>): CollectionPlan | undefined {
    const index = this.db.collectionPlans.findIndex(p => p.id === id);
    if (index !== -1) {
      this.db.collectionPlans[index] = { ...this.db.collectionPlans[index], ...data };
      this.saveToStorage();
      return this.db.collectionPlans[index];
    }
    return undefined;
  }

  getInventories(): Inventory[] { return [...this.db.inventories]; }
  updateInventory(id: string, data: Partial<Inventory>): Inventory | undefined {
    const index = this.db.inventories.findIndex(i => i.id === id);
    if (index !== -1) {
      this.db.inventories[index] = { ...this.db.inventories[index], ...data };
      this.saveToStorage();
      return this.db.inventories[index];
    }
    return undefined;
  }

  getBloodIssues(): BloodIssue[] { return [...this.db.bloodIssues]; }
  addBloodIssue(issue: Omit<BloodIssue, 'id'>): BloodIssue {
    const newIssue = { ...issue, id: uuidv4() };
    this.db.bloodIssues.push(newIssue);
    this.saveToStorage();
    return newIssue;
  }
  updateBloodIssue(id: string, data: Partial<BloodIssue>): BloodIssue | undefined {
    const index = this.db.bloodIssues.findIndex(i => i.id === id);
    if (index !== -1) {
      this.db.bloodIssues[index] = { ...this.db.bloodIssues[index], ...data };
      this.saveToStorage();
      return this.db.bloodIssues[index];
    }
    return undefined;
  }

  getColdChainVehicles(): ColdChainVehicle[] { return [...this.db.coldChainVehicles]; }
  getTransportationTasks(): TransportationTask[] { return [...this.db.transportationTasks]; }
  getInventoryWarnings(): InventoryWarning[] { return [...this.db.inventoryWarnings]; }

  getNotifications(): Notification[] { 
    return [...this.db.notifications].sort((a, b) => dayjs(b.createTime).valueOf() - dayjs(a.createTime).valueOf());
  }
  
  getNotificationsByRecipient(recipientId: string): Notification[] {
    return this.db.notifications
      .filter(n => n.recipientId === recipientId || n.recipientType === '全体')
      .sort((a, b) => dayjs(b.createTime).valueOf() - dayjs(a.createTime).valueOf());
  }
  
  getUnreadNotificationCount(): number {
    return this.db.notifications.filter(n => !n.isRead).length;
  }
  
  addNotification(notification: Omit<Notification, 'id' | 'isRead' | 'readTime' | 'createTime'>): Notification {
    const newNotification: Notification = {
      ...notification,
      id: uuidv4(),
      isRead: false,
      readTime: null,
      createTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    };
    this.db.notifications.unshift(newNotification);
    this.saveToStorage();
    return newNotification;
  }
  
  markNotificationAsRead(id: string): boolean {
    const index = this.db.notifications.findIndex(n => n.id === id);
    if (index !== -1) {
      this.db.notifications[index].isRead = true;
      this.db.notifications[index].readTime = dayjs().format('YYYY-MM-DD HH:mm:ss');
      this.saveToStorage();
      return true;
    }
    return false;
  }
  
  markAllNotificationsAsRead(): void {
    this.db.notifications.forEach(n => {
      n.isRead = true;
      if (!n.readTime) {
        n.readTime = dayjs().format('YYYY-MM-DD HH:mm:ss');
      }
    });
    this.saveToStorage();
  }
  
  deleteNotification(id: string): boolean {
    const index = this.db.notifications.findIndex(n => n.id === id);
    if (index !== -1) {
      this.db.notifications.splice(index, 1);
      this.saveToStorage();
      return true;
    }
    return false;
  }
}

export const dbService = DatabaseService.getInstance();
