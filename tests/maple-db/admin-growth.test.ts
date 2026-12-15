import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onRequestGet as getGrowthAdmin, onRequest as growthAdminMethod } from '../../functions/api/admin/growth';
import { onRequestPost as grantFullHistory } from '../../functions/api/admin/growth/full-history';
import { onRequestGet as getAdminSession, onRequest as adminSessionMethod } from '../../functions/api/admin/session';
import type { Env } from '../../functions/_shared/env';
import { createTestD1 } from './sqlite-d1';

const PASSWORD = 'test-survey-admin-secret';
let local: ReturnType<typeof createTestD1>;
let env: Env;

beforeEach(() => {
  local = createTestD1();
  env = {
    DB: local.db,
    SURVEY_ADMIN_SECRET: PASSWORD,
    NEXON_API_KEY: 'test-only',
    NEXON_RETRY_LIMIT: '1',
    NEXON_REQUEST_TIMEOUT_MS: '1000',
  } as Env;
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    const ocid = new URL(String(input)).searchParams.get('ocid');
    const accessFlag = ocid === 'idle' ? 'false' : ocid === 'kept' ? 'true' : null;
    return Response.json(accessFlag == null ? {} : { access_flag: accessFlag });
  }));
});
afterEach(() => { local.sqlite.close(); vi.unstubAllGlobals(); });

const request = (search = '', password: string | null = PASSWORD) => new Request(`https://example.test/api/admin/growth${search}`, {
  headers: password === null ? {} : { authorization: `Bearer ${password}` },
});
const get = (search = '') => getGrowthAdmin({ env, request: request(search) } as never);
interface AdminData {
  summary: { totalProfiles: number; generatedReports: number; syncingProfiles: number; failedProfiles: number; pausedProfiles: number };
  total: number;
  reports: { ocid: string }[];
}
const data = async (search = '') => (await get(search)).json() as Promise<AdminData>;
const addProfile = (id: string, name: string, status = 'completed', claimUntil: string | null = null) => {
  local.sqlite.prepare(`
    INSERT INTO growth_profiles (ocid, character_name, scan_start_date, history_start_date,
      last_synced_date, sync_target_date, status, created_at, updated_at, claim_until, claim_token, last_error)
    VALUES (?, ?, '2026-10-01', '2026-10-01', '2026-10-06', '2026-10-07', ?,
      '2026-10-01T00:00:00.000Z', '2026-10-08T05:00:00.000Z', ?, 'private-claim', 'private-diagnostic')
  `).run(id, name, status, claimUntil);
};
const addSnapshot = (id: string, date: string, updatedAt: string, name = '目前角色名稱') => {
  local.sqlite.prepare(`
    INSERT INTO growth_snapshots (ocid, snapshot_date, source_date, character_name, world_name, job_name,
      character_level, character_exp, character_exp_rate, fetched_at, updated_at)
    VALUES (?, ?, ?, ?, '艾麗亞', '卡蒂娜', 280, 12345, 12.5, ?, ?)
  `).run(id, date, date, name, updatedAt, updatedAt);
};

describe('shared administrator authorization', () => {
  it('validates the existing survey password without querying either database', async () => {
    const prepare = vi.spyOn(local.db, 'prepare');
    const response = await getAdminSession({ env, request: request() } as never);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ authenticated: true });
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(prepare).not.toHaveBeenCalled();
  });

  it.each([null, 'wrong-password'])('rejects password %s before querying any data', async (password) => {
    const prepare = vi.spyOn(local.db, 'prepare');
    for (const handler of [getAdminSession, getGrowthAdmin]) {
      const response = await handler({ env, request: request('', password) } as never);
      expect(response.status).toBe(401);
      expect(response.headers.get('cache-control')).toBe('no-store');
    }
    expect(prepare).not.toHaveBeenCalled();
  });

  it('supports only GET for both new administration endpoints', () => {
    for (const handler of [growthAdminMethod, adminSessionMethod]) {
      const response = handler();
      expect(response.status).toBe(405);
      expect(response.headers.get('allow')).toBe('GET');
    }
  });
});

