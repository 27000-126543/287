import dayjs from 'dayjs';
import type { ColdChainVehicle } from '../types';

export interface TemperatureLog {
  time: string;
  temperature: number;
  location: { lat: number; lng: number };
}

export interface VehicleData {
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
  temperatureLogs: TemperatureLog[];
  temperatureAlerts: {
    id: string;
    time: string;
    temperature: number;
    message: string;
    handled: boolean;
  }[];
}

type Subscriber = (data: VehicleData[]) => void;

export class ColdChainSimulator {
  private static instance: ColdChainSimulator;
  private vehicles: VehicleData[] = [];
  private subscribers: Set<Subscriber> = new Set();
  private intervalId: NodeJS.Timeout | null = null;
  private isRunning = false;

  private constructor() {
    this.initializeVehicles();
  }

  static getInstance(): ColdChainSimulator {
    if (!ColdChainSimulator.instance) {
      ColdChainSimulator.instance = new ColdChainSimulator();
    }
    return ColdChainSimulator.instance;
  }

  private initializeVehicles() {
    this.vehicles = [
      {
        id: 'vehicle-001',
        plateNumber: '京A·12345',
        driver: '吴师傅',
        phone: '13700137001',
        currentTemperature: 4.2,
        targetTemperature: 4,
        temperatureThreshold: { min: 2, max: 6 },
        status: '运输中',
        currentLocation: { lat: 39.9042, lng: 116.4074 },
        currentTaskId: 'task-001',
        temperatureLogs: this.generateInitialLogs(39.9042, 116.4074),
        temperatureAlerts: [],
      },
      {
        id: 'vehicle-002',
        plateNumber: '京A·67890',
        driver: '郑师傅',
        phone: '13700137002',
        currentTemperature: 4.0,
        targetTemperature: 4,
        temperatureThreshold: { min: 2, max: 6 },
        status: '运输中',
        currentLocation: { lat: 39.9142, lng: 116.4174 },
        currentTaskId: 'task-002',
        temperatureLogs: this.generateInitialLogs(39.9142, 116.4174),
        temperatureAlerts: [],
      },
      {
        id: 'vehicle-003',
        plateNumber: '京A·11111',
        driver: '王师傅',
        phone: '13700137003',
        currentTemperature: -20.5,
        targetTemperature: -20,
        temperatureThreshold: { min: -25, max: -15 },
        status: '空闲',
        currentLocation: { lat: 39.9082, lng: 116.4124 },
        currentTaskId: null,
        temperatureLogs: this.generateInitialLogs(39.9082, 116.4124, -20, 2),
        temperatureAlerts: [],
      },
      {
        id: 'vehicle-004',
        plateNumber: '京A·22222',
        driver: '李师傅',
        phone: '13700137004',
        currentTemperature: 3.8,
        targetTemperature: 4,
        temperatureThreshold: { min: 2, max: 6 },
        status: '维护中',
        currentLocation: { lat: 39.8992, lng: 116.4024 },
        currentTaskId: null,
        temperatureLogs: this.generateInitialLogs(39.8992, 116.4024),
        temperatureAlerts: [],
      },
    ];
  }

  private generateInitialLogs(baseLat: number, baseLng: number, targetTemp = 4, range = 1): TemperatureLog[] {
    const logs: TemperatureLog[] = [];
    const now = dayjs();
    for (let i = 59; i >= 0; i--) {
      const fluctuation = (Math.random() - 0.5) * range;
      const latOffset = (Math.random() - 0.5) * 0.002;
      const lngOffset = (Math.random() - 0.5) * 0.002;
      logs.push({
        time: now.subtract(i, 'minute').format('YYYY-MM-DD HH:mm:ss'),
        temperature: Number((targetTemp + fluctuation).toFixed(1)),
        location: {
          lat: Number((baseLat + latOffset).toFixed(6)),
          lng: Number((baseLng + lngOffset).toFixed(6)),
        },
      });
    }
    return logs;
  }

