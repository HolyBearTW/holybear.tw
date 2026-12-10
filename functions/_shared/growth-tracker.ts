import type { Env } from './env';
import { findCharacterByOcid, invalidateCharacterStatement } from './character-repository';
import {
  fetchNexonJson,
  isUnavailableNameLookup,
  NexonRequestError,
  runWithConcurrency,
  type NexonRequestMetric,
} from './nexon-client';
import { getRuntimeConfig } from './runtime-config';
import { invalidateCachedCharacterRank } from './ranking-cache';
import { consumeGrowthInvocationBudget, type GrowthInvocationBudget } from './growth-equipment';

// Taiwan MapleStory history API data begins on this date. Nothing earlier is requested.
export const GROWTH_HISTORY_START_DATE = '2025-10-15';
export const GROWTH_INITIAL_HISTORY_DAYS = 365;
export const GROWTH_EVENT_PAGE_SIZE = 5;
export const GROWTH_QUERY_IDLE_DAYS = 30;
const DAY_MS = 86_400_000;
// Keep initial backfill ahead of normal daily refreshes, but reserve one
// bounded group for daily work so a large initial queue cannot starve it.
const GROWTH_DAILY_RESERVE_AFTER_INITIAL_GROUPS = 3;
const nowIso = () => new Date().toISOString();
const dateOnly = (value: string | null | undefined) => value?.slice(0, 10) || null;
const addDays = (value: string, days: number) => {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

// A new profile backfills one year. Later daily syncs keep those snapshots, so
// the archive can grow past that first window without another full history pull.
export const growthInitialScanStartDate = (targetDate: string) => {
  const rollingStart = addDays(targetDate, 1 - GROWTH_INITIAL_HISTORY_DAYS);
  return rollingStart > GROWTH_HISTORY_START_DATE ? rollingStart : GROWTH_HISTORY_START_DATE;
};

const growthFetchStart = (cursor: string | null, fallback: string) => {
  const start = cursor ? addDays(cursor, 1) : fallback;
  return start < GROWTH_HISTORY_START_DATE ? GROWTH_HISTORY_START_DATE : start;
};

export const latestAvailableGrowthDate = (now = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const taiwanDate = `${values.year}-${values.month}-${values.day}`;
  return addDays(taiwanDate, Number(values.hour) >= 2 ? -1 : -2);
};

interface GrowthProfileRow {
  ocid: string;
  character_name: string;
  scan_start_date: string;
  history_start_date: string | null;
  basic_last_synced_date: string | null;
  dojang_last_synced_date: string | null;
  last_synced_date: string | null;
  sync_target_date: string;
  status: 'pending' | 'retry' | 'completed' | 'failed';
  phase: 'basic' | 'dojang';
  dojang_mode: 'unknown' | 'no_record' | 'daily';
  current_processing_date: string | null;
  attempt_count: number;
  next_retry_at: string | null;
  last_error: string | null;
  claim_token: string | null;
  claim_until: string | null;
  queue_version: number;
  nexon_request_count: number;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  full_history: number;
  last_queried_at: string | null;
  paused_at: string | null;
}

interface GrowthSnapshotRow {
  ocid: string;
  snapshot_date: string;
  source_date: string | null;
  character_name: string;
  world_name: string;
  job_name: string;
  character_level: number;
  character_exp: number;
  character_exp_rate: number;
  guild_name: string | null;
  liberation_status: string | null;
  dojang_best_floor: number | null;
  dojang_best_time: number | null;
  dojang_record_date: string | null;
  dojang_state: 'not_collected' | 'no_record' | 'available';
  fetched_at: string;
  updated_at: string;
}

interface NexonBasicHistory {
  date?: string;
  character_name?: string;
  world_name?: string;
  character_class?: string;
  character_level?: number;
  character_exp?: number;
  character_exp_rate?: string;
  character_guild_name?: string | null;
  liberation_quest_clear?: string | null;
  access_flag?: string | null;
}

export const recentLoginFromAccessFlag = (value: unknown): 0 | 1 | null => {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase();
  if (normalized === 'true') return 1;
  if (normalized === 'false') return 0;
  return null;
};

export class GrowthAdmissionError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly retryAfterSeconds?: number,
  ) {
    super(message);
  }
}

// NEXON issues both 32- and 64-character hexadecimal OCIDs in Taiwan.
const OCID_PATTERN = /^(?:[0-9a-f]{32}|[0-9a-f]{64})$/;

export const normalizeGrowthOcid = (value: unknown) => {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase();
  return OCID_PATTERN.test(normalized) ? normalized : null;
};

interface NexonDojangHistory {
  date?: string;
  dojang_best_floor?: number | null;
  dojang_best_time?: number | null;
  date_dojang_record?: string | null;
}

interface GrowthClaim {
  row: GrowthProfileRow;
  token: string;
  queueVersion: number;
}

interface GrowthRequestInstrumentation {
  latencyMs: number[];
  limiterWaitMs: number;
  transportAttempts: number;
  retries: number;
  errors: { 403: number; 429: number; timeout: number; '5xx': number; rateLimit: number };
}

const createGrowthRequestInstrumentation = (): GrowthRequestInstrumentation => ({
  latencyMs: [],
  limiterWaitMs: 0,
  transportAttempts: 0,
  retries: 0,
  errors: { 403: 0, 429: 0, timeout: 0, '5xx': 0, rateLimit: 0 },
});

const recordGrowthRequestMetric = (metrics: GrowthRequestInstrumentation, metric: NexonRequestMetric) => {
  metrics.latencyMs.push(metric.latencyMs);
  metrics.limiterWaitMs += metric.limiterWaitMs;
  metrics.transportAttempts += 1;
  if (metric.attempt > 0) metrics.retries += 1;
  if (metric.status === 403) metrics.errors[403] += 1;
  if (metric.status === 429) metrics.errors[429] += 1;
  if (metric.status != null && metric.status >= 500) metrics.errors['5xx'] += 1;
  if (metric.errorKind === 'timeout') metrics.errors.timeout += 1;
  if (metric.errorKind === 'rate_limit') metrics.errors.rateLimit += 1;
};

const percentile = (values: number[], rank: number) => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((left, right) => left - right);
  return Math.round(sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * rank) - 1)] * 100) / 100;
};

const summarizeGrowthRequestInstrumentation = (metrics: GrowthRequestInstrumentation) => ({
  transportAttempts: metrics.transportAttempts,
  retries: metrics.retries,
  requestP50Ms: percentile(metrics.latencyMs, 0.5),
  requestP95Ms: percentile(metrics.latencyMs, 0.95),
  limiterWaitMs: Math.round(metrics.limiterWaitMs * 100) / 100,
  errors: { ...metrics.errors },
});

interface GrowthBatchFailureInstrumentation {
  wallMs: number;
  d1WriteMs: number;
  d1LogicalMutations: number;
  requests: number;
  transportAttempts: number;
  retries: number;
  requestP50Ms: number;
  requestP95Ms: number;
  limiterWaitMs: number;
  errors: { 403: number; 429: number; timeout: number; '5xx': number; rateLimit: number };
}

const annotateGrowthBatchFailure = (
  error: unknown,
  metrics: GrowthRequestInstrumentation,
  batchStartedAt: number,
  requests: number,
) => {
  const failure = error instanceof Error ? error : new Error(String(error));
  Object.assign(failure, {
    growthInstrumentation: {
      wallMs: Math.max(0, Date.now() - batchStartedAt),
      d1WriteMs: 0,
      d1LogicalMutations: 0,
      requests,
      ...summarizeGrowthRequestInstrumentation(metrics),
    } satisfies GrowthBatchFailureInstrumentation,
  });
  return failure;
};

const getProfile = async (db: D1Database, ocid: string) => db.prepare(`
  SELECT * FROM growth_profiles WHERE ocid = ?1 LIMIT 1
`).bind(ocid).first<GrowthProfileRow>();

export const createGrowthProfile = async (db: D1Database, ocid: string, targetDate = latestAvailableGrowthDate()) => {
  const timestamp = nowIso();
  await db.prepare(`
    INSERT INTO growth_profiles (
      ocid, scan_start_date, sync_target_date, status, phase,
      current_processing_date, created_at, updated_at, last_queried_at
    ) VALUES (?1, ?2, ?3, 'pending', 'basic', ?2, ?4, ?4, ?4)
    ON CONFLICT(ocid) DO NOTHING
  `).bind(ocid, growthInitialScanStartDate(targetDate), targetDate, timestamp).run();
  return getProfile(db, ocid);
};

