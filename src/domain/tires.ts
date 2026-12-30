import type { TireDepths, TireEventType } from './types';

export type TireRotationMode = 'rotate_front_rear' | 'rotate_rwd_cross' | 'rotate_x_cross';

export type TireHealthStatus = 'good' | 'warning' | 'danger';

export function rotateTires(current: TireDepths, mode: TireRotationMode): TireDepths {
  const { fl, fr, rl, rr } = current;
  switch (mode) {
    case 'rotate_front_rear':
      // Front <-> Rear straight
      return { fl: rl, fr: rr, rl: fl, rr: fr };
    case 'rotate_rwd_cross':
      // RWD/AWD bias: Rear straight to Front, Front cross to Rear
      return { fl: rl, fr: rr, rl: fr, rr: fl };
    case 'rotate_x_cross':
      // Full X cross
      return { fl: rr, fr: rl, rl: fr, rr: fl };
  }
}

export function getTireStatus(mm: number): TireHealthStatus {
  if (mm < 2.5) return 'danger';
  if (mm < 4.0) return 'warning';
  return 'good';
}

export function getTireColor(mm: number): string {
  const status = getTireStatus(mm);
  if (status === 'danger') return '#f43f5e';
  if (status === 'warning') return '#f59e0b';
  return '#10b981';
}

export const TIRE_ROTATION_OPTIONS: Array<{
  mode: TireRotationMode;
  title: string;
  desc: string;
  eventType: TireEventType;
}> = [
  {
    mode: 'rotate_front_rear',
    title: '前後直調',
    desc: 'FL↔RL、FR↔RR（適合單導向胎與日常保養）',
    eventType: 'rotate_front_rear',
  },
  {
    mode: 'rotate_rwd_cross',
    title: '後驅交叉對調',
    desc: '後輪直上前（RL→FL、RR→FR），前輪交叉到後（FL→RR、FR→RL）',
    eventType: 'rotate_rwd_cross',
  },
  {
    mode: 'rotate_x_cross',
    title: 'X 型全交叉',
    desc: '對角互換（FL↔RR、FR↔RL），平衡左右偏磨',
    eventType: 'rotate_x_cross',
  },
];
