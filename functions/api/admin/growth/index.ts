import type { AppPagesFunction, Env } from '../../../_shared/env';
import { requireSurveyAdmin } from '../../../_shared/admin-auth';
import { errorResponse, HttpError, json, methodNotAllowed } from '../../../_shared/http';
import { fetchNexonJson, runWithConcurrency } from '../../../_shared/nexon-client';
import { getRuntimeConfig } from '../../../_shared/runtime-config';

type ReportFilter = 'all' | 'generated' | 'waiting';
type HistoryFilter = 'all' | 'permanent';
type SyncStatus = 'pending' | 'running' | 'retry' | 'completed' | 'failed' | 'paused';

interface GrowthAdminRow {
  ocid: string;
  character_name: string;
  world_name: string;
  job_name: string;
  character_level: number | null;
  created_at: string;
  history_start_date: string | null;
  last_synced_date: string | null;
  sync_target_date: string;
  sync_status: SyncStatus;
  stop_reason: string | null;
  next_retry_at: string | null;
  full_history: number;
  scan_start_date: string;
  paused_at: string | null;
  last_queried_at: string | null;
  latest_snapshot_date: string | null;
  report_updated_at: string | null;
  snapshot_count: number;
  character_image: string | null;
}

const profileJoins = `
  FROM growth_profiles p
  LEFT JOIN characters c ON c.ocid = p.ocid
  LEFT JOIN growth_snapshots s ON s.ocid = p.ocid
    AND s.snapshot_date = (SELECT MAX(snapshot_date) FROM growth_snapshots WHERE ocid = p.ocid)
`;
const hasReport = 'EXISTS (SELECT 1 FROM growth_snapshots WHERE ocid = p.ocid)';
const soulPending = `p.basic_last_synced_date IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM growth_soul_tracking s
  WHERE s.ocid = p.ocid AND s.last_synced_date >= p.basic_last_synced_date
)`;
const astraPending = `p.basic_last_synced_date IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM growth_astra_tracking a
  WHERE a.ocid = p.ocid AND (a.has_astra = 1 OR a.last_synced_date >= p.basic_last_synced_date)
)`;
const equipmentPending = `(${soulPending} OR ${astraPending})`;
const equipmentRunning = `p.basic_last_synced_date IS NOT NULL AND (
  EXISTS (SELECT 1 FROM growth_soul_tracking s WHERE s.ocid = p.ocid
    AND (s.last_synced_date IS NULL OR s.last_synced_date < p.basic_last_synced_date)
    AND s.claim_until > ?1)
  OR EXISTS (SELECT 1 FROM growth_astra_tracking a WHERE a.ocid = p.ocid
    AND a.has_astra = 0 AND (a.last_synced_date IS NULL OR a.last_synced_date < p.basic_last_synced_date)
    AND a.claim_until > ?1)
)`;
const equipmentRetry = `p.basic_last_synced_date IS NOT NULL AND (
  EXISTS (SELECT 1 FROM growth_soul_tracking s WHERE s.ocid = p.ocid
    AND (s.last_synced_date IS NULL OR s.last_synced_date < p.basic_last_synced_date)
    AND s.retry_at IS NOT NULL)
  OR EXISTS (SELECT 1 FROM growth_astra_tracking a WHERE a.ocid = p.ocid
    AND a.has_astra = 0 AND (a.last_synced_date IS NULL OR a.last_synced_date < p.basic_last_synced_date)
    AND a.retry_at IS NOT NULL)
)`;
const syncStatus = `CASE
  WHEN p.paused_at IS NOT NULL THEN 'paused'
  WHEN (p.status IN ('pending', 'retry') AND p.claim_until > ?1) OR ${equipmentRunning} THEN 'running'
  WHEN p.status = 'retry' OR ${equipmentRetry} THEN 'retry'
  WHEN p.status = 'pending' OR ${equipmentPending} THEN 'pending'
  ELSE p.status END`;

const recentLoginFromAccessFlag = (value: unknown) => {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  return null;
};

const recentLoginsForPage = async (env: Env, ocids: string[]) => {
  const flags = new Map<string, boolean | null>();
  const config = getRuntimeConfig(env);
  await runWithConcurrency(ocids, config.nexonConcurrency, 0, async (ocid) => {
    try {
      const basic = await fetchNexonJson<{ access_flag?: unknown }>(
        env,
        `/character/basic?ocid=${encodeURIComponent(ocid)}`,
      );
      flags.set(ocid, recentLoginFromAccessFlag(basic.access_flag));
    } catch {
      flags.set(ocid, null);
    }
  });
  return flags;
};

const integerParam = (value: string | null, fallback: number, min: number, max: number) => {
  if (value === null) return fallback;
  const parsed = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
    throw new HttpError(400, 'invalid_pagination', '分頁參數格式不正確');
  }
  return parsed;
};