const assertValidGrowthIdentity = async (env: Env, ocid: string) => {
  const existing = await findCharacterByOcid(env.DB, ocid);
  const checkedAt = nowIso();
  try {
    const basic = await fetchNexonJson<NexonBasicHistory>(
      env,
      `/character/basic?ocid=${encodeURIComponent(ocid)}`,
    );
    if (!basic.character_name || !basic.world_name || !basic.character_class
      || !Number.isSafeInteger(Number(basic.character_level)) || Number(basic.character_level) <= 0) {
      throw new GrowthAdmissionError(400, 'invalid_growth_ocid', '這個角色識別碼無法由 NEXON 驗證');
    }
    const recentLogin = recentLoginFromAccessFlag(basic.access_flag);
    const identity = await fetchNexonJson<{ ocid?: string }>(env, `/id?character_name=${encodeURIComponent(basic.character_name)}`);
    if (!identity.ocid) throw new GrowthAdmissionError(503, 'growth_identity_unavailable', 'NEXON 角色驗證暫時無法使用，請稍後再試', 60);
    if (identity.ocid !== ocid) {
      if (existing && existing.isActive !== false) {
        await invalidateCharacterStatement(
          env.DB, ocid, existing.characterName, checkedAt, '此名字已不再對應原角色，已停止自動更新並移出排名',
        ).run();
        await invalidateCachedCharacterRank(existing.characterName).catch(() => undefined);
      }
      throw new GrowthAdmissionError(400, 'invalid_growth_ocid', '這個名字已不再對應原角色，無法建立舊角色的成長檔案');
    }
    return { characterName: basic.character_name, recentLogin };
  } catch (error) {
    if (error instanceof GrowthAdmissionError) throw error;
    if (error instanceof NexonRequestError && !error.retryable) {
      if (existing && existing.isActive !== false
        && (error.status === 404 || error.nexonCode === 'OPENAPI00003' || isUnavailableNameLookup(error))) {
        await invalidateCharacterStatement(env.DB, ocid, existing.characterName, checkedAt,
          '官方已無法確認此角色，已停止自動更新並移出排名').run();
        await invalidateCachedCharacterRank(existing.characterName).catch(() => undefined);
      }
      throw new GrowthAdmissionError(400, 'invalid_growth_ocid', '這個角色識別碼無法由 NEXON 驗證');
    }
    throw new GrowthAdmissionError(503, 'growth_identity_unavailable', 'NEXON 角色驗證暫時無法使用，請稍後再試', 60);
  }
};

const admissionCounts = async (db: D1Database, since: string) => {
  const [recent, pending] = await Promise.all([
    db.prepare(`SELECT COUNT(*) AS count FROM growth_profiles WHERE created_at >= ?1`)
      .bind(since).first<{ count: number }>(),
    db.prepare(`SELECT COUNT(*) AS count FROM growth_profiles WHERE status IN ('pending', 'retry')`)
      .first<{ count: number }>(),
  ]);
  return {
    recent: Number(recent?.count) || 0,
    pending: Number(pending?.count) || 0,
  };
};

export const admitGrowthProfile = async (
  env: Env,
  ocid: string,
  targetDate = latestAvailableGrowthDate(),
) => {
  const existing = await getProfile(env.DB, ocid);
  if (existing) return { profile: existing, created: false };

  const config = getRuntimeConfig(env);
  const timestamp = nowIso();
  const since = new Date(Date.now() - DAY_MS).toISOString();
  const before = await admissionCounts(env.DB, since);
  if (before.pending >= config.growthPendingProfileLimit) {
    throw new GrowthAdmissionError(503, 'growth_backlog_full', '目前成長檔案佇列已滿，請稍後再試', 300);
  }
  if (before.recent >= config.growthNewProfile24hLimit) {
    throw new GrowthAdmissionError(429, 'growth_generation_limit', '今日可建立的成長檔案已達上限，請稍後再試', 3600);
  }

  const identity = await assertValidGrowthIdentity(env, ocid);

  // The capacity predicates and insert share one D1 statement. Concurrent
  // requests for the same OCID therefore create one row, while requests for
  // different OCIDs cannot all pass a stale application-side count.
  const inserted = await env.DB.prepare(`
    INSERT INTO growth_profiles (
      ocid, scan_start_date, sync_target_date, status, phase, character_name,
      current_processing_date, created_at, updated_at, last_queried_at,
      recent_login, recent_login_at
    )
    SELECT ?1, ?2, ?3, 'pending', 'basic', ?8, ?2, ?4, ?4, ?4, ?9,
      CASE WHEN ?9 IS NOT NULL THEN ?4 ELSE NULL END
    WHERE (SELECT COUNT(*) FROM growth_profiles WHERE created_at >= ?5) < ?6
      AND (SELECT COUNT(*) FROM growth_profiles WHERE status IN ('pending', 'retry')) < ?7
    ON CONFLICT(ocid) DO NOTHING
    RETURNING *
  `).bind(
    ocid,
    growthInitialScanStartDate(targetDate),
    targetDate,
    timestamp,
    since,
    config.growthNewProfile24hLimit,
    config.growthPendingProfileLimit,
    identity.characterName,
    identity.recentLogin,
  ).first<GrowthProfileRow>();
  if (inserted) return { profile: inserted, created: true };

  const racedExisting = await getProfile(env.DB, ocid);
  if (racedExisting) return { profile: racedExisting, created: false };
  const after = await admissionCounts(env.DB, since);
  if (after.pending >= config.growthPendingProfileLimit) {
    throw new GrowthAdmissionError(503, 'growth_backlog_full', '目前成長檔案佇列已滿，請稍後再試', 300);
  }
  throw new GrowthAdmissionError(429, 'growth_generation_limit', '今日可建立的成長檔案已達上限，請稍後再試', 3600);
};

export const grantPermanentFullHistory = async (
  db: D1Database,
  ocid: string,
  targetDate = latestAvailableGrowthDate(),
) => {
  const profile = await getProfile(db, ocid);
  if (!profile) return { status: 'missing' as const };
  if (profile.status === 'failed') return { status: 'stopped' as const };
  const timestamp = nowIso();
  // Only the first permanent mark rewinds. It starts at the API launch date and
  // never earlier. A later grant, and every daily refresh, keeps the cursors.
  const needsRewind = profile.full_history !== 1 && profile.scan_start_date > GROWTH_HISTORY_START_DATE;
  if (!needsRewind) {
    if (profile.full_history !== 1) {
      await db.prepare(`
        UPDATE growth_profiles SET full_history = 1, paused_at = NULL, updated_at = ?2 WHERE ocid = ?1
      `).bind(ocid, timestamp).run();
    }
    const current = await getProfile(db, ocid);
    return { status: 'granted' as const, created: false, rewound: false, profile: current! };
  }
  // Saved snapshots stay. This one walk requests each date again from the API
  // launch date; dates before that are not requested.
  await db.prepare(`
    UPDATE growth_profiles SET
      full_history = 1,
      paused_at = NULL,
      scan_start_date = ?2,
      history_start_date = NULL,
      basic_last_synced_date = NULL,
      dojang_last_synced_date = NULL,
      last_synced_date = NULL,
      sync_target_date = CASE WHEN sync_target_date < ?3 THEN ?3 ELSE sync_target_date END,
      status = 'pending',
      phase = 'basic',
      dojang_mode = 'unknown',
      current_processing_date = ?2,
      attempt_count = 0,
      next_retry_at = NULL,
      last_error = NULL,
      claim_token = NULL,
      claim_until = NULL,
      completed_at = NULL,
      queue_version = queue_version + 1,
      updated_at = ?4
    WHERE ocid = ?1 AND status != 'failed'
  `).bind(ocid, GROWTH_HISTORY_START_DATE, targetDate, timestamp).run();
  const current = await getProfile(db, ocid);
  return { status: 'granted' as const, created: false, rewound: true, profile: current! };
};

export const createPermanentFullHistoryProfile = async (
  db: D1Database,
  ocid: string,
  characterName: string,
  targetDate = latestAvailableGrowthDate(),
) => {
  const timestamp = nowIso();
  await db.prepare(`
    INSERT INTO growth_profiles (
      ocid, character_name, scan_start_date, sync_target_date, status, phase,
      full_history, current_processing_date, created_at, updated_at, last_queried_at
    ) VALUES (?1, ?2, ?3, ?4, 'pending', 'basic', 1, ?3, ?5, ?5, ?5)
    ON CONFLICT(ocid) DO NOTHING
  `).bind(ocid, characterName, GROWTH_HISTORY_START_DATE, targetDate, timestamp).run();
  return grantPermanentFullHistory(db, ocid, targetDate);
};

export const pauseIdleGrowthProfiles = async (db: D1Database, now = new Date()) => {
  const timestamp = now.toISOString();
  const cutoff = new Date(now.getTime() - GROWTH_QUERY_IDLE_DAYS * DAY_MS).toISOString();
  const result = await db.prepare(`
    UPDATE growth_profiles SET
      paused_at = ?1,
      claim_token = NULL,
      claim_until = NULL,
      queue_version = queue_version + 1,
      updated_at = ?1
    WHERE full_history != 1
      AND paused_at IS NULL
      AND status != 'failed'
      AND COALESCE(last_queried_at, created_at) < ?2
  `).bind(timestamp, cutoff).run();
  return Number((result as { meta?: { changes?: number } }).meta?.changes) || 0;
};

