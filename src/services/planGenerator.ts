import dayjs from 'dayjs';
import { dbService } from './database';
import type {
  BloodType,
  BloodComponentType,
  CollectionPlan,
  PlanItem,
  DonationPoint,
  Staff,
  Inventory,
  ClinicalDemand,
} from '../types';

const SAFETY_STOCK = {
  '全血': 2000,
  '红细胞': 3000,
  '血浆': 4000,
  '血小板': 800,
  '冷沉淀': 500,
};

const DAILY_DEMAND_BASE = {
  'A': 1200,
  'B': 1000,
  'AB': 400,
  'O': 1400,
};

export class PlanGeneratorService {
  static async generateCollectionPlan(targetDate: string): Promise<{
    plan: Omit<CollectionPlan, 'id' | 'createTime'>;
    items: Omit<PlanItem, 'id' | 'planId'>[];
  }> {
    const donationPoints = dbService.getDonationPoints().filter(p => p.status === '启用');
    const staff = dbService.getStaff().filter(s => s.status === '在岗');
    const inventories = dbService.getInventories().filter(i => i.status === '在库');
    const demands = dbService.getClinicalDemands().filter(d => d.status !== '已满足');

    const inventoryByType = this.calculateInventoryByType(inventories);
    const demandByType = this.calculateProjectedDemand(targetDate, demands, inventories);
    const requiredCollection = this.calculateRequiredCollection(inventoryByType, demandByType);
    
    const totalTarget = Object.values(requiredCollection).reduce((sum, v) => sum + v, 0);
    
    const activePoints = donationPoints.filter(p => p.status === '启用');
    const items: Omit<PlanItem, 'id' | 'planId'>[] = [];
    
    const fixedPoints = activePoints.filter(p => p.type === '固定献血点');
    const mobilePoints = activePoints.filter(p => p.type === '流动献血车');

    const sortedPoints = this.sortPointsByDemand(fixedPoints, requiredCollection);
    
    let remainingTarget = totalTarget;
    const availableStaff = staff.filter(s => s.skills.includes('采血') || s.skills.includes('健康筛查'));
    let staffIndex = 0;

    for (const point of sortedPoints) {
      if (remainingTarget <= 0) break;
      
      const pointTarget = Math.min(
        remainingTarget,
        point.chairCount * 50,
        Math.floor(remainingTarget / sortedPoints.length) + 200
      );
      
      const assignedStaff: string[] = [];
      const staffNeeded = Math.min(Math.ceil(pointTarget / 100) + 1, 4);
      for (let i = 0; i < staffNeeded && staffIndex < availableStaff.length; i++) {
        assignedStaff.push(availableStaff[staffIndex].id);
        staffIndex++;
      }

      items.push({
        donationPointId: point.id,
        donationPointName: point.name,
        targetAmount: pointTarget,
        startTime: dayjs(targetDate).hour(8).minute(0).format('YYYY-MM-DD HH:mm:ss'),
        endTime: dayjs(targetDate).hour(17).minute(0).format('YYYY-MM-DD HH:mm:ss'),
        staffIds: assignedStaff,
        equipmentIds: [],
        donorIds: [],
      });

      remainingTarget -= pointTarget;
    }

    if (remainingTarget > 0 && mobilePoints.length > 0) {
      const highDemandAreas = this.identifyHighDemandAreas(requiredCollection);
      for (const mobile of mobilePoints) {
        if (remainingTarget <= 0) break;
        const mobileTarget = Math.min(remainingTarget, 200);
        items.push({
          donationPointId: mobile.id,
          donationPointName: mobile.name,
          targetAmount: mobileTarget,
          startTime: dayjs(targetDate).hour(9).minute(0).format('YYYY-MM-DD HH:mm:ss'),
          endTime: dayjs(targetDate).hour(16).minute(0).format('YYYY-MM-DD HH:mm:ss'),
          staffIds: [],
          equipmentIds: [],
          donorIds: [],
        });
        remainingTarget -= mobileTarget;
      }
    }

    return {
      plan: {
        planDate: targetDate,
        targetAmount: totalTarget - remainingTarget,
        status: '待审批',
        createBy: '系统自动生成',
        approvalTime: null,
        approvalBy: null,
        approvalRemark: null,
      },
      items,
    };
  }