export const onRequestGet: AppPagesFunction = async ({ env, request }) => {
  try {
    // Authenticate before reading the database. Login rings use the same live
    // official basic response as the character page, and this endpoint never
    // writes tracking data.
    requireSurveyAdmin(request, env);
    const params = new URL(request.url).searchParams;
    const query = (params.get('query') || '').trim();
    const report = (params.get('report') || 'all') as ReportFilter;
    const status = params.get('status') || 'all';
    const history = (params.get('history') || 'all') as HistoryFilter;
    if (query.length > 100) throw new HttpError(400, 'invalid_query', '搜尋文字最多 100 個字');
    if (!['all', 'generated', 'waiting'].includes(report)
      || !['all', 'pending', 'running', 'retry', 'completed', 'failed', 'paused'].includes(status)
      || !['all', 'permanent'].includes(history)) {
      throw new HttpError(400, 'invalid_filter', '篩選條件格式不正確');
    }
    const limit = integerParam(params.get('limit'), 50, 1, 100);
    const offset = integerParam(params.get('offset'), 0, 0, 10_000_000);
    const checkedAt = new Date().toISOString();
    const values: (string | number)[] = [checkedAt];
    const conditions = ['?1 IS NOT NULL'];
    const bind = (value: string | number) => {
      values.push(value);
      return `?${values.length}`;
    };
    if (query) {
      const pattern = bind(`%${query.replace(/[\\%_]/g, '\\$&')}%`);
      conditions.push(`(p.character_name LIKE ${pattern} ESCAPE '\\'
        OR c.character_name LIKE ${pattern} ESCAPE '\\'
        OR s.character_name LIKE ${pattern} ESCAPE '\\'
        OR p.ocid LIKE ${pattern} ESCAPE '\\')`);
    }
    if (report === 'generated') conditions.push(hasReport);
    if (report === 'waiting') conditions.push(`NOT ${hasReport}`);
    if (status !== 'all') conditions.push(`(${syncStatus}) = ${bind(status)}`);
    if (history === 'permanent') conditions.push('p.full_history = 1');
    const where = `WHERE ${conditions.join(' AND ')}`;
    const limitParam = `?${values.length + 1}`;
    const offsetParam = `?${values.length + 2}`;

    const [summary, matched, page] = await Promise.all([
      env.DB.prepare(`
        SELECT COUNT(*) AS totalProfiles,
          COALESCE(SUM(${hasReport}), 0) AS generatedReports,
          COALESCE(SUM(p.paused_at IS NULL AND (p.status IN ('pending', 'retry') OR ${equipmentPending})), 0) AS syncingProfiles,
          COALESCE(SUM(p.status = 'failed'), 0) AS failedProfiles,
          COALESCE(SUM(p.paused_at IS NOT NULL), 0) AS pausedProfiles
        FROM growth_profiles p
      `).first<{
        totalProfiles: number;
        generatedReports: number;
        syncingProfiles: number;
        failedProfiles: number;
        pausedProfiles: number;
      }>(),
      env.DB.prepare(`SELECT COUNT(*) AS total ${profileJoins} ${where}`)
        .bind(...values).first<{ total: number }>(),
      env.DB.prepare(`
        SELECT p.ocid,
          COALESCE(NULLIF(s.character_name, ''), NULLIF(c.character_name, ''), p.character_name) AS character_name,
          COALESCE(s.world_name, c.world_name, '') AS world_name,
          COALESCE(s.job_name, c.job_name, '') AS job_name,
          COALESCE(s.character_level, c.level) AS character_level,
          NULLIF(c.character_image, '') AS character_image,
          p.created_at, p.history_start_date, p.last_synced_date, p.sync_target_date,
          p.full_history, p.scan_start_date, p.paused_at, p.last_queried_at,
          ${syncStatus} AS sync_status, p.next_retry_at,
          CASE
            WHEN p.paused_at IS NOT NULL THEN '超過一個月沒有查詢，已暫停追蹤。已保存的紀錄仍在；玩家按下「繼續追蹤成長報告」後，會從上次停下的日期繼續，且仍只補近一年。永久回補角色不受此限制。'
            WHEN p.status = 'failed' AND (
              p.last_error LIKE '角色已改名為%' OR p.last_error LIKE '此名字已不再對應原角色%'
              OR p.last_error LIKE '舊名字已無法查詢%' OR p.last_error LIKE '官方已無法確認此角色%'
            ) THEN '角色已改名或已失效，已停止自動更新'
            ELSE NULL
          END AS stop_reason,
          s.snapshot_date AS latest_snapshot_date,
          (SELECT MAX(updated_at) FROM growth_snapshots WHERE ocid = p.ocid) AS report_updated_at,
          (SELECT COUNT(*) FROM growth_snapshots WHERE ocid = p.ocid) AS snapshot_count
        ${profileJoins} ${where}
        ORDER BY report_updated_at DESC, p.created_at DESC, p.ocid ASC
        LIMIT ${limitParam} OFFSET ${offsetParam}
      `).bind(...values, limit, offset).all<GrowthAdminRow>(),
    ]);
    const total = Number(matched?.total) || 0;
    const recentLogins = await recentLoginsForPage(env, page.results.map((row) => row.ocid));
    return json({
      summary: summary || { totalProfiles: 0, generatedReports: 0, syncingProfiles: 0, failedProfiles: 0, pausedProfiles: 0 },
      query, report, status, history, total, limit, offset,
      hasMore: offset + page.results.length < total,
      checkedAt,
      reports: page.results.map((row) => ({
        ocid: row.ocid,
        characterName: row.character_name,
        worldName: row.world_name,
        jobName: row.job_name,
        level: row.character_level,
        characterImage: row.character_image,
        createdAt: row.created_at,
        historyStartDate: row.history_start_date,
        lastSyncedDate: row.last_synced_date,
        syncTargetDate: row.sync_target_date,
        fullHistory: row.full_history === 1,
        scanStartDate: row.scan_start_date,
        pausedAt: row.paused_at,
        lastQueriedAt: row.last_queried_at,
        recentLogin: recentLogins.get(row.ocid) ?? null,
        status: row.sync_status,
        stopReason: row.stop_reason,
        nextRetryAt: row.next_retry_at,
        latestSnapshotDate: row.latest_snapshot_date,
        reportUpdatedAt: row.report_updated_at,
        snapshotCount: row.snapshot_count,
      })),
    });
  } catch (error) {
    return errorResponse(error);
  }
};

export const onRequest = () => methodNotAllowed(['GET']);