const clampGrowthCursor = (cursor: string | null, earliest: string) => {
  const floor = addDays(earliest, -1);
  if (!cursor || cursor >= floor) return cursor;
  return floor;
};

export const resumeGrowthTracking = async (
  db: D1Database,
  ocid: string,
  targetDate = latestAvailableGrowthDate(),
) => {
  const profile = await getProfile(db, ocid);
  if (!profile) return { status: 'missing' as const };
  if (profile.status === 'failed') return { status: 'stopped' as const };
  if (!profile.paused_at) return { status: 'active' as const, profile };
  const timestamp = nowIso();
  const permanent = profile.full_history === 1;
  const oneYearStart = growthInitialScanStartDate(targetDate);
  const scanStart = permanent || profile.scan_start_date >= oneYearStart
    ? profile.scan_start_date
    : oneYearStart;
  const basicLast = permanent
    ? profile.basic_last_synced_date
    : clampGrowthCursor(profile.basic_last_synced_date, scanStart);
  const dojangLast = permanent
    ? profile.dojang_last_synced_date
    : clampGrowthCursor(profile.dojang_last_synced_date, scanStart);
  const lastSynced = permanent
    ? profile.last_synced_date
    : clampGrowthCursor(profile.last_synced_date, scanStart);
  const basicCaughtUp = Boolean(basicLast && basicLast >= targetDate);
  const current = basicCaughtUp
    ? (dojangLast ? addDays(dojangLast, 1) : scanStart)
    : (basicLast ? addDays(basicLast, 1) : scanStart);
  await db.prepare(`
    UPDATE growth_profiles SET
      paused_at = NULL,
      last_queried_at = ?2,
      scan_start_date = ?3,
      basic_last_synced_date = ?4,
      dojang_last_synced_date = ?5,
      last_synced_date = ?6,
      sync_target_date = CASE WHEN sync_target_date < ?7 THEN ?7 ELSE sync_target_date END,
      status = 'pending',
      phase = ?8,
      dojang_mode = CASE WHEN ?8 = 'basic' THEN 'unknown' ELSE dojang_mode END,
      current_processing_date = ?9,
      attempt_count = 0,
      next_retry_at = NULL,
      last_error = NULL,
      claim_token = NULL,
      claim_until = NULL,
      completed_at = NULL,
      queue_version = queue_version + 1,
      updated_at = ?2
    WHERE ocid = ?1 AND paused_at IS NOT NULL AND status != 'failed'
  `).bind(
    ocid,
    timestamp,
    scanStart,
    basicLast,
    dojangLast,
    lastSynced,
    targetDate,
    basicCaughtUp ? 'dojang' : 'basic',
    current,
  ).run();
  const currentProfile = await getProfile(db, ocid);
  return { status: 'resumed' as const, profile: currentProfile! };
};

export const recordGrowthProfileQuery = async (db: D1Database, ocid: string) => {
  await db.prepare(`
    UPDATE growth_profiles SET last_queried_at = ?2
    WHERE ocid = ?1 AND paused_at IS NULL AND status != 'failed'
  `).bind(ocid, nowIso()).run();
};

export const scheduleGrowthProfiles = async (db: D1Database, targetDate = latestAvailableGrowthDate()) => {
  await pauseIdleGrowthProfiles(db);
  const state = await db.prepare(`SELECT last_target_date FROM growth_scheduler_state WHERE id = 1`)
    .first<{ last_target_date: string | null }>();
  if (state?.last_target_date === targetDate) return { targetDate, requeued: 0, scanned: false };
  const timestamp = nowIso();
  const results = await db.batch([
    db.prepare(`
      UPDATE growth_profiles SET
        status = 'pending', phase = 'basic', dojang_mode = 'unknown',
        sync_target_date = ?1, current_processing_date = date(last_synced_date, '+1 day'),
        next_retry_at = NULL, last_error = NULL, completed_at = NULL,
        queue_version = queue_version + 1, updated_at = ?2
      WHERE status = 'completed'
        AND paused_at IS NULL
        AND (last_synced_date IS NULL OR last_synced_date < ?1)
    `).bind(targetDate, timestamp),
    db.prepare(`UPDATE growth_scheduler_state SET last_target_date = ?1, updated_at = ?2 WHERE id = 1`)
      .bind(targetDate, timestamp),
  ]);
  const meta = results[0] as unknown as { meta?: { changes?: number } };
  return { targetDate, requeued: Number(meta?.meta?.changes) || 0, scanned: true };
};

const claimProfile = async (db: D1Database, row: GrowthProfileRow, leaseSeconds: number) => {
  const timestamp = nowIso();
  const token = crypto.randomUUID();
  const claimUntil = new Date(Date.now() + leaseSeconds * 1000).toISOString();
  const claimed = await db.prepare(`
    UPDATE growth_profiles SET claim_token = ?2, claim_until = ?3, updated_at = ?4
    WHERE ocid = ?1 AND queue_version = ?5
      AND paused_at IS NULL
      AND (status = 'pending' OR (status = 'retry' AND (next_retry_at IS NULL OR next_retry_at <= ?4)))
      AND (claim_until IS NULL OR claim_until <= ?4)
    RETURNING ocid
  `).bind(row.ocid, token, claimUntil, timestamp, row.queue_version).first<{ ocid: string }>();
  return claimed ? { row, token, queueVersion: row.queue_version } satisfies GrowthClaim : null;
};

const isMissingHistoricalSnapshot = (error: unknown) => error instanceof NexonRequestError
  && error.status === 400
  && error.nexonCode === 'OPENAPI00003';

class GrowthIdentityError extends Error {
  readonly retryable = false;
  constructor(message: string, readonly expectedName: string, readonly checkedAt: string) {
    super(message);
  }
}

const isEmptyBasicSnapshot = (basic: NexonBasicHistory, requestedDate: string) => (
  dateOnly(basic.date) === requestedDate
  && basic.character_name == null
  && basic.world_name == null
  && basic.character_class == null
  && basic.character_level == null
  && basic.character_exp == null
  && basic.character_exp_rate == null
  && basic.character_guild_name == null
  && basic.liberation_quest_clear == null
);

const basicStatement = (
  db: D1Database,
  claim: GrowthClaim,
  requestedDate: string,
  basic: NexonBasicHistory,
  timestamp: string,
) => db.prepare(`
  INSERT INTO growth_snapshots (
    ocid, snapshot_date, source_date, character_name, world_name, job_name,
    character_level, character_exp, character_exp_rate, guild_name,
    liberation_status, fetched_at, updated_at
  ) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?12
  WHERE EXISTS (SELECT 1 FROM growth_profiles
    WHERE ocid = ?1 AND claim_token = ?13 AND queue_version = ?14 AND status IN ('pending', 'retry'))
  ON CONFLICT(ocid, snapshot_date) DO UPDATE SET
    source_date = excluded.source_date,
    character_name = excluded.character_name,
    world_name = excluded.world_name,
    job_name = excluded.job_name,
    character_level = excluded.character_level,
    character_exp = excluded.character_exp,
    character_exp_rate = excluded.character_exp_rate,
    guild_name = excluded.guild_name,
    liberation_status = excluded.liberation_status,
    fetched_at = excluded.fetched_at,
    updated_at = excluded.updated_at
`).bind(
  claim.row.ocid,
  requestedDate,
  dateOnly(basic.date),
  String(basic.character_name || ''),
  String(basic.world_name || ''),
  String(basic.character_class || ''),
  Math.max(0, Number(basic.character_level) || 0),
  Math.max(0, Math.trunc(Number(basic.character_exp) || 0)),
  Math.max(0, Number.parseFloat(String(basic.character_exp_rate ?? '0')) || 0),
  basic.character_guild_name?.trim() || null,
  basic.liberation_quest_clear == null ? null : String(basic.liberation_quest_clear),
  timestamp,
  claim.token,
  claim.queueVersion,
);