  start(): void {
    if (this.isRunning) return;
    this.isRunning = true;
    this.intervalId = setInterval(() => this.updateData(), 3000);
    console.log('[ColdChainSimulator] 冷链模拟器已启动，数据每3秒更新一次');
  }

  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.isRunning = false;
    console.log('[ColdChainSimulator] 冷链模拟器已停止');
  }

  private updateData(): void {
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');

    this.vehicles = this.vehicles.map(vehicle => {
      const isInTransport = vehicle.status === '运输中';
      const range = isInTransport ? 0.8 : 0.3;
      const fluctuation = (Math.random() - 0.5) * range;
      
      let newTemp = vehicle.currentTemperature + fluctuation;
      
      if (isInTransport && Math.random() < 0.03) {
        const anomalyType = Math.random();
        if (anomalyType < 0.5) {
          newTemp = vehicle.temperatureThreshold.max + Math.random() * 3;
        } else {
          newTemp = vehicle.temperatureThreshold.min - Math.random() * 3;
        }
      }

      newTemp = Math.max(-30, Math.min(15, newTemp));
      newTemp = Number(newTemp.toFixed(1));

      let newLocation = vehicle.currentLocation;
      if (isInTransport && vehicle.currentLocation) {
        const latDelta = (Math.random() - 0.5) * 0.001;
        const lngDelta = (Math.random() - 0.5) * 0.001;
        newLocation = {
          lat: Number((vehicle.currentLocation.lat + latDelta).toFixed(6)),
          lng: Number((vehicle.currentLocation.lng + lngDelta).toFixed(6)),
        };
      }

      const newLog: TemperatureLog = {
        time: now,
        temperature: newTemp,
        location: newLocation || { lat: 39.9042, lng: 116.4074 },
      };

      const newLogs = [...vehicle.temperatureLogs, newLog].slice(-120);

      let newAlerts = [...vehicle.temperatureAlerts];
      const isAbnormal = newTemp < vehicle.temperatureThreshold.min || newTemp > vehicle.temperatureThreshold.max;
      
      if (isAbnormal && isInTransport) {
        const recentAlert = vehicle.temperatureAlerts.find(
          a => !a.handled && dayjs(a.time).isAfter(dayjs().subtract(1, 'minute'))
        );
        
        if (!recentAlert) {
          let message = '';
          if (newTemp > vehicle.temperatureThreshold.max) {
            message = `温度过高！当前温度 ${newTemp}°C，超过上限 ${vehicle.temperatureThreshold.max}°C`;
          } else {
            message = `温度过低！当前温度 ${newTemp}°C，低于下限 ${vehicle.temperatureThreshold.min}°C`;
          }
          
          newAlerts.push({
            id: 'alert-' + Date.now(),
            time: now,
            temperature: newTemp,
            message,
            handled: false,
          });
        }
      }

      return {
        ...vehicle,
        currentTemperature: newTemp,
        currentLocation: newLocation,
        temperatureLogs: newLogs,
        temperatureAlerts: newAlerts,
      };
    });

    this.notifySubscribers();
  }

  subscribe(subscriber: Subscriber): () => void {
    this.subscribers.add(subscriber);
    subscriber(this.getAllVehicles());
    
    if (!this.isRunning) {
      this.start();
    }
    
    return () => {
      this.subscribers.delete(subscriber);
      if (this.subscribers.size === 0) {
        this.stop();
      }
    };
  }

  private notifySubscribers(): void {
    this.subscribers.forEach(subscriber => {
      try {
        subscriber(this.getAllVehicles());
      } catch (e) {
        console.error('[ColdChainSimulator] 通知订阅者失败:', e);
      }
    });
  }

  getAllVehicles(): VehicleData[] {
    return JSON.parse(JSON.stringify(this.vehicles));
  }

  getVehicleById(id: string): VehicleData | undefined {
    return JSON.parse(JSON.stringify(this.vehicles.find(v => v.id === id)));
  }

  handleAlert(vehicleId: string, alertId: string): boolean {
    const vehicle = this.vehicles.find(v => v.id === vehicleId);
    if (vehicle) {
      const alert = vehicle.temperatureAlerts.find(a => a.id === alertId);
      if (alert) {
        alert.handled = true;
        this.notifySubscribers();
        return true;
      }
    }
    return false;
  }

  setVehicleStatus(vehicleId: string, status: VehicleData['status']): boolean {
    const vehicle = this.vehicles.find(v => v.id === vehicleId);
    if (vehicle) {
      vehicle.status = status;
      if (status === '空闲') {
        vehicle.currentTaskId = null;
      }
      this.notifySubscribers();
      return true;
    }
    return false;
  }

  convertToColdChainVehicle(data: VehicleData): ColdChainVehicle {
    return {
      id: data.id,
      plateNumber: data.plateNumber,
      driver: data.driver,
      phone: data.phone,
      currentTemperature: data.currentTemperature,
      targetTemperature: data.targetTemperature,
      temperatureThreshold: data.temperatureThreshold,
      status: data.status,
      currentLocation: data.currentLocation,
      currentTaskId: data.currentTaskId,
      temperatureLogs: data.temperatureLogs,
    };
  }
}

export const coldChainSimulator = ColdChainSimulator.getInstance();
