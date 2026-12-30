/* Pathway records and BP 344 assessment types. Shared by the app, the admin dashboard and the API. */
import type { LngLat } from '@/lib/engine/types';

export type PathwayType = 'walkway' | 'ramp' | 'curb_ramp' | 'dropped_sidewalk' | 'crossing' | 'stairs';
export const PATHWAY_TYPES: Record<PathwayType, { label: string; /** can be marked with a single point */ point: boolean }> = {
  walkway: { label: 'Sidewalk or walkway', point: false },
  ramp: { label: 'Ramp', point: true },
  curb_ramp: { label: 'Curb ramp', point: true },
  dropped_sidewalk: { label: 'Dropped sidewalk', point: true },
  crossing: { label: 'Pedestrian crossing', point: true },
  stairs: { label: 'Stairs', point: true },
};

/** what was measured or observed; a missing key means "not recorded" (never assumed) */
export type Measurements = Record<string, number | string>;

export interface PathwayRecord {
  id: string;
  name: string;
  type: PathwayType;
  /** GeoJSON order [lng, lat]; a walkway has 2 or more points */
  line: LngLat[];
  data: Measurements;
  notes: string | null;
  surveyed_on: string | null;
  surveyed_by: string | null;
  updated_at: string;
  updated_by: string | null;
}

export type CheckResult = 'pass' | 'fail' | 'unknown';
export interface CriterionResult {
  id: string;
  label: string;
  section: string;
  /** a failure here can stop a wheelchair user */
  key: boolean;
  result: CheckResult;
  /** what was recorded and what is required */
  explanation: string;
  /** only for failures */
  recommendation: string | null;
}
export type Status = 'compliant' | 'partial' | 'noncompliant' | 'insufficient';
export interface Assessment {
  status: Status;
  /** 0-100 from the checked criteria only (key criteria count double); null when nothing could be checked */
  score: number | null;
  checked: number;
  applicable: number;
  results: CriterionResult[];
}