const fetchBasicBatch = async (
  env: Env,
  claim: GrowthClaim,
  batchSize: number,
  dateConcurrency: number,
  invocationBudget?: GrowthInvocationBudget,
) => {
  const batchStartedAt = Date.now();
  const { row } = claim;
  const firstDate = growthFetchStart(row.basic_last_synced_date, row.scan_start_date);
  const remaining = Math.floor((Date.parse(`${row.sync_target_date}T00:00:00Z`)
    - Date.parse(`${firstDate}T00:00:00Z`)) / DAY_MS) + 1;
  const count = Math.max(0, Math.min(batchSize, remaining));
  const dates = Array.from({ length: count }, (_, index) => addDays(firstDate, index));
  const timestamp = nowIso();
  const statements: D1PreparedStatement[] = [];
  let firstValidDate: string | null = null;
  let latestName = row.character_name;
  const requestMetrics = createGrowthRequestInstrumentation();
  let requests = 0;
  const settled = await runWithConcurrency(dates, dateConcurrency, 0, async (date) => {
    let dateRequestStarted = false;
    try {
      const basic = await fetchNexonJson<NexonBasicHistory>(
        env,
        `/character/basic?ocid=${encodeURIComponent(row.ocid)}&date=${date}`,
        () => {
          consumeGrowthInvocationBudget(invocationBudget);
          if (!dateRequestStarted) {
            dateRequestStarted = true;
            requests += 1;
          }
        },
        (metric) => recordGrowthRequestMetric(requestMetrics, metric),
      );
      // TMS currently represents a valid historical date before character
      // creation as HTTP 200 with the requested date and every character
      // field null.  Match that complete sentinel shape; a partial/malformed
      // 200 response must still stop and retry instead of silently skipping.
      if (isEmptyBasicSnapshot(basic, date)) return { date, basic: null };
      if (!basic.character_name) throw new NexonRequestError(
        `NEXON basic snapshot ${date} has no character identity`,
        200,
        true,
        'invalid_basic_snapshot',
      );
      return { date, basic };
    } catch (error) {
      // Admission already proved the OCID valid. OPENAPI00003 on an in-range
      // historical date therefore means the character had no snapshot then.
      if (!isMissingHistoricalSnapshot(error)) throw error;
      return { date, basic: null };
    }
  });
  const rejected = settled.find((outcome) => outcome.status === 'rejected');
  if (rejected?.status === 'rejected') {
    throw annotateGrowthBatchFailure(
      rejected.reason,
      requestMetrics,
      batchStartedAt,
      requests,
    );
  }
  const validSnapshots = settled.flatMap((outcome) => (
    outcome.status === 'fulfilled' && outcome.value.basic ? [outcome.value] : []
  ));
  const targetMissing = dates.includes(row.sync_target_date)
    && !validSnapshots.some((snapshot) => snapshot.date === row.sync_target_date);
  const nameChanged = Boolean(row.last_synced_date && row.character_name
    && validSnapshots.some(({ basic }) => basic!.character_name !== row.character_name));
  let recentLogin: 0 | 1 | null = null;
  let recentLoginDate = '';
  // Historical empty dates are normal. Only probe the current identity when
  // the existing history requests indicate missing data or a possible rename.
  // This uses no additional D1 reads and never writes empty daily snapshots.
  if (dates.length && (validSnapshots.length === 0 || targetMissing || nameChanged)) {
    try {
      let current: NexonBasicHistory;
      try {
        let currentRequestStarted = false;
        current = await fetchNexonJson<NexonBasicHistory>(
          env, `/character/basic?ocid=${encodeURIComponent(row.ocid)}`,
          () => {
            consumeGrowthInvocationBudget(invocationBudget);
            if (!currentRequestStarted) {
              currentRequestStarted = true;
              requests += 1;
            }
          },
          (metric) => recordGrowthRequestMetric(requestMetrics, metric),
        );
      } catch (error) {
        if (isMissingHistoricalSnapshot(error) || isUnavailableNameLookup(error)
          || (error instanceof NexonRequestError && error.status === 404)) {
          throw new GrowthIdentityError('官方已無法確認此角色，已停止自動更新並移出排名', row.character_name, timestamp);
        }
        throw error;
      }
      if (!current.character_name || !current.world_name || !current.character_class
        || !Number.isSafeInteger(Number(current.character_level)) || Number(current.character_level) <= 0) {
        throw new NexonRequestError('官方目前尚未提供完整角色資料，稍後重試', 200, true, 'invalid_basic_snapshot');
      }
      if (row.last_synced_date && row.character_name
        && current.character_name.normalize('NFC') !== row.character_name.normalize('NFC')) {
        throw new GrowthIdentityError(`角色已改名為「${current.character_name}」，已停止舊名字的自動更新`, row.character_name, timestamp);
      }
      // An obsolete OCID can retain readable basic/history data. Confirm the
      // current name still resolves to this exact identity before continuing.
      let identity: { ocid?: string };
      try {
        let identityRequestStarted = false;
        identity = await fetchNexonJson<{ ocid?: string }>(
          env, `/id?character_name=${encodeURIComponent(current.character_name)}`,
          () => {
            consumeGrowthInvocationBudget(invocationBudget);
            if (!identityRequestStarted) {
              identityRequestStarted = true;
              requests += 1;
            }
          },
          (metric) => recordGrowthRequestMetric(requestMetrics, metric),
        );
      } catch (error) {
        if (isMissingHistoricalSnapshot(error) || isUnavailableNameLookup(error)
          || (error instanceof NexonRequestError && error.status === 404)) {
          throw new GrowthIdentityError('舊名字已無法查詢，已停止自動更新並移出排名', row.character_name, timestamp);
        }
        throw error;
      }
      if (!identity.ocid) throw new NexonRequestError('官方角色識別資料不完整，稍後重試', 200, true, 'missing_ocid');
      if (identity.ocid !== row.ocid) {
        throw new GrowthIdentityError('此名字已不再對應原角色，已停止舊角色的自動更新並移出排名', row.character_name, timestamp);
      }
      const currentLogin = recentLoginFromAccessFlag(current.access_flag);
      if (currentLogin !== null) {
        recentLogin = currentLogin;
        recentLoginDate = '9999-99-99';
      }
    } catch (error) {
      throw annotateGrowthBatchFailure(
        error,
        requestMetrics,
        batchStartedAt,
        requests,
      );
    }
  }
  for (const outcome of settled) {
    if (outcome.status !== 'fulfilled' || !outcome.value.basic) continue;
    firstValidDate ||= outcome.value.date;
    latestName = outcome.value.basic.character_name || latestName;
    const snapshotLogin = recentLoginFromAccessFlag(outcome.value.basic.access_flag);
    if (snapshotLogin !== null && outcome.value.date >= recentLoginDate) {
      recentLogin = snapshotLogin;
      recentLoginDate = outcome.value.date;
    }
    statements.push(basicStatement(env.DB, claim, outcome.value.date, outcome.value.basic, timestamp));
  }
  const snapshotMutations = statements.length;
  const processedDate = dates.at(-1) || row.basic_last_synced_date || row.scan_start_date;
  const basicComplete = processedDate >= row.sync_target_date;
  statements.push(env.DB.prepare(`
    UPDATE growth_profiles SET
      character_name = CASE WHEN ?3 <> '' THEN ?3 ELSE character_name END,
      history_start_date = COALESCE(history_start_date, ?4),
      basic_last_synced_date = ?5,
      phase = CASE WHEN ?6 = 1 THEN 'dojang' ELSE 'basic' END,
      dojang_mode = CASE WHEN ?6 = 1 THEN 'unknown' ELSE dojang_mode END,
      current_processing_date = CASE WHEN ?6 = 1 THEN ?7 ELSE date(?5, '+1 day') END,
      status = 'pending', attempt_count = 0,
      next_retry_at = NULL, last_error = NULL,
      claim_token = NULL, claim_until = NULL,
      nexon_request_count = nexon_request_count + ?8,
      recent_login = COALESCE(?11, recent_login),
      recent_login_at = CASE WHEN ?11 IS NOT NULL THEN ?9 ELSE recent_login_at END,
      updated_at = ?9
    WHERE ocid = ?1 AND claim_token = ?2 AND queue_version = ?10
  `).bind(
    row.ocid, claim.token, latestName, firstValidDate, processedDate,
    basicComplete ? 1 : 0, row.sync_target_date, requests, timestamp, claim.queueVersion,
    recentLogin,
  ));
  const d1WriteStartedAt = Date.now();
  await env.DB.batch(statements);
  const d1WriteMs = Math.max(0, Date.now() - d1WriteStartedAt);
  return {
    ocid: row.ocid,
    phase: 'basic' as const,
    processedDates: dates.length,
    processedDate,
    requests,
    basicComplete,
    instrumentation: {
      wallMs: Math.max(0, Date.now() - batchStartedAt),
      d1WriteMs,
      d1LogicalMutations: snapshotMutations + 1,
      ...summarizeGrowthRequestInstrumentation(requestMetrics),
    },
  };
};

const dojangValues = (payload: NexonDojangHistory) => {
  const floor = Math.max(0, Number(payload.dojang_best_floor) || 0);
  const time = Math.max(0, Number(payload.dojang_best_time) || 0);
  return {
    floor,
    time,
    recordDate: dateOnly(payload.date_dojang_record),
    state: floor > 0 ? 'available' as const : 'no_record' as const,
  };
};