  private static calculateInventoryByType(inventories: Inventory[]): Record<BloodType, Record<BloodComponentType, number>> {
    const result: Record<string, Record<string, number>> = {};
    
    for (const inv of inventories) {
      if (!result[inv.bloodType]) {
        result[inv.bloodType] = { '全血': 0, '红细胞': 0, '血浆': 0, '血小板': 0, '冷沉淀': 0 };
      }
      const daysToExpiry = dayjs(inv.expiryDate).diff(dayjs(), 'day');
      if (daysToExpiry > 3) {
        result[inv.bloodType][inv.componentType] = (result[inv.bloodType][inv.componentType] || 0) + inv.volume;
      }
    }

    return result as Record<BloodType, Record<BloodComponentType, number>>;
  }

  private static calculateProjectedDemand(
    targetDate: string,
    pendingDemands: ClinicalDemand[],
    inventories: Inventory[]
  ): Record<BloodType, number> {
    const demand: Record<BloodType, number> = { 'A': 0, 'B': 0, 'AB': 0, 'O': 0 };
    
    Object.keys(DAILY_DEMAND_BASE).forEach(bt => {
      demand[bt as BloodType] = DAILY_DEMAND_BASE[bt as BloodType] * 3;
    });

    for (const d of pendingDemands) {
      if (d.status !== '已满足') {
        demand[d.bloodType] += d.amount;
      }
    }

    const emergencyBuffer = 1.2;
    Object.keys(demand).forEach(bt => {
      demand[bt as BloodType] = Math.ceil(demand[bt as BloodType] * emergencyBuffer);
    });

    return demand;
  }

  private static calculateRequiredCollection(
    inventory: Record<BloodType, Record<BloodComponentType, number>>,
    demand: Record<BloodType, number>
  ): Record<BloodType, number> {
    const required: Record<BloodType, number> = { 'A': 0, 'B': 0, 'AB': 0, 'O': 0 };

    for (const bt of ['A', 'B', 'AB', 'O'] as BloodType[]) {
      const totalInventory = Object.values(inventory[bt] || {}).reduce((sum, v) => sum + v, 0);
      const safetyStock = Object.values(SAFETY_STOCK).reduce((sum, v) => sum + v, 0) / 4;
      
      const deficit = demand[bt] + safetyStock - totalInventory;
      if (deficit > 0) {
        required[bt] = Math.ceil(deficit * 1.1);
      }
    }

    const minDailyCollection = 2000;
    const totalRequired = Object.values(required).reduce((sum, v) => sum + v, 0);
    if (totalRequired < minDailyCollection) {
      const factor = minDailyCollection / totalRequired;
      Object.keys(required).forEach(bt => {
        required[bt as BloodType] = Math.ceil(required[bt as BloodType] * factor);
      });
    }

    return required;
  }

  private static sortPointsByDemand(
    points: DonationPoint[],
    required: Record<BloodType, number>
  ): DonationPoint[] {
    return [...points].sort((a, b) => {
      const priorityA = a.chairCount * 10 + (a.type === '固定献血点' ? 50 : 0);
      const priorityB = b.chairCount * 10 + (b.type === '固定献血点' ? 50 : 0);
      return priorityB - priorityA;
    });
  }

  private static identifyHighDemandAreas(required: Record<BloodType, number>): string[] {
    return Object.entries(required)
      .filter(([, amount]) => amount > 500)
      .map(([bt]) => bt + '型需求区域');
  }

  static checkLowStockWarnings(): { bloodType: BloodType; componentType: BloodComponentType; current: number; threshold: number }[] {
    const inventories = dbService.getInventories().filter(i => i.status === '在库');
    const warnings: { bloodType: BloodType; componentType: BloodComponentType; current: number; threshold: number }[] = [];

    const grouped: Record<string, number> = {};
    for (const inv of inventories) {
      const key = `${inv.bloodType}-${inv.componentType}`;
      grouped[key] = (grouped[key] || 0) + inv.volume;
    }

    for (const bt of ['A', 'B', 'AB', 'O'] as BloodType[]) {
      for (const ct of ['全血', '红细胞', '血浆', '血小板', '冷沉淀'] as BloodComponentType[]) {
        const key = `${bt}-${ct}`;
        const current = grouped[key] || 0;
        const threshold = Math.floor(SAFETY_STOCK[ct] / 4);
        if (current < threshold) {
          warnings.push({ bloodType: bt, componentType: ct, current, threshold });
        }
      }
    }

    return warnings;
  }
}
