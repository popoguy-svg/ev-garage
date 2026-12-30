import type {
  ChargingLog,
  CleaningLog,
  Consumable,
  MaintenanceLog,
  TireRecord,
  Vehicle,
} from './types';
import {
  DEFAULT_CLEANING_COMBOS,
  DEFAULT_CLEANING_TRACKERS,
  DEFAULT_CONSUMABLES_TEMPLATE,
} from './evPresets';
import { makeId } from './dateUtils';

export interface DemoBundle {
  vehicle: Vehicle;
  consumables: Consumable[];
  tireHistory: TireRecord[];
  chargingLogs: ChargingLog[];
  cleaningLogs: CleaningLog[];
  maintenanceLogs: MaintenanceLog[];
}

export function createLuxgenN7LrDemoBundle(): DemoBundle {
  const nowIso = new Date().toISOString();
  const vehicleId = makeId('veh');

  const vehicle: Vehicle = {
    id: vehicleId,
    name: 'LUXGEN n⁷ LR 5人亮點版',
    nickname: '星曜灰長程',
    plateNumber: 'EAB-7788',
    batteryCapacity: 82.7,
    chargePort: 'CCS2',
    tireSpec: '225/55 R18',
    odometer: 18450,
    lastOdometerUpdate: '2026-12-28',
    purchaseDate: '2024-12-15',
    homeTariff: 2.18,
    cleaningTrackerItems: [...DEFAULT_CLEANING_TRACKERS] as [string, string, string],
    cleaningCombos: DEFAULT_CLEANING_COMBOS.map((c) => ({ ...c, items: [...c.items] })),
    customCleaningTags: ['皮革保養', '除鐵粉'],
    createdAt: nowIso,
  };

  const consumableIdMap = new Map<string, string>();
  const consumables: Consumable[] = DEFAULT_CONSUMABLES_TEMPLATE.map((tpl, idx) => {
    const id = `${vehicleId}_${tpl.key}`;
    consumableIdMap.set(tpl.key, id);

    // Match realistic past maintenance states
    let lastKm = 0;
    let lastDate = '2024-12-15';
    let baselineKm = 0;
    let baselineDate = '2024-12-15';

    if (tpl.key === 'tire_rotation') {
      lastKm = 9200;
      lastDate = '2025-11-18';
      baselineKm = 0;
      baselineDate = '2024-12-15';
    } else if (tpl.key === 'battery_12v') {
      lastKm = 0;
      lastDate = '2024-12-15';
    } else if (tpl.key === 'cabin_filter') {
      lastKm = 9200;
      lastDate = '2026-01-25';
    } else if (tpl.key === 'brake_fluid') {
      lastKm = 5100;
      lastDate = '2025-06-20';
    } else if (tpl.key === 'wipers') {
      lastKm = 12500;
      lastDate = '2026-05-10';
    } else if (tpl.key === 'gear_oil') {
      lastKm = 0;
      lastDate = '2024-12-15';
    }

    return {
      id,
      vehicleId,
      name: tpl.name,
      intervalKm: tpl.intervalKm,
      intervalMonths: tpl.intervalMonths,
      warningThresholdPct: tpl.warningThresholdPct,
      lastKm,
      lastDate,
      baselineKm,
      baselineDate,
      notes: tpl.notes,
      enabled: true,
      sortOrder: idx,
    };
  });

  const cId = (key: string) => consumableIdMap.get(key) ?? key;

  const tireHistory: TireRecord[] = [
    {
      id: makeId('tire'),
      vehicleId,
      date: '2025-05-15',
      odometer: 4800,
      fl: 6.4,
      fr: 6.4,
      rl: 6.1,
      rr: 6.0,
      eventType: 'measure',
      notes: '原廠健檢量測，四輪磨耗均勻',
      createdAt: nowIso,
    },
    {
      id: makeId('tire'),
      vehicleId,
      date: '2025-11-18',
      odometer: 9200,
      fl: 5.5,
      fr: 5.4,
      rl: 5.9,
      rr: 5.8,
      eventType: 'rotate_front_rear',
      notes: '1 萬公里前執行前後直調（對調後數值）',
      createdAt: nowIso,
    },
    {
      id: makeId('tire'),
      vehicleId,
      date: '2026-10-20',
      odometer: 16900,
      fl: 4.9,
      fr: 4.8,
      rl: 4.1,
      rr: 4.0,
      eventType: 'measure',
      notes: '後驅扭力明顯，後輪磨耗略快，預計 19,000 km 再次對調',
      createdAt: nowIso,
    },
  ];

  // Realistic LUXGEN n7 LR (82.7 kWh) charging logs (~5.6 - 6.6 km/kWh)
  // prev.endSoc - curr.startSoc determines actual segment consumption!
  const chargingLogs: ChargingLog[] = [
    {
      id: makeId('chg'),
      vehicleId,
      status: 'completed',
      startTime: '2026-08-18T22:45',
      endTime: '2026-08-19T05:10',
      startSoc: 32,
      endSoc: 82,
      odometer: 16210,
      chargerType: '家充慢充',
      stationName: '自宅壁掛 AC 7kW',
      billedKwh: 45.2,
      cost: 99,
      isSegmentReset: false,
      notes: '建立電耗基準（離峰電價 NT$2.18/kWh）',
      createdAt: nowIso,
    },
    {
      id: makeId('chg'),
      vehicleId,
      status: 'completed',
      startTime: '2026-09-12T13:20',
      endTime: '2026-09-12T13:49',
      startSoc: 24,
      endSoc: 80,
      odometer: 16495,
      chargerType: '外出快充',
      stationName: 'U-POWER 桃園經國站',
      billedKwh: 48.1,
      cost: 409,
      isSegmentReset: false,
      notes: 'CCS2 峰值約 142 kW，冷氣全開高速為主',
      createdAt: nowIso,
    },
    {
      id: makeId('chg'),
      vehicleId,
      status: 'completed',
      startTime: '2026-10-08T23:00',
      endTime: '2026-10-09T06:00',
      startSoc: 25,
      endSoc: 80,
      odometer: 16790,
      chargerType: '家充慢充',
      stationName: '自宅壁掛 AC 7kW',
      billedKwh: 49.4,
      cost: 108,
      isSegmentReset: false,
      notes: '日常通勤慢充補電',
      createdAt: nowIso,
    },
    {
      id: makeId('chg'),
      vehicleId,
      status: 'completed',
      startTime: '2026-11-05T15:10',
      endTime: '2026-11-05T15:39',
      startSoc: 20,
      endSoc: 85,
      odometer: 17115,
      chargerType: '外出快充',
      stationName: 'EVOASIS 新竹竹北站',
      billedKwh: 55.6,
      cost: 473,
      isSegmentReset: false,
      notes: '週末南下前補滿 85%',
      createdAt: nowIso,
    },
    {
      id: makeId('chg'),
      vehicleId,
      status: 'completed',
      startTime: '2026-11-28T22:30',
      endTime: '2026-11-29T05:15',
      startSoc: 29,
      endSoc: 80,
      odometer: 17435,
      chargerType: '家充慢充',
      stationName: '自宅壁掛 AC 7kW',
      billedKwh: 46.1,
      cost: 101,
      isSegmentReset: false,
      notes: '秋冬季電耗表現佳',
      createdAt: nowIso,
    },
    {
      id: makeId('chg'),
      vehicleId,
      status: 'completed',
      startTime: '2026-12-22T22:30',
      endTime: '2026-12-23T05:25',
      startSoc: 26,
      endSoc: 80,
      odometer: 17760,
      chargerType: '家充慢充',
      stationName: '自宅壁掛 AC 7kW',
      billedKwh: 48.6,
      cost: 106,
      isSegmentReset: false,
      notes: '離峰電價慢充補至 80%',
      createdAt: nowIso,
    },
  ];

  const cleaningLogs: CleaningLog[] = [
    {
      id: makeId('cln'),
      vehicleId,
      date: '2026-12-19',
      odometer: 18350,
      items: ['一般洗車', '泡沫預洗', '內裝吸塵'],
      cost: 220,
      location: '自助洗車場',
      notes: '高壓沖洗＋兩桶水洗車＋內裝吸塵',
      photoIds: [],
      createdAt: nowIso,
    },
    {
      id: makeId('cln'),
      vehicleId,
      date: '2026-11-28',
      odometer: 17800,
      items: ['一般洗車', '跑磁土', '清潔蠟', '擋風玻璃撥水劑', '皮革保養'],
      cost: 650,
      location: '自宅車庫 DIY',
      notes: '入冬前大整理，前擋重新上 Soft99 撥水劑，星曜灰漆面滑順',
      photoIds: [],
      createdAt: nowIso,
    },
    {
      id: makeId('cln'),
      vehicleId,
      date: '2026-10-18',
      odometer: 16880,
      items: ['一般洗車', '除鐵粉', '鋁圈清潔', '輪胎油'],
      cost: 300,
      location: '自助洗車場',
      notes: '鋁圈鐵粉清潔後噴上霧面輪胎保護劑',
      photoIds: [],
      createdAt: nowIso,
    },
    {
      id: makeId('cln'),
      vehicleId,
      date: '2026-09-05',
      odometer: 16320,
      items: ['一般洗車', '內裝吸塵'],
      cost: 180,
      location: '自助洗車場',
      notes: '連假前快速沖洗',
      photoIds: [],
      createdAt: nowIso,
    },
  ];

  const maintenanceLogs: MaintenanceLog[] = [
    {
      id: makeId('mnt'),
      vehicleId,
      date: '2026-09-20',
      odometer: 16580,
      category: '耗材',
      title: '補充雨刷精與底盤檢視',
      cost: 350,
      shop: 'DIY 自理',
      resetConsumables: [],
      notes: '補充濃縮撥水雨刷精，順便確認底盤護板無擦傷',
      photoIds: [],
      createdAt: nowIso,
    },
    {
      id: makeId('mnt'),
      vehicleId,
      date: '2026-05-10',
      odometer: 12500,
      category: '耗材',
      title: '更換前後軟骨雨刷膠條',
      cost: 1280,
      shop: 'DIY 自理',
      resetConsumables: [cId('wipers')],
      notes: '梅雨季前更換靜音矽膠雨刷膠條',
      photoIds: [],
      createdAt: nowIso,
    },
    {
      id: makeId('mnt'),
      vehicleId,
      date: '2026-01-25',
      odometer: 9200,
      category: '定期保養',
      title: '10,000 公里定期保養＋冷氣濾網',
      cost: 2150,
      shop: 'LUXGEN 原廠服務廠',
      resetConsumables: [cId('cabin_filter')],
      notes: '高壓電池系統健檢正常（SoH 99.1%），更換活性碳冷氣濾網。',
      photoIds: [],
      createdAt: nowIso,
    },
    {
      id: makeId('mnt'),
      vehicleId,
      date: '2025-11-18',
      odometer: 9200,
      category: '輪胎',
      title: '四輪前後直調與動平衡',
      cost: 800,
      shop: '專業輪胎定位行',
      resetConsumables: [cId('tire_rotation')],
      notes: '前後直調平衡磨耗，四輪胎壓設定 40 psi。',
      photoIds: [],
      createdAt: nowIso,
    },
    {
      id: makeId('mnt'),
      vehicleId,
      date: '2025-06-20',
      odometer: 5100,
      category: '定期保養',
      title: '半年健檢與煞車油預防性更換',
      cost: 1650,
      shop: 'LUXGEN 原廠服務廠',
      resetConsumables: [cId('brake_fluid')],
      notes: '更換 DOT4 LV 電動車專用煞車油並檢查底盤螺絲扭力。',
      photoIds: [],
      createdAt: nowIso,
    },
  ];

  return {
    vehicle,
    consumables,
    tireHistory,
    chargingLogs,
    cleaningLogs,
    maintenanceLogs,
  };
}