const dojangUpdateStatement = (
  db: D1Database,
  claim: GrowthClaim,
  snapshotDate: string,
  payload: NexonDojangHistory,
  timestamp: string,
) => {
  const values = dojangValues(payload);
  return db.prepare(`
    UPDATE growth_snapshots SET
      dojang_best_floor = ?3, dojang_best_time = ?4,
      dojang_record_date = ?5, dojang_state = ?6, updated_at = ?7
    WHERE ocid = ?1 AND snapshot_date = ?2
      AND EXISTS (SELECT 1 FROM growth_profiles
        WHERE ocid = ?1 AND claim_token = ?8 AND queue_version = ?9 AND status IN ('pending', 'retry'))
  `).bind(claim.row.ocid, snapshotDate, values.floor, values.time, values.recordDate, values.state,
    timestamp, claim.token, claim.queueVersion);
};

const finalizeDojang = async (
  env: Env,
  claim: GrowthClaim,
  statements: D1PreparedStatement[],
  requests: number,
  syncedDate: string,
  mode: GrowthProfileRow['dojang_mode'],
) => {
  const timestamp = nowIso();
  const currentTarget = latestAvailableGrowthDate();
  const caughtUpToCurrentTarget = syncedDate >= currentTarget;
  statements.push(env.DB.prepare(`
    UPDATE growth_profiles SET
      dojang_last_synced_date = ?3,
      last_synced_date = ?3,
      sync_target_date = CASE WHEN ?4 = 1 THEN sync_target_date ELSE ?5 END,
      status = CASE WHEN ?4 = 1 THEN 'completed' ELSE 'pending' END,
      phase = CASE WHEN ?4 = 1 THEN 'dojang' ELSE 'basic' END,
      dojang_mode = CASE WHEN ?4 = 1 THEN ?6 ELSE 'unknown' END,
      current_processing_date = CASE WHEN ?4 = 1 THEN ?3 ELSE date(?3, '+1 day') END,
      attempt_count = 0,
      next_retry_at = NULL, last_error = NULL,
      claim_token = NULL, claim_until = NULL,
      nexon_request_count = nexon_request_count + ?7,
      completed_at = CASE WHEN ?4 = 1 THEN ?8 ELSE NULL END,
      updated_at = ?8
    WHERE ocid = ?1 AND claim_token = ?2 AND queue_version = ?9
  `).bind(
    claim.row.ocid, claim.token, syncedDate, caughtUpToCurrentTarget ? 1 : 0,
    currentTarget, mode, requests, timestamp, claim.queueVersion,
  ));
  await env.DB.batch(statements);
};

const fetchDojangBatch = async (
  env: Env,
  claim: GrowthClaim,
  batchSize: number,
  dateConcurrency: number,
  invocationBudget?: GrowthInvocationBudget,
) => {
  const batchStartedAt = Date.now();
  const { row } = claim;
  const timestamp = nowIso();
  // The shadow OCID has only zero/no-record samples, so it cannot prove how a
  // non-zero record evolves between arbitrary request dates.  Until that
  // historical contract is verified, collect every date; do not infer an
  // entire timeline from one target-date response.
  const firstDate = growthFetchStart(
    row.dojang_last_synced_date,
    row.history_start_date || row.scan_start_date,
  );
  const remaining = Math.floor((Date.parse(`${row.sync_target_date}T00:00:00Z`)
    - Date.parse(`${firstDate}T00:00:00Z`)) / DAY_MS) + 1;
  const count = Math.max(0, Math.min(batchSize, remaining));
  const dates = Array.from({ length: count }, (_, index) => addDays(firstDate, index));
  const statements: D1PreparedStatement[] = [];
  const requestMetrics = createGrowthRequestInstrumentation();
  let requests = 0;
  const settled = await runWithConcurrency(dates, dateConcurrency, 0, async (date) => {
    let dateRequestStarted = false;
    const payload = await fetchNexonJson<NexonDojangHistory>(
      env,
      `/character/dojang?ocid=${encodeURIComponent(row.ocid)}&date=${date}`,
      () => {
        consumeGrowthInvocationBudget(invocationBudget);
        if (!dateRequestStarted) {
          dateRequestStarted = true;
          requests += 1;
        }
      },
      (metric) => recordGrowthRequestMetric(requestMetrics, metric),
    );
    return { date, payload };
  });
  const rejected = settled.find((outcome) => outcome.status === 'rejected');
  if (rejected?.status === 'rejected') {
    throw annotateGrowthBatchFailure(
      rejected.reason,
      requestMetrics,
      batchStartedAt,
      requests,
    );
  }
  for (const outcome of settled) {
    if (outcome.status !== 'fulfilled') continue;
    statements.push(dojangUpdateStatement(
      env.DB, claim, outcome.value.date, outcome.value.payload, timestamp,
    ));
  }
  const snapshotMutations = statements.length;
  const processedDate = dates.at(-1) || row.sync_target_date;
  if (processedDate >= row.sync_target_date) {
    const d1WriteStartedAt = Date.now();
    await finalizeDojang(env, claim, statements, requests, row.sync_target_date, 'daily');
    return {
      ocid: row.ocid,
      phase: 'dojang' as const,
      processedDates: dates.length,
      processedDate,
      requests,
      complete: true,
      mode: 'daily',
      instrumentation: {
        wallMs: Math.max(0, Date.now() - batchStartedAt),
        d1WriteMs: Math.max(0, Date.now() - d1WriteStartedAt),
        d1LogicalMutations: snapshotMutations + 1,
        ...summarizeGrowthRequestInstrumentation(requestMetrics),
      },
    };
  }
  statements.push(env.DB.prepare(`
    UPDATE growth_profiles SET
      dojang_last_synced_date = ?3, status = 'pending',
      current_processing_date = date(?3, '+1 day'),
      attempt_count = 0,
      next_retry_at = NULL, last_error = NULL,
      claim_token = NULL, claim_until = NULL,
      nexon_request_count = nexon_request_count + ?4, updated_at = ?5
    WHERE ocid = ?1 AND claim_token = ?2 AND queue_version = ?6
  `).bind(row.ocid, claim.token, processedDate, requests, timestamp, claim.queueVersion));
  const d1WriteStartedAt = Date.now();
  await env.DB.batch(statements);
  return {
    ocid: row.ocid,
    phase: 'dojang' as const,
    processedDates: dates.length,
    processedDate,
    requests,
    complete: false,
    mode: 'daily',
    instrumentation: {
      wallMs: Math.max(0, Date.now() - batchStartedAt),
      d1WriteMs: Math.max(0, Date.now() - d1WriteStartedAt),
      d1LogicalMutations: snapshotMutations + 1,
      ...summarizeGrowthRequestInstrumentation(requestMetrics),
    },
  };
};

const failGrowthClaim = async (env: Env, claim: GrowthClaim, error: unknown) => {
  const retryLimit = getRuntimeConfig(env).nexonRetryLimit;
  const attempts = Number(claim.row.attempt_count) + 1;
  const retryable = error instanceof NexonRequestError
    ? error.retryable
    : (error as { retryable?: boolean } | null)?.retryable !== false;
  // A permanent profile never loses future tracking because of a transient
  // failure. retryLimit caps only the exponential delay, not total attempts.
  const exponent = Math.min(Math.max(0, attempts - 1), retryLimit - 1);
  const retryAt = retryable
    ? new Date(Date.now() + Math.min(3_600_000, 30_000 * (2 ** exponent))).toISOString()
    : null;
  const timestamp = nowIso();
  const message = error instanceof Error ? error.message : String(error);
  const failedStatement = env.DB.prepare(`
    UPDATE growth_profiles SET
      status = ?3, attempt_count = attempt_count + 1,
      next_retry_at = ?4, last_error = ?5,
      claim_token = NULL, claim_until = NULL, updated_at = ?6
    WHERE ocid = ?1 AND claim_token = ?2 AND queue_version = ?7
  `).bind(
    claim.row.ocid, claim.token, retryable ? 'retry' : 'failed', retryAt,
    message.slice(0, 1000), timestamp, claim.queueVersion,
  );
  if (error instanceof GrowthIdentityError) {
    await env.DB.batch([
      failedStatement,
      invalidateCharacterStatement(env.DB, claim.row.ocid, error.expectedName, error.checkedAt, message.slice(0, 1000)),
    ]);
    await invalidateCachedCharacterRank(error.expectedName).catch(() => undefined);
  } else {
    await failedStatement.run();
  }
  return { retryable, retryAt };
};

