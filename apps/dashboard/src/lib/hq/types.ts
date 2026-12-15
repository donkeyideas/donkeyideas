// HQ report: the one document every screen, the email and the Ask box read.
// Numbers are computed by code before any model sees them; the model only
// writes the words and picks the order (see brain.ts).
import type { HealthCheck, ProjectEvent } from '@/lib/hq/sources/types';

export type ItemTone = 'broken' | 'warning' | 'good';
export type ProjectStatus = 'needs' | 'watch' | 'healthy' | 'quiet' | 'building';
export type ProjectGroup = 'live' | 'quiet' | 'workshop';
export type RunKind = 'morning' | 'refresh' | 'weekly' | 'manual';

export interface HqItem {
  id: string; // stable: `${project}:${signal}`, e.g. 'goviral:payments'
  project: string; // product key, or 'portfolio'
  tone: ItemTone;
  title: string;
  body: string;
  facts: [string, string][];
  action?: string;
  effort?: string;
  rank?: number; // 1..3 = ranked for today
  source?: string; // where the numbers came from
  link?: string; // where to go fix it
  severity: number; // code-assigned, higher = worse; used when the model is off
  reopened?: boolean; // marked done before and it is still happening
}

/** One extra number for a project page, already formatted. */
export interface HqKpi {
  label: string;
  value: string;
  sub?: string;
  tone?: 'up' | 'down' | 'warn';
}

export interface HqProject {
  key: string;
  name: string;
  companyMatch?: string; // matches the dashboard Company name (case-insensitive contains)
  kind: string;
  what: string;
  stage: 'released' | 'workshop' | 'on-hold';
  group: ProjectGroup;
  status: ProjectStatus;
  line: string; // short: "Signups steady. Retention is the fire."
  take: string; // 1-2 sentences for the project page
  unit: string;
  new7: number | null;
  prev7: number | null;
  delta: number | null; // % change, null when too small to mean anything
  series: number[] | null; // 30 days, oldest first
  seriesEndsOn: string | null;
  active: number | null; // yesterday
  mau: number | null;
  paying: number | null;
  revenue30d: number | null;
  retention: { label: string; value: number; target?: number } | null;
  commits14d: number | null;
  lastCommit: string | null; // ISO
  health: HealthCheck[];
  facts: [string, string][];
  more?: HqKpi[]; // numbers the readers measured that the tiles above don't show
  admin: { label: string; url: string }[];
  site: string | null;
  repo: string | null;
  data: 'live' | 'no-login' | 'error' | 'not-applicable';
  notes: string[];
}

export interface HqFeedEvent extends ProjectEvent {
  project: string;
}

export interface HqRunStep {
  name: string;
  ms: number;
  detail: string;
}

export interface HqReport {
  version: 1;
  sample?: boolean;
  date: string; // YYYY-MM-DD (America/New_York)
  runAt: string; // ISO
  kind: RunKind;
  headline: { count: number; line1: string; line2: string };
  items: HqItem[];
  recommendations: { title: string; body: string }[];
  weekly?: { title: string; body: string } | null;
  projects: HqProject[];
  totals: { new7: number; prev7: number; active: number; revenue30d: number; sitesUp: number; sitesChecked: number };
  feed: HqFeedEvent[];
  coverage: { projects: number; withData: number; sources: number; missing: { project: string; env: string }[] };
  run: {
    model: string | null;
    ai: 'used' | 'skipped-no-key' | 'skipped-budget' | 'skipped-no-change' | 'failed';
    tokensIn: number;
    tokensOut: number;
    cost: number;
    durationMs: number;
    steps: HqRunStep[];
    notes: string[];
  };
}

export interface HqItemStateRow {
  itemKey: string;
  state: 'done' | 'snoozed';
  until: string | null;
  updatedAt: string;
}