describe('read-only growth report administration', () => {
  it('shows why an idle profile paused and does not treat that pause as a sync or a permanent profile', async () => {
    addProfile('idle', '久未查詢', 'pending');
    addSnapshot('idle', '2026-10-06', '2026-10-07T01:00:00.000Z', '久未查詢');
    local.sqlite.prepare(`
      UPDATE growth_profiles
      SET paused_at='2026-12-10T00:00:00.000Z', last_queried_at='2026-11-01T00:00:00.000Z'
      WHERE ocid='idle'
    `).run();
    addProfile('kept', '永久回補角色', 'completed');
    local.sqlite.prepare(`UPDATE growth_profiles SET full_history=1, last_queried_at='2026-10-01T00:00:00.000Z' WHERE ocid='kept'`).run();

    const body = await data();
    expect(body.summary).toMatchObject({ totalProfiles: 2, syncingProfiles: 0, pausedProfiles: 1, failedProfiles: 0 });
    const paused = body.reports.find((row) => row.ocid === 'idle');
    expect(paused).toMatchObject({
      status: 'paused',
      lastQueriedAt: '2026-11-01T00:00:00.000Z',
      recentLogin: false,
      stopReason: expect.stringContaining('超過一個月沒有查詢'),
    });
    expect(body.reports.find((row) => row.ocid === 'kept')).toMatchObject({
      status: 'completed',
      fullHistory: true,
      recentLogin: true,
      stopReason: null,
    });
    expect((await data('?status=paused')).reports.map((row) => row.ocid)).toEqual(['idle']);
    expect((await data('?history=permanent')).reports.map((row) => row.ocid)).toEqual(['kept']);
    expect(JSON.stringify(body)).not.toContain('private-diagnostic');
  });

  it('exposes a public stopped reason without returning raw diagnostics', async () => {
    addProfile('stopped', '舊名字', 'failed');
    local.sqlite.prepare(`UPDATE growth_profiles SET last_error=? WHERE ocid='stopped'`)
      .run('角色已改名為「新名字」 private-diagnostic');
    const body = await (await get()).json() as { reports: Array<{ stopReason: string }> };
    expect(body.reports[0].stopReason).toBe('角色已改名或已失效，已停止自動更新');
    expect(JSON.stringify(body)).not.toContain('private-diagnostic');
  });
  it('uses actual snapshot writes as the report update time and prefers the latest historical identity', async () => {
    addProfile('a', '過去角色名稱');
    local.sqlite.prepare(`
      INSERT INTO characters (ocid, character_name, normalized_name, world_name, job_name, level,
        character_image, first_seen_at, last_seen_at)
      VALUES ('a', '目前角色名稱', '目前角色名稱', '艾麗亞', '卡蒂娜', 280,
        'https://example.test/character.png', '2026-10-01T00:00:00.000Z', '2026-10-07T00:00:00.000Z')
    `).run();
    addSnapshot('a', '2026-10-06', '2026-10-07T01:00:00.000Z');
    addSnapshot('a', '2026-10-07', '2026-10-07T03:00:00.000Z');
    // Repairing an older day is still a report update. Queue claims/profile
    // bookkeeping on Oct 8 must not change the reported content update time.
    local.sqlite.prepare("UPDATE growth_snapshots SET updated_at = '2026-10-07T06:00:00.000Z' WHERE snapshot_date = '2026-10-06'").run();
    const response = await get();
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const body = await response.json() as AdminData;
    expect(body.reports).toEqual([expect.objectContaining({
      ocid: 'a', characterName: '目前角色名稱', worldName: '艾麗亞', jobName: '卡蒂娜', level: 280,
      characterImage: 'https://example.test/character.png',
      recentLogin: null,
      reportUpdatedAt: '2026-10-07T06:00:00.000Z', latestSnapshotDate: '2026-10-07',
      lastSyncedDate: '2026-10-06', snapshotCount: 2, status: 'completed',
    })]);
    expect(JSON.stringify(body)).not.toContain('private-claim');
    expect(JSON.stringify(body)).not.toContain('private-diagnostic');
  });

  it('retains generated reports during daily refresh/retry/failure and identifies profiles awaiting their first report', async () => {
    addProfile('a', '每日同步', 'pending'); addSnapshot('a', '2026-10-06', '2026-10-07T01:00:00.000Z');
    addProfile('b', '重試角色', 'retry'); addSnapshot('b', '2026-10-06', '2026-10-07T01:00:00.000Z');
    addProfile('c', '失敗角色', 'failed'); addSnapshot('c', '2026-10-06', '2026-10-07T01:00:00.000Z');
    addProfile('d', '新角色', 'pending');
    const all = await data();
    expect(all.summary).toEqual({ totalProfiles: 4, generatedReports: 3, syncingProfiles: 3, failedProfiles: 1, pausedProfiles: 0 });
    const generated = await data('?report=generated');
    expect(generated.total).toBe(3);
    const waiting = await data('?report=waiting');
    expect(waiting.total).toBe(1);
    expect(waiting.reports[0]).toMatchObject({ ocid: 'd', characterName: '新角色', reportUpdatedAt: null, latestSnapshotDate: null, snapshotCount: 0 });
    expect(waiting.summary).toEqual(all.summary);
  });

  it('shows a live lease as running while expired leases remain pending', async () => {
    addProfile('a', '執行角色', 'pending', new Date(Date.now() + 60_000).toISOString());
    addProfile('b', '等待角色', 'pending', new Date(Date.now() - 60_000).toISOString());
    addProfile('c', '重試角色', 'retry');
    expect((await data('?status=running')).reports.map((row) => row.ocid)).toEqual(['a']);
    expect((await data('?status=pending')).reports.map((row) => row.ocid)).toEqual(['b']);
    expect((await data('?status=retry')).reports.map((row) => row.ocid)).toEqual(['c']);
  });

  it('combines search, generated-report and status filters and searches literal SQL wildcard characters', async () => {
    addProfile('abcd', '測試角色', 'retry');
    addSnapshot('abcd', '2026-10-06', '2026-10-07T01:00:00.000Z', '百分比%_\\角色');
    addProfile('efgh', '普通角色', 'completed');
    addSnapshot('efgh', '2026-10-06', '2026-10-07T01:00:00.000Z', '普通角色');
    const search = `?query=${encodeURIComponent('%_\\')}&report=generated&status=retry`;
    const result = await data(search);
    expect(result.total).toBe(1);
    expect(result.reports[0].ocid).toBe('abcd');
    expect((await data('?query=ABCD')).total).toBe(1);
    expect((await data('?query=%27%20OR%201%3D1--')).total).toBe(0);
  });

  it('paginates in report-update order and determines the last page from the filtered total', async () => {
    addProfile('a', '舊報告'); addSnapshot('a', '2026-10-06', '2026-10-07T01:00:00.000Z');
    addProfile('b', '新報告'); addSnapshot('b', '2026-10-06', '2026-10-07T02:00:00.000Z');
    addProfile('c', '未生成', 'pending');
    const first = await data('?report=generated&limit=1');
    expect(first).toMatchObject({ total: 2, offset: 0, limit: 1, hasMore: true });
    expect(first.reports[0].ocid).toBe('b');
    const last = await data('?report=generated&limit=1&offset=1');
    expect(last).toMatchObject({ total: 2, offset: 1, limit: 1, hasMore: false });
    expect(last.reports[0].ocid).toBe('a');
  });

  it('returns an empty summary when no reports have been requested', async () => {
    expect(await (await get()).json()).toMatchObject({
      summary: { totalProfiles: 0, generatedReports: 0, syncingProfiles: 0, failedProfiles: 0, pausedProfiles: 0 },
      total: 0, reports: [], hasMore: false,
    });
  });

  it.each(['?limit=0', '?limit=101', '?limit=1.5', '?offset=-1', '?offset=Infinity', '?report=invalid', '?status=invalid', '?history=invalid', `?query=${'a'.repeat(101)}`])('rejects invalid parameters %s before querying', async (search) => {
    const prepare = vi.spyOn(local.db, 'prepare');
    expect((await get(search)).status).toBe(400);
    expect(prepare).not.toHaveBeenCalled();
  });

  it('lets an administrator grant permanent full history for one character', async () => {
    addProfile('a3e399217d603631033dd65ebaa08275', '永久回補角色', 'completed');
    const denied = await grantFullHistory({
      env,
      request: new Request('https://example.test/api/admin/growth/full-history', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ocid: 'a3e399217d603631033dd65ebaa08275' }),
      }),
    } as never);
    expect(denied.status).toBe(401);

    const granted = await grantFullHistory({
      env,
      request: new Request('https://example.test/api/admin/growth/full-history', {
        method: 'POST',
        headers: { authorization: `Bearer ${PASSWORD}`, 'content-type': 'application/json' },
        body: JSON.stringify({ characterName: '永久回補角色' }),
      }),
    } as never);
    expect(granted.status).toBe(200);
    expect(await granted.json()).toMatchObject({
      ocid: 'a3e399217d603631033dd65ebaa08275',
      characterName: '永久回補角色',
      fullHistory: true,
      scanStartDate: '2025-10-15',
      rewound: true,
      created: false,
    });
    const listed = await data();
    expect(listed.reports[0]).toMatchObject({ fullHistory: true, scanStartDate: '2025-10-15' });
  });

  it('reads live login status without writing either database', async () => {
    addProfile('a', '追蹤角色'); addSnapshot('a', '2026-10-06', '2026-10-07T01:00:00.000Z');
    const before = local.sqlite.prepare('SELECT total_changes() AS changes').get();
    const surveyPrepare = vi.fn(() => { throw new Error('survey database must not be accessed'); });
    env.SURVEY_DB = { prepare: surveyPrepare } as unknown as D1Database;
    expect((await get()).status).toBe(200);
    expect(local.sqlite.prepare('SELECT total_changes() AS changes').get()).toEqual(before);
    expect(surveyPrepare).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(vi.mocked(fetch).mock.calls[0]?.[0]).toBe(
      'https://open.api.nexon.com/maplestorytw/v1/character/basic?ocid=a',
    );
  });
});