export const backfillGrowthBatch = async (env: Env, invocationBudget?: GrowthInvocationBudget) => {
  const invocationStartedAt = Date.now();
  const config = getRuntimeConfig(env);
  const schedulerStartedAt = Date.now();
  const scheduled = await scheduleGrowthProfiles(env.DB);
  const schedulerD1Ms = Math.max(0, Date.now() - schedulerStartedAt);
  let completed = 0;
  let retry = 0;
  let failed = 0;
  let requests = 0;
  let processed = 0;
  let eligibleD1Ms = 0;
  let claimD1Ms = 0;
  const results: unknown[] = [];
  let initialGroupsSinceDaily = 0;

  // Reselect after every bounded group so an unfinished first-generation
  // profile remains ahead of daily incremental work. Daily profiles still use
  // updated_at ordering, which keeps their existing round-robin behavior.
  while (processed < config.growthMaxBatchesPerInvocation
    && (processed === 0 || Date.now() - invocationStartedAt < config.growthInvocationBudgetMs)
    && (!invocationBudget || invocationBudget.usedRequests < invocationBudget.maxRequests)) {
    const timestamp = nowIso();
    const remainingBatchBudget = config.growthMaxBatchesPerInvocation - processed;
    const eligibleStartedAt = Date.now();
    const eligibleLimit = Math.min(config.growthProfileConcurrency, remainingBatchBudget);
    const reserveDaily = config.growthProfileConcurrency > 1
      && initialGroupsSinceDaily >= GROWTH_DAILY_RESERVE_AFTER_INITIAL_GROUPS;
    let eligibleResults: GrowthProfileRow[];
    if (reserveDaily) {
      // Select the daily reservation independently of the initial queue. A
      // single LIMIT over the initial-first ordering could never discover a
      // daily row while thousands of first-generation rows remain ahead of it.
      const daily = await env.DB.prepare(`
        SELECT * FROM growth_profiles
        WHERE last_synced_date IS NOT NULL
          AND (status = 'pending' OR (status = 'retry' AND (next_retry_at IS NULL OR next_retry_at <= ?1)))
          AND paused_at IS NULL
          AND (claim_until IS NULL OR claim_until <= ?1)
        ORDER BY
          CASE WHEN status = 'pending' THEN 0 ELSE 1 END,
          CASE WHEN status = 'pending' AND phase = 'dojang' THEN 0 ELSE 1 END,
          updated_at,
          created_at,
          ocid
        LIMIT 1
      `).bind(timestamp).all<GrowthProfileRow>();
      if (daily.results.length > 0) {
        const initialLimit = Math.max(0, eligibleLimit - 1);
        const initial = initialLimit > 0
          ? await env.DB.prepare(`
            SELECT * FROM growth_profiles
            WHERE last_synced_date IS NULL
              AND (status = 'pending' OR (status = 'retry' AND (next_retry_at IS NULL OR next_retry_at <= ?1)))
              AND paused_at IS NULL
          AND (claim_until IS NULL OR claim_until <= ?1)
            ORDER BY created_at, ocid
            LIMIT ?2
          `).bind(timestamp, initialLimit).all<GrowthProfileRow>()
          : { results: [] as GrowthProfileRow[] };
        eligibleResults = [daily.results[0], ...initial.results];
      } else {
        const eligible = await env.DB.prepare(`
          SELECT * FROM growth_profiles
          WHERE (status = 'pending' OR (status = 'retry' AND (next_retry_at IS NULL OR next_retry_at <= ?1)))
            AND paused_at IS NULL
          AND (claim_until IS NULL OR claim_until <= ?1)
          ORDER BY
            CASE
              WHEN last_synced_date IS NULL THEN 0
              WHEN status = 'pending' THEN 1
              ELSE 2
            END,
            CASE WHEN last_synced_date IS NOT NULL AND status = 'pending' AND phase = 'dojang' THEN 0 ELSE 1 END,
            CASE WHEN last_synced_date IS NULL THEN created_at ELSE updated_at END,
            created_at,
            ocid
          LIMIT ?2
        `).bind(timestamp, eligibleLimit).all<GrowthProfileRow>();
        eligibleResults = eligible.results;
      }
    } else {
      const eligible = await env.DB.prepare(`
        SELECT * FROM growth_profiles
        WHERE (status = 'pending' OR (status = 'retry' AND (next_retry_at IS NULL OR next_retry_at <= ?1)))
          AND paused_at IS NULL
          AND (claim_until IS NULL OR claim_until <= ?1)
        ORDER BY
          CASE
            WHEN last_synced_date IS NULL THEN 0
            WHEN status = 'pending' THEN 1
            ELSE 2
          END,
          CASE WHEN last_synced_date IS NOT NULL AND status = 'pending' AND phase = 'dojang' THEN 0 ELSE 1 END,
          CASE WHEN last_synced_date IS NULL THEN created_at ELSE updated_at END,
          created_at,
          ocid
        LIMIT ?2
      `).bind(timestamp, eligibleLimit).all<GrowthProfileRow>();
      eligibleResults = eligible.results;
    }
    eligibleD1Ms += Math.max(0, Date.now() - eligibleStartedAt);
    if (eligibleResults.length === 0) break;

    const includesDaily = eligibleResults.some((row) => row.last_synced_date !== null);
    initialGroupsSinceDaily = includesDaily ? 0 : initialGroupsSinceDaily + 1;
    for (let offset = 0; offset < eligibleResults.length; offset += config.growthProfileConcurrency) {
      if (processed >= config.growthMaxBatchesPerInvocation
        || (processed > 0 && Date.now() - invocationStartedAt >= config.growthInvocationBudgetMs)
        || (invocationBudget != null && invocationBudget.usedRequests >= invocationBudget.maxRequests)) break;
      const remainingBudget = invocationBudget
        ? Math.max(0, invocationBudget.maxRequests - invocationBudget.usedRequests)
        : Number.POSITIVE_INFINITY;
      if (remainingBudget <= 0) break;
      const rawRows = eligibleResults.slice(offset, offset + config.growthProfileConcurrency);
      const maxClaims = Number.isFinite(remainingBudget)
        ? Math.max(1, Math.min(rawRows.length, remainingBudget))
        : rawRows.length;
      const rows = rawRows.slice(0, maxClaims);
      const claimStartedAt = Date.now();
      const claimedRows = await Promise.all(
        rows.map((row) => claimProfile(env.DB, row, config.growthClaimLeaseSeconds)),
      );
      claimD1Ms += Math.max(0, Date.now() - claimStartedAt);
      const claims: GrowthClaim[] = [];
      for (const claim of claimedRows) {
        if (claim) claims.push(claim);
      }
      if (claims.length === 0) continue;
      const perClaimBudget = Number.isFinite(remainingBudget)
        ? Math.max(1, Math.floor(remainingBudget / claims.length))
        : Number.POSITIVE_INFINITY;
      const settled = await runWithConcurrency(
        claims,
        config.growthProfileConcurrency,
        0,
        async (claim) => {
          const claimBatchSize = Math.max(
            1,
            Math.min(config.growthBackfillBatchSize, perClaimBudget),
          );
          return claim.row.phase === 'basic'
            ? fetchBasicBatch(
                env, claim, claimBatchSize, config.growthDateConcurrency, invocationBudget,
              )
            : fetchDojangBatch(
                env, claim, claimBatchSize, config.growthDateConcurrency, invocationBudget,
              );
        },
      );
      processed += claims.length;
      for (let index = 0; index < claims.length; index += 1) {
        const outcome = settled[index];
        if (outcome.status === 'fulfilled') {
          results.push(outcome.value);
          requests += outcome.value.requests;
          if ('complete' in outcome.value && outcome.value.complete) completed += 1;
          continue;
        }
        const failure = await failGrowthClaim(env, claims[index], outcome.reason);
        if (failure.retryable) retry += 1;
        else failed += 1;
        const failedInstrumentation = (outcome.reason as {
          growthInstrumentation?: GrowthBatchFailureInstrumentation;
        })?.growthInstrumentation;
        if (failedInstrumentation) {
          requests += failedInstrumentation.requests;
        }
        results.push({
          ocid: claims[index].row.ocid,
          phase: claims[index].row.phase,
          error: outcome.reason instanceof Error ? outcome.reason.message : String(outcome.reason),
          ...(failedInstrumentation ? { instrumentation: failedInstrumentation } : {}),
        });
      }
    }
  }

  const successful = results.filter((result): result is {
    phase: 'basic' | 'dojang';
    instrumentation: {
      wallMs: number;
      d1WriteMs: number;
      d1LogicalMutations: number;
      transportAttempts: number;
      retries: number;
      requestP50Ms: number;
      requestP95Ms: number;
      limiterWaitMs: number;
      errors: { 403: number; 429: number; timeout: number; '5xx': number; rateLimit: number };
    };
  } => typeof result === 'object' && result !== null && 'instrumentation' in result);
  const phaseSummary = (phase: 'basic' | 'dojang') => {
    const batches = successful.filter((result) => result.phase === phase);
    const errors = batches.reduce((total, batch) => ({
      403: total[403] + batch.instrumentation.errors[403],
      429: total[429] + batch.instrumentation.errors[429],
      timeout: total.timeout + batch.instrumentation.errors.timeout,
      '5xx': total['5xx'] + batch.instrumentation.errors['5xx'],
      rateLimit: total.rateLimit + batch.instrumentation.errors.rateLimit,
    }), { 403: 0, 429: 0, timeout: 0, '5xx': 0, rateLimit: 0 });
    return {
      batches: batches.length,
      wallMs: batches.reduce((sum, batch) => sum + batch.instrumentation.wallMs, 0),
      d1WriteMs: batches.reduce((sum, batch) => sum + batch.instrumentation.d1WriteMs, 0),
      d1LogicalMutations: batches.reduce(
        (sum, batch) => sum + batch.instrumentation.d1LogicalMutations, 0,
      ),
      transportAttempts: batches.reduce(
        (sum, batch) => sum + batch.instrumentation.transportAttempts, 0,
      ),
      retries: batches.reduce((sum, batch) => sum + batch.instrumentation.retries, 0),
      limiterWaitMs: batches.reduce((sum, batch) => sum + batch.instrumentation.limiterWaitMs, 0),
      errors,
    };
  };
  const pendingStartedAt = Date.now();
  const pendingResult = await env.DB.prepare(`
    SELECT COUNT(*) AS count FROM growth_profiles WHERE status IN ('pending', 'retry')
  `).first<{ count: number }>();
  const pending = Number(pendingResult?.count) || 0;
  const pendingD1Ms = Math.max(0, Date.now() - pendingStartedAt);
  return {
    scheduled,
    claimed: processed,
    processed,
    completed,
    retry,
    failed,
    requests,
    results,
    instrumentation: {
      wallMs: Math.max(0, Date.now() - invocationStartedAt),
      schedulerD1Ms,
      eligibleD1Ms,
      claimD1Ms,
      pendingD1Ms,
      pending,
      stoppedBy: (invocationBudget && invocationBudget.usedRequests >= invocationBudget.maxRequests) ? 'request_budget'
        : processed >= config.growthMaxBatchesPerInvocation ? 'batch_budget'
          : Date.now() - invocationStartedAt >= config.growthInvocationBudgetMs ? 'wall_budget'
            : 'queue_empty',
      basic: phaseSummary('basic'),
      dojang: phaseSummary('dojang'),
    },
  };
};

