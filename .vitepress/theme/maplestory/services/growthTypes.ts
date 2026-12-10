export interface GrowthHistoryStatus {
  tracked: boolean;
  fullHistory?: boolean;
  trackingPaused?: boolean;
  scanStartDate?: string | null;
  historyStartDate?: string | null;
  lastSyncedDate?: string | null;
  availableEndDate?: string | null;
  progress?: number;
  currentProcessingDate?: string | null;
  equipmentSync?: {
    soul: GrowthEquipmentSync;
    astra: GrowthEquipmentSync;
  };
  job?: {
    status?: 'pending' | 'running' | 'completed' | 'failed' | string;
    phase?: 'basic' | 'dojang';
    lastProcessedDate?: string | null;
    currentProcessingDate?: string | null;
    error?: string | null;
    nextRetryAt?: string | null;
  } | null;
}

export interface GrowthEquipmentSync {
  status: 'waiting' | 'pending' | 'running' | 'retry' | 'completed';
  progress: number;
  lastSyncedDate: string | null;
  targetDate: string | null;
  nextRetryAt: string | null;
}

export interface GrowthHistoryDay {
  date: string;
  level: number;
  exp: string;
  expRate: string;
  expGain: string;
  expPending?: boolean;
  growthPercent?: number | null;
  growthBucket: number;
  active: boolean;
  name?: string;
  world?: string;
  class?: string;
  guild?: string;
  liberationStatus?: string;
  dojangBestFloor?: number | null;
  dojangBestTime?: number | null;
  dojangRecordDate?: string | null;
}

export interface GrowthHistoryEvent {
  date: string;
  type: 'level' | 'name' | 'class' | 'world' | 'guild' | 'liberation' | 'dojang' | 'soul_conversion' | 'soul_grade' | 'astra_acquired' | 'destiny_phase2' | string;
  title?: string;
  from: string;
  to: string;
  dojang?: {
    beforeFloor: number;
    beforeTime: number;
    afterFloor: number;
    afterTime: number;
  };
}

export interface GrowthEventPage {
  ocid: string;
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  events: GrowthHistoryEvent[];
  historyStartDate?: string | null;
  lastSyncedDate?: string | null;
}

export interface GrowthCharacterHistory {
  server: string;
  ocid: string;
  start: string;
  end: string;
  days: GrowthHistoryDay[];
  stats: {
    activeDays: number;
    longestStreak: number;
    levelGain: number;
    bestDay: { date: string; expGain: string } | null;
  };
  events: GrowthHistoryEvent[];
  fullHistory?: boolean;
  scanStartDate?: string | null;
  historyStartDate?: string | null;
  lastSyncedDate?: string | null;
  availableEndDate?: string | null;
}