const publicJobStatus = (row: GrowthProfileRow, now = nowIso()) => {
  if (row.claim_until && row.claim_until > now) return 'running';
  // A retry remains an active job from the browser's point of view.  Keeping
  // it pollable avoids presenting a second "generate" action while the
  // server-side scheduler waits for the next backoff window.
  if (row.status === 'retry') return 'pending';
  return row.status;
};

export const getGrowthStatus = async (db: D1Database, ocid: string) => {
  const row = await getProfile(db, ocid);
  const availableEndDate = latestAvailableGrowthDate();
  if (!row) return { tracked: false, trackingPaused: false, availableEndDate, job: null };
  const [soulSync, astraSync] = await Promise.all([
    db.prepare(`SELECT last_synced_date, claim_until, retry_at FROM growth_soul_tracking WHERE ocid = ?1`)
      .bind(ocid).first<{ last_synced_date: string | null; claim_until: string | null; retry_at: string | null }>(),
    db.prepare(`SELECT last_synced_date, claim_until, retry_at FROM growth_astra_tracking WHERE ocid = ?1`)
      .bind(ocid).first<{ last_synced_date: string | null; claim_until: string | null; retry_at: string | null }>(),
  ]);
  const equipmentStatus = (
    sync: { last_synced_date: string | null; claim_until: string | null; retry_at: string | null } | null,
    startDate: string,
  ) => {
    const targetDate = row.basic_last_synced_date;
    const lastSyncedDate = sync?.last_synced_date ?? null;
    const start = row.history_start_date && row.history_start_date > startDate ? row.history_start_date : startDate;
    const total = targetDate ? Math.max(1, Math.floor((Date.parse(`${targetDate}T00:00:00Z`)
      - Date.parse(`${start}T00:00:00Z`)) / DAY_MS) + 1) : 0;
    const processed = lastSyncedDate ? Math.max(0, Math.floor((Date.parse(`${lastSyncedDate}T00:00:00Z`)
      - Date.parse(`${start}T00:00:00Z`)) / DAY_MS) + 1) : 0;
    const status = !targetDate ? 'waiting'
      : lastSyncedDate && lastSyncedDate >= targetDate ? 'completed'
        : sync?.claim_until && sync.claim_until > nowIso() ? 'running'
          : sync?.retry_at ? 'retry' : 'pending';
    return {
      status,
      progress: status === 'completed' ? 100 : total ? Math.max(0, Math.min(100, processed / total * 100)) : 0,
      lastSyncedDate,
      targetDate,
      nextRetryAt: sync?.retry_at ?? null,
    };
  };
  const basicTotal = Math.max(1, Math.floor((Date.parse(`${row.sync_target_date}T00:00:00Z`)
    - Date.parse(`${row.scan_start_date}T00:00:00Z`)) / DAY_MS) + 1);
  const basicProcessed = row.basic_last_synced_date
    ? Math.max(0, Math.floor((Date.parse(`${row.basic_last_synced_date}T00:00:00Z`)
      - Date.parse(`${row.scan_start_date}T00:00:00Z`)) / DAY_MS) + 1)
    : 0;
  const dojangStart = row.history_start_date || row.scan_start_date;
  const dojangTotal = Math.max(1, Math.floor((Date.parse(`${row.sync_target_date}T00:00:00Z`)
    - Date.parse(`${dojangStart}T00:00:00Z`)) / DAY_MS) + 1);
  const dojangProcessed = row.dojang_last_synced_date
    ? Math.max(0, Math.floor((Date.parse(`${row.dojang_last_synced_date}T00:00:00Z`)
      - Date.parse(`${dojangStart}T00:00:00Z`)) / DAY_MS) + 1)
    : 0;
  const progress = row.phase === 'basic'
    ? (basicProcessed / basicTotal) * 50
    : 50 + (dojangProcessed / dojangTotal) * 50;
  return {
    tracked: true,
    fullHistory: row.full_history === 1,
    trackingPaused: Boolean(row.paused_at),
    scanStartDate: row.scan_start_date,
    historyStartDate: row.history_start_date,
    lastSyncedDate: row.last_synced_date,
    availableEndDate,
    status: row.status,
    progress: Math.max(0, Math.min(100, progress)),
    currentProcessingDate: row.current_processing_date,
    equipmentSync: {
      soul: equipmentStatus(soulSync, '2026-07-29'),
      astra: equipmentStatus(astraSync, '2026-07-15'),
    },
    job: {
      status: publicJobStatus(row),
      phase: row.phase,
      lastProcessedDate: row.phase === 'basic' ? row.basic_last_synced_date : row.dojang_last_synced_date,
      error: row.last_error,
      nextRetryAt: row.next_retry_at,
    },
  };
};

interface DojangEventDetails {
  beforeFloor: number;
  beforeTime: number;
  afterFloor: number;
  afterTime: number;
}

const event = (
  date: string,
  type: string,
  from: unknown,
  to: unknown,
  title?: string,
  dojang?: DojangEventDetails,
) => ({
  date,
  type,
  title,
  from: String(from ?? ''),
  to: String(to ?? ''),
  ...(dojang ? { dojang } : {}),
});

const dojangRecord = (floorValue: unknown, timeValue: unknown) => {
  const floor = Number(floorValue);
  const time = Number(timeValue);
  if (!Number.isSafeInteger(floor) || floor <= 0 || !Number.isSafeInteger(time) || time <= 0) return null;
  return { floor, time };
};

interface GrowthSoulEventRow {
  snapshot_date: string;
  event_type: string;
  before_value: string;
  after_value: string;
}

interface GrowthAstraEventRow {
  snapshot_date: string;
  before_value: string;
  after_value: string;
}

const buildGrowthEvents = (
  snapshots: GrowthSnapshotRow[],
  previousSnapshot: GrowthSnapshotRow | undefined,
  soulEvents: GrowthSoulEventRow[],
  astraEvents: GrowthAstraEventRow[],
) => {
  const destinyPhase2Date = soulEvents
    .find((row) => row.event_type === 'destiny_phase2')?.snapshot_date;
  const events: ReturnType<typeof event>[] = [];
  for (let index = 0; index < snapshots.length; index += 1) {
    const previous = snapshots[index - 1] || previousSnapshot;
    const current = snapshots[index];
    if (!previous) continue;
    if (current.character_level !== previous.character_level) {
      events.push(event(current.snapshot_date, 'level', previous.character_level, current.character_level));
    }
    if (current.character_name !== previous.character_name) {
      events.push(event(current.snapshot_date, 'name', previous.character_name, current.character_name));
    }
    if (current.job_name !== previous.job_name) {
      events.push(event(current.snapshot_date, 'class', previous.job_name, current.job_name));
    }
    if (current.world_name !== previous.world_name) {
      events.push(event(current.snapshot_date, 'world', previous.world_name, current.world_name));
    }
    if ((current.guild_name || '') !== (previous.guild_name || '')) {
      events.push(event(current.snapshot_date, 'guild', previous.guild_name, current.guild_name));
    }
    const previousLiberation = previous.liberation_status?.trim() || null;
    const currentLiberation = current.liberation_status?.trim() || null;
    if (previousLiberation && currentLiberation && currentLiberation !== previousLiberation
      && !(previousLiberation === '2' && currentLiberation === '3'
        && current.snapshot_date === destinyPhase2Date)) {
      events.push(event(current.snapshot_date, 'liberation', previousLiberation, currentLiberation));
    }
    const previousDojang = dojangRecord(previous.dojang_best_floor, previous.dojang_best_time);
    const currentDojang = dojangRecord(current.dojang_best_floor, current.dojang_best_time);
    if (previousDojang && currentDojang && previousDojang.floor !== currentDojang.floor) {
      events.push(event(
        current.snapshot_date,
        'dojang',
        `${previousDojang.floor}F`,
        `${currentDojang.floor}F`,
        '武陵最高樓層變化',
        {
          beforeFloor: previousDojang.floor,
          beforeTime: previousDojang.time,
          afterFloor: currentDojang.floor,
          afterTime: currentDojang.time,
        },
      ));
    } else if (previousDojang && currentDojang
      && currentDojang.floor === previousDojang.floor
      && currentDojang.time < previousDojang.time) {
      events.push(event(
        current.snapshot_date,
        'dojang',
        `${previousDojang.time}秒`,
        `${currentDojang.time}秒`,
        '武陵最佳時間刷新',
        {
          beforeFloor: previousDojang.floor,
          beforeTime: previousDojang.time,
          afterFloor: currentDojang.floor,
          afterTime: currentDojang.time,
        },
      ));
    }
  }
  for (const soulEvent of soulEvents) {
    events.push(event(soulEvent.snapshot_date, soulEvent.event_type, soulEvent.before_value, soulEvent.after_value));
  }
  for (const astraEvent of astraEvents) {
    events.push(event(astraEvent.snapshot_date, 'astra_acquired', astraEvent.before_value, astraEvent.after_value));
  }
  events.sort((left, right) => left.date.localeCompare(right.date));
  return events;
};

export const getGrowthEventsPage = async (db: D1Database, ocid: string, page: number) => {
  const profile = await getProfile(db, ocid);
  if (!profile) return null;
  const [snapshotResult, soulEvents, astraEvents] = await Promise.all([
    db.prepare(`
      SELECT * FROM growth_snapshots
      WHERE ocid = ?1
      ORDER BY snapshot_date ASC
    `).bind(ocid).all<GrowthSnapshotRow>(),
    db.prepare(`
      SELECT snapshot_date, event_type, before_value, after_value FROM growth_soul_events
      WHERE ocid = ?1
      ORDER BY snapshot_date ASC
    `).bind(ocid).all<GrowthSoulEventRow>(),
    db.prepare(`
      SELECT snapshot_date, before_value, after_value FROM growth_astra_events
      WHERE ocid = ?1
      ORDER BY snapshot_date ASC
    `).bind(ocid).all<GrowthAstraEventRow>(),
  ]);
  const chronological = buildGrowthEvents(
    snapshotResult.results,
    undefined,
    soulEvents.results,
    astraEvents.results,
  );
  const events = chronological
    .map((item, index) => ({ item, index }))
    .sort((left, right) => right.item.date.localeCompare(left.item.date) || left.index - right.index)
    .map(({ item }) => item);
  const total = events.length;
  const totalPages = Math.max(1, Math.ceil(total / GROWTH_EVENT_PAGE_SIZE));
  const currentPage = Math.min(Math.max(page, 1), totalPages);
  const start = (currentPage - 1) * GROWTH_EVENT_PAGE_SIZE;
  return {
    ocid,
    page: currentPage,
    pageSize: GROWTH_EVENT_PAGE_SIZE,
    total,
    totalPages,
    events: events.slice(start, start + GROWTH_EVENT_PAGE_SIZE),
    historyStartDate: profile.history_start_date,
    lastSyncedDate: profile.last_synced_date,
  };
};

export const growthHistoryRangeDecision = async (
  db: D1Database,
  ocid: string,
  start: string,
  end: string,
) => {
  const startTime = Date.parse(`${start}T00:00:00Z`);
  const endTime = Date.parse(`${end}T00:00:00Z`);
  if (!Number.isFinite(startTime) || !Number.isFinite(endTime) || endTime < startTime) return 'invalid' as const;
  const span = endTime - startTime;
  if (span <= 366 * DAY_MS) return 'ok' as const;
  const profile = await getProfile(db, ocid);
  const floor = Date.parse(`${GROWTH_HISTORY_START_DATE}T00:00:00Z`);
  if (profile?.full_history === 1 && start >= GROWTH_HISTORY_START_DATE && span <= endTime - floor) {
    return 'ok' as const;
  }
  return profile?.full_history === 1 ? 'invalid' as const : 'too_long' as const;
};

export const getGrowthHistory = async (db: D1Database, ocid: string, start: string, end: string) => {
  const profile = await getProfile(db, ocid);
  if (!profile) return null;
  const [result, previousResult, soulEvents, astraEvents] = await Promise.all([db.prepare(`
    SELECT * FROM growth_snapshots
    WHERE ocid = ?1 AND snapshot_date >= ?2 AND snapshot_date <= ?3
    ORDER BY snapshot_date ASC
  `).bind(ocid, start, end).all<GrowthSnapshotRow>(), db.prepare(`
    SELECT * FROM growth_snapshots
    WHERE ocid = ?1 AND snapshot_date < ?2
    ORDER BY snapshot_date DESC
    LIMIT 1
  `).bind(ocid, start).all<GrowthSnapshotRow>(), db.prepare(`
    SELECT snapshot_date, event_type, before_value, after_value FROM growth_soul_events
    WHERE ocid = ?1 AND snapshot_date >= ?2 AND snapshot_date <= ?3
    ORDER BY snapshot_date ASC
  `).bind(ocid, start, end).all<{
    snapshot_date: string; event_type: string; before_value: string; after_value: string;
  }>(), db.prepare(`
    SELECT snapshot_date, before_value, after_value FROM growth_astra_events
    WHERE ocid = ?1 AND snapshot_date >= ?2 AND snapshot_date <= ?3
  `).bind(ocid, start, end).all<{
    snapshot_date: string; before_value: string; after_value: string;
  }>()]);
  const snapshots = result.results;
  const previousSnapshot = previousResult.results[0];
  const days = snapshots.map((row, index) => {
    const previous = snapshots[index - 1] || previousSnapshot;
    const sameLevel = previous && row.character_level === previous.character_level;
    const expGain = sameLevel ? Math.max(0, row.character_exp - previous.character_exp) : 0;
    return {
      date: row.snapshot_date,
      level: row.character_level,
      exp: String(row.character_exp),
      expRate: String(row.character_exp_rate),
      expGain: String(expGain),
      expPending: !previous || !sameLevel,
      growthPercent: sameLevel ? row.character_exp_rate - previous.character_exp_rate : null,
      growthBucket: 0,
      active: Boolean(previous && sameLevel && expGain > 0),
      name: row.character_name,
      world: row.world_name,
      class: row.job_name,
      guild: row.guild_name || '',
      liberationStatus: row.liberation_status ?? '',
      dojangBestFloor: row.dojang_best_floor,
      dojangBestTime: row.dojang_best_time,
      dojangRecordDate: row.dojang_record_date,
    };
  });
  const positiveGains = days.filter((day) => !day.expPending && Number(day.expGain) > 0)
    .map((day) => Number(day.expGain)).sort((left, right) => left - right);
  for (const day of days) {
    const gain = Number(day.expGain);
    if (day.expPending || gain <= 0 || positiveGains.length === 0) continue;
    const rank = positiveGains.filter((value) => value <= gain).length;
    day.growthBucket = Math.max(1, Math.min(4, Math.ceil((rank / positiveGains.length) * 4)));
  }
  const events = buildGrowthEvents(
    snapshots,
    previousSnapshot,
    soulEvents.results,
    astraEvents.results,
  );
  const activeDays = days.filter((day) => day.active).length;
  let longestStreak = 0;
  let streak = 0;
  for (const day of days) {
    streak = day.active ? streak + 1 : 0;
    longestStreak = Math.max(longestStreak, streak);
  }
  const bestDay = days.reduce<{ date: string; expGain: string } | null>((best, day) => (
    !day.expPending && Number(day.expGain) > Number(best?.expGain || 0)
      ? { date: day.date, expGain: day.expGain }
      : best
  ), null);
  const first = snapshots[0];
  const last = snapshots.at(-1);
  return {
    server: 'tms', ocid, start, end, days,
    stats: {
      activeDays,
      longestStreak,
      levelGain: first && last ? last.character_level - first.character_level : 0,
      bestDay,
    },
    events,
    fullHistory: profile.full_history === 1,
    scanStartDate: profile.scan_start_date,
    historyStartDate: profile.history_start_date,
    lastSyncedDate: profile.last_synced_date,
    availableEndDate: latestAvailableGrowthDate(),
    exactCrossLevelExpGain: false,
  };
};
