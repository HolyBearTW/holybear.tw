import { beforeEach, describe, expect, it, vi } from 'vitest';
import { onRequest as previewGate } from '../../functions/_middleware';
import { onRequestGet as getSurveyAdmin } from '../../functions/api/admin/survey';
import { createTestD1 } from './sqlite-d1';
import { onRequestDelete as deleteSurveyResponse, onRequestPatch as moderateSurvey } from '../../functions/api/admin/survey/[id]';
import { onRequestPost as submitSurvey } from '../../functions/api/survey';
import { onRequestPost as recordSurveyEvent } from '../../functions/api/survey/events';
import { onRequest as surveyMethod } from '../../functions/api/survey';
import { classifySurveyFeedback, createSurveyIpFingerprint, deriveSurveyRiskFlags, recordSurveyAbuseEvent } from '../../functions/_shared/survey';

const validBody = {
  anonymousId: '11111111-1111-4111-8111-111111111111',
  usageFrequency: 'frequent',
  satisfactionScore: 5,
  supportContinue: 'support',
  futureUseIntent: 'will',
  improvementFeedback: '希望增加更多比較圖表',
  otherFeedback: '謝謝維護工具',
  contactEmail: null,
};

const makeRequest = (body: Record<string, unknown> = validBody, headers: Record<string, string> = {}) => new Request('https://holybear.tw/api/survey', {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-turnstile-token': 'turnstile-token', 'cf-connecting-ip': '203.0.113.10', ...headers },
  body: JSON.stringify(body),
});

const makeDb = (changes = 1) => ({
  prepare: vi.fn((query: string) => ({
    bind: vi.fn(() => ({
      run: vi.fn(async () => ({ meta: { changes } })),
      all: vi.fn(async () => ({ results: [{ id: 1, created_at: '2026-09-06T00:00:00.000Z', improvement_feedback: '建議', other_feedback: '留言' }] })),
      first: vi.fn(async () => undefined),
    })),
    first: vi.fn(async () => ({ total_responses: 2, average_satisfaction: 4.5 })),
    all: vi.fn(async () => query.includes('GROUP BY')
      ? { results: [] }
      : { results: [{ id: 1, created_at: '2026-09-06T00:00:00.000Z', improvement_feedback: '建議', other_feedback: '留言' }] }),
  })),
});

const envFor = (db = makeDb(), secret = 'survey-admin-secret') => ({
  SURVEY_DB: db,
  SURVEY_ADMIN_SECRET: secret,
  SURVEY_FINGERPRINT_SECRET: 'preview-fingerprint-secret',
  TURNSTILE_SECRET_KEY: 'turnstile-secret',
}) as never;

type FakeSurveyRow = {
  id: number;
  created_at: string;
  anonymous_id: string;
  usage_frequency: string;
  satisfaction_score: number;
  support_continue: string;
  future_use_intent: string;
  improvement_feedback: string;
  other_feedback: string;
  contact_email: string | null;
  ip_fingerprint: string;
  risk_flags: string;
  is_suspicious: number;
};

const makeStatefulDb = (seed: Partial<FakeSurveyRow>[] = []) => {
  const responses: FakeSurveyRow[] = seed.map((row, index) => ({
    id: index + 1,
    created_at: new Date().toISOString(),
    anonymous_id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    usage_frequency: 'frequent',
    satisfaction_score: 5,
    support_continue: 'support',
    future_use_intent: 'will',
    improvement_feedback: '',
    other_feedback: '',
    contact_email: null,
    ip_fingerprint: 'seed-fingerprint',
    risk_flags: '',
    is_suspicious: 0,
    ...row,
  }));
  const events: { event_type: string; ip_fingerprint: string; created_at: string }[] = [];
  const recent = (value: string, since: string) => value >= since;
  const statusFilter = (query: string) => query.includes('is_suspicious = 1') ? 1 : query.includes('is_suspicious = 0') ? 0 : null;
  const firstFor = (query: string, params: unknown[]) => {
    if (query.includes('FROM survey_abuse_events') && query.includes('SUM(CASE')) {
      const fingerprint = String(params[0]);
      const since = String(params[1]);
      const matching = events.filter((event) => event.ip_fingerprint === fingerprint && recent(event.created_at, since));
      return {
        total: matching.length,
        network_cooldown: matching.filter((event) => event.event_type === 'network_cooldown').length,
        duplicate_browser: matching.filter((event) => event.event_type === 'duplicate_browser').length,
        turnstile_failed: matching.filter((event) => event.event_type === 'turnstile_failed').length,
        schema_invalid: matching.filter((event) => event.event_type === 'schema_invalid').length,
      };
    }
    if (query.includes('WHERE anonymous_id = ?1')) return responses.find((row) => row.anonymous_id === String(params[0]));
    if (query.includes('WHERE ip_fingerprint = ?1')) return responses.find((row) => row.ip_fingerprint === String(params[0]) && recent(row.created_at, String(params[1])));
    if (query.includes('COUNT(*) AS count') && query.includes('survey_abuse_events')) {
      return { count: events.filter((event) => event.event_type === 'network_cooldown' && recent(event.created_at, String(params[0]))).length };
    }
    if (query.includes('SUM(is_suspicious)')) return { suspicious_count: responses.filter((row) => row.is_suspicious === 1).length };
    if (query.includes('COUNT(*) AS total_responses')) {
      const flag = statusFilter(query);
      const matching = flag === null ? responses : responses.filter((row) => row.is_suspicious === flag);
      return { total_responses: matching.length, average_satisfaction: matching.length ? matching.reduce((sum, row) => sum + row.satisfaction_score, 0) / matching.length : 0 };
    }
    return undefined;
  };
  const allFor = (query: string) => {
    if (query.includes('GROUP BY')) {
      const column = query.match(/SELECT (\w+) AS value/)?.[1] as keyof FakeSurveyRow;
      const flag = statusFilter(query);
      const matching = flag === null ? responses : responses.filter((row) => row.is_suspicious === flag);
      const counts = new Map<string, number>();
      matching.forEach((row) => counts.set(String(row[column]), (counts.get(String(row[column])) || 0) + 1));
      return { results: Array.from(counts, ([value, count]) => ({ value, count })) };
    }
    const flag = statusFilter(query);
    const matching = flag === null ? responses : responses.filter((row) => row.is_suspicious === flag);
    return { results: matching.map((row) => ({ ...row })) };
  };
  const db = {
    prepare: vi.fn((query: string) => {
      const bind = (...params: unknown[]) => ({
        run: vi.fn(async () => {
          if (query.includes('INSERT OR IGNORE INTO survey_responses')) {
            const anonymousId = String(params[0]);
            const fingerprint = String(params[7]);
            const since = String(params[14]);
            if (responses.some((row) => row.anonymous_id === anonymousId || (row.ip_fingerprint === fingerprint && recent(row.created_at, since)))) {
              return { meta: { changes: 0 } };
            }
            responses.push({
              id: responses.length + 1,
              created_at: new Date().toISOString(),
              anonymous_id: anonymousId,
              usage_frequency: String(params[1]),
              satisfaction_score: Number(params[2]),
              support_continue: String(params[3]),
              future_use_intent: String(params[4]),
              improvement_feedback: String(params[5]),
              other_feedback: String(params[6]),
              ip_fingerprint: fingerprint,
              risk_flags: String(params[8]),
              is_suspicious: Number(params[9]),
              contact_email: params[10] as string | null,
            });
            return { meta: { changes: 1 } };
          }
          if (query.includes('INSERT INTO survey_abuse_events')) {
            events.push({ event_type: String(params[0]), ip_fingerprint: String(params[1]), created_at: new Date().toISOString() });
          }
          return { meta: { changes: 1 } };
        }),
        first: vi.fn(async () => firstFor(query, params)),
        all: vi.fn(async () => allFor(query)),
      });
      return {
        bind,
        first: vi.fn(async () => firstFor(query, [])),
        all: vi.fn(async () => allFor(query)),
      };
    }),
  };
  return { db: db as never, responses, events };
};

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ success: true }), {
    headers: { 'content-type': 'application/json' },
  })));
});

describe('survey submission API', () => {
  it('the survey-only Preview middleware permits a real submission using only its isolated mock D1', async () => {
    const state = makeStatefulDb();
    const env = {
      ...(envFor(state.db) as object),
      PAGES_DEPLOYMENT_ENV: 'survey-preview', PREVIEW_FUNCTIONS_ENABLED: 'true',
      PREVIEW_RESOURCE_SCOPE: 'survey-only', TURNSTILE_SITE_KEY: 'test-only-public-site-key',
    };
    const request = makeRequest();
    const response = await previewGate({ env, request, next: () => submitSurvey({ env, request } as never) } as never);
    expect(response.status).toBe(201);
    expect(state.responses).toHaveLength(1);
    expect(env).not.toHaveProperty('DB');
    expect(env).not.toHaveProperty('EVIDENCE_ARCHIVE');
    expect(env).not.toHaveProperty('NEXON_RATE_LIMITER');
  });

  it('accepts a valid submission', async () => {
    const response = await submitSurvey({ env: envFor(), request: makeRequest() } as never);
    expect(response.status).toBe(201);
    expect((await response.json() as { ok?: boolean }).ok).toBe(true);
  });

  it('queues one Telegram summary without personal details and isolates delivery failures', async () => {
    const env = {
      ...(envFor(makeStatefulDb().db) as object),
      SURVEY_TELEGRAM_BOT_TOKEN: 'test-token',
      SURVEY_TELEGRAM_CHAT_ID: '12345',
    };
    const telegram = 'https://api.telegram.org/bottest-token/sendMessage';
    vi.mocked(fetch).mockImplementation(async url => {
      if (String(url) === telegram) throw new Error('offline');
      return Response.json({ success: true });
    });
    const waitUntil = vi.fn();
    const body = { ...validBody, contactEmail: 'reply@example.com' };
    const first = await submitSurvey({ env, request: makeRequest(body), waitUntil } as never);
    expect(first.status).toBe(201);
    await waitUntil.mock.calls[0][0];

    const duplicate = await submitSurvey({ env, request: makeRequest(body), waitUntil } as never);
    expect(duplicate.status).toBe(409);
    expect(waitUntil).toHaveBeenCalledOnce();
    const messages = vi.mocked(fetch).mock.calls.filter(([url]) => String(url) === telegram);
    expect(messages).toHaveLength(1);
    const payload = messages[0][1]?.body as string;
    expect(JSON.parse(payload)).toMatchObject({ chat_id: '12345', text: expect.stringContaining('滿意度：5 / 5') });
    expect(payload).not.toContain(body.contactEmail);
    expect(payload).not.toContain(body.improvementFeedback);
    expect(payload).not.toContain(body.otherFeedback);
  });

  it.each([undefined, '', 'invalid', 'a@b', false])('rejects missing or invalid contact email %s', async (contactEmail) => {
    const response = await submitSurvey({ env: envFor(), request: makeRequest({ ...validBody, contactEmail }) } as never);
    expect(response.status).toBe(400);
  });

  it('shows the supplied email in admin feedback and omits it from CSV', async () => {
    const state = makeStatefulDb();
    const env = envFor(state.db);
    const contactEmail = 'reply@example.com';
    const response = await submitSurvey({ env, request: makeRequest({ ...validBody, contactEmail }) } as never);
    expect(response.status).toBe(201);
    const headers = { authorization: 'Bearer survey-admin-secret' };
    const url = 'https://holybear.tw/api/admin/survey';
    const admin = await getSurveyAdmin({ env, request: new Request(url, { headers }) } as never);
    expect(await admin.json()).toMatchObject({ feedback: [{ contactEmail }] });
    const csv = await getSurveyAdmin({ env, request: new Request(url + '?format=csv', { headers }) } as never);
    expect(csv.status).toBe(200);
    expect(await csv.text()).not.toContain(contactEmail);
  });

  it('allows optional free-text fields to be omitted', async () => {
    const { improvementFeedback: _improvement, otherFeedback: _other, ...requiredOnly } = validBody;
    const response = await submitSurvey({ env: envFor(), request: makeRequest(requiredOnly) } as never);
    expect(response.status).toBe(201);
  });

  it('rejects a second submission from the same anonymous id and records the browser signal', async () => {
    const state = makeStatefulDb();
    const first = await submitSurvey({ env: envFor(state.db), request: makeRequest() } as never);
    const second = await submitSurvey({ env: envFor(state.db), request: makeRequest() } as never);
    expect(first.status).toBe(201);
    expect(second.status).toBe(409);
    expect(state.responses).toHaveLength(1);
    expect(state.events).toEqual(expect.arrayContaining([
      expect.objectContaining({ event_type: 'duplicate_browser', ip_fingerprint: state.responses[0].ip_fingerprint }),
    ]));
  });

  it.each([
    ['satisfactionScore', 0],
    ['satisfactionScore', 6],
    ['usageFrequency', 'never'],
    ['supportContinue', 'maybe'],
    ['futureUseIntent', 'later'],
  ])('rejects invalid %s values', async (field, value) => {
    const body = { ...validBody, [field]: value };
    const response = await submitSurvey({ env: envFor(), request: makeRequest(body) } as never);
    expect(response.status).toBe(400);
  });

  it('rejects overlong text', async () => {
    const response = await submitSurvey({ env: envFor(), request: makeRequest({ ...validBody, improvementFeedback: 'x'.repeat(2001) }) } as never);
    expect(response.status).toBe(400);
  });

  it('rejects missing required fields', async () => {
    const { supportContinue: _removed, ...missing } = validBody;
    const response = await submitSurvey({ env: envFor(), request: makeRequest(missing) } as never);
    expect(response.status).toBe(400);
  });

  it('rejects arbitrary extra fields', async () => {
    const response = await submitSurvey({ env: envFor(), request: makeRequest({ ...validBody, unexpected: true }) } as never);
    expect(response.status).toBe(400);
  });

  it('fails closed when Turnstile server configuration is missing', async () => {
    const response = await submitSurvey({
      env: { SURVEY_DB: makeDb() } as never,
      request: makeRequest(),
    } as never);
    expect(response.status).toBe(503);
  });

  it('does not expose a public GET response endpoint', async () => {
    const response = surveyMethod();
    expect(response.status).toBe(405);
  });

  it('blocks a different browser on the same network for 24 hours', async () => {
    const request = makeRequest({ ...validBody, anonymousId: '22222222-2222-4222-8222-222222222222' });
    const fingerprint = await createSurveyIpFingerprint(request, 'preview-fingerprint-secret');
    const state = makeStatefulDb([{ ip_fingerprint: fingerprint }]);
    const response = await submitSurvey({ env: envFor(state.db), request } as never);
    expect(response.status).toBe(429);
    expect(state.responses).toHaveLength(1);
    expect(state.events).toEqual(expect.arrayContaining([
      expect.objectContaining({ event_type: 'network_cooldown', ip_fingerprint: fingerprint }),
    ]));
    const payload = await response.json() as { error?: { code?: string; message?: string } };
    expect(payload.error?.code).toBe('SURVEY_NETWORK_COOLDOWN');
    expect(payload.error?.message).not.toContain('IP');
    expect(JSON.stringify(payload)).not.toContain('203.0.113.10');
  });

  it('allows the same network after the 24-hour cooldown', async () => {
    const request = makeRequest({ ...validBody, anonymousId: '33333333-3333-4333-8333-333333333333' });
    const fingerprint = await createSurveyIpFingerprint(request, 'preview-fingerprint-secret');
    const state = makeStatefulDb([{ ip_fingerprint: fingerprint, created_at: new Date(Date.now() - 25 * 60 * 60 * 1_000).toISOString() }]);
    const response = await submitSurvey({ env: envFor(state.db), request } as never);
    expect(response.status).toBe(201);
    expect(state.responses).toHaveLength(2);
  });

  it('allows a different network fingerprint', async () => {
    const request = makeRequest({ ...validBody, anonymousId: '44444444-4444-4444-8444-444444444444' }, { 'cf-connecting-ip': '198.51.100.42' });
    const state = makeStatefulDb([{ ip_fingerprint: 'another-network-fingerprint' }]);
    const response = await submitSurvey({ env: envFor(state.db), request } as never);
    expect(response.status).toBe(201);
  });

  it('fails closed when the fingerprint secret is missing', async () => {
    const response = await submitSurvey({
      env: { SURVEY_DB: makeDb(), TURNSTILE_SECRET_KEY: 'turnstile-secret' } as never,
      request: makeRequest(),
    } as never);
    expect(response.status).toBe(503);
  });

  it('stores only an HMAC fingerprint and never the raw IP', async () => {
    const request = makeRequest();
    const state = makeStatefulDb();
    const response = await submitSurvey({ env: envFor(state.db), request } as never);
    expect(response.status).toBe(201);
    expect(state.responses[0].ip_fingerprint).toHaveLength(64);
    expect(state.responses[0].ip_fingerprint).not.toBe('203.0.113.10');
    expect(JSON.stringify(state.responses[0])).not.toContain('203.0.113.10');
  });

  it('does not log a raw IP when abuse telemetry fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const failingDb = {
      prepare: vi.fn(() => { throw new Error('telemetry unavailable'); }),
    } as never;
    try {
      await recordSurveyAbuseEvent(failingDb, '203.0.113.10', 'schema_invalid');
      const logged = errorSpy.mock.calls.flat().map(String).join(' ');
      expect(logged).not.toContain('203.0.113.10');
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('does not mark a normal negative answer as suspicious', async () => {
    const state = makeStatefulDb();
    const response = await submitSurvey({
      env: envFor(state.db),
      request: makeRequest({ ...validBody, satisfactionScore: 1, supportContinue: 'oppose', futureUseIntent: 'will_not' }),
    } as never);
    expect(response.status).toBe(201);
    expect(state.responses[0].is_suspicious).toBe(0);
    expect(state.responses[0].risk_flags).toBe('');
  });

  it('can mark an otherwise valid submission suspicious after technical abuse signals', async () => {
    const state = makeStatefulDb();
    state.events.push(
      { event_type: 'duplicate_browser', ip_fingerprint: 'pending', created_at: new Date().toISOString() },
      { event_type: 'duplicate_browser', ip_fingerprint: 'pending', created_at: new Date().toISOString() },
    );
    const request = makeRequest({ ...validBody, anonymousId: '55555555-5555-4555-8555-555555555555' });
    const fingerprint = await createSurveyIpFingerprint(request, 'preview-fingerprint-secret');
    state.events.forEach((event) => { event.ip_fingerprint = fingerprint; });
    const response = await submitSurvey({ env: envFor(state.db), request } as never);
    expect(response.status).toBe(201);
    expect(state.responses[0].is_suspicious).toBe(1);
    expect(state.responses[0].risk_flags).toContain('duplicate_browser_pattern');
  });

  it('derives risk flags only from technical signals', () => {
    expect(deriveSurveyRiskFlags({ total: 0, networkCooldown: 0, duplicateBrowser: 0, turnstileFailed: 0, schemaInvalid: 0 })).toEqual([]);
    expect(deriveSurveyRiskFlags({ total: 4, networkCooldown: 0, duplicateBrowser: 2, turnstileFailed: 0, schemaInvalid: 0 })).toEqual(['duplicate_browser_pattern', 'rapid_abuse_pattern']);
  });
});

describe('survey content moderation', () => {
  it.each([
    ['垃圾網站，趕快關一關', '', 'invalid'],
    ['站長是不是腦子有問題？', '沒有', 'invalid'],
    ['爛死了，笑死', '', 'invalid'],
    ['８８８８８８', 'asdfgh', 'invalid'],
    ['', '加 LINE：https://example.com', 'invalid'],
    ['不好用', '', 'invalid'],
    ['別做了，沒人想用', '無意見', 'invalid'],
    ['真的很難用！', '很爛', 'invalid'],
    ['呵呵', '', 'review'],
    ['不好用，手機版字太小', '', 'valid'],
    ['爛死了', '每次查詢都要等十秒', 'valid'],
    ['垃圾網站', '戰力計算根本不準', 'valid'],
    ['查不到', '', 'valid'],
    ['太慢', '不好用', 'valid'],
    ['謝謝', '', 'valid'],
    ['', '', 'valid'],
  ])('classifies "%s" and "%s" as %s', (first, second, expected) => {
    expect(classifySurveyFeedback(first, second).status).toBe(expected);
  });

  it('stores, filters, exports and reverses moderation independently of technical flags', async () => {
    const { db, sqlite } = createTestD1('migrations-survey');
    const env = envFor(db as never);
    const headers = { authorization: 'Bearer survey-admin-secret' };
    const url = 'https://holybear.tw/api/admin/survey';
    const list = (query = '') => getSurveyAdmin({ env, request: new Request(url + query, { headers }) } as never);
    const patch = (action: string, auth = true) => moderateSurvey({
      env, params: { id: '1' },
      request: new Request(url + '/1?action=' + action, { method: 'PATCH', headers: auth ? headers : {} }),
    } as never);
    for (const [index, text] of ['不好用', '呵呵', '太慢'].entries()) {
      const request = makeRequest({
        ...validBody, anonymousId: crypto.randomUUID(), improvementFeedback: text, otherFeedback: '',
        satisfactionScore: index + 1,
      }, { 'cf-connecting-ip': '203.0.113.' + (index + 1) });
      expect((await submitSurvey({ env, request } as never)).status).toBe(201);
    }
    expect(await (await list('?filter=invalid')).json()).toMatchObject({
      totalResponses: 2, averageSatisfaction: 2.5, allStats: { totalResponses: 3 },
      invalidResponses: 1, reviewResponses: 1,
      feedback: [{ id: 1, contentStatus: 'invalid', contentReason: '批評未說明具體理由', isSuspicious: false }],
    });
    expect(await (await list('?filter=review')).json()).toMatchObject({ feedback: [{ id: 2 }] });
    expect(await (await list('?filter=normal')).json()).toMatchObject({ feedback: [{ id: 3 }] });
    const csv = await (await list('?format=csv&filter=invalid')).text();
    expect(csv).toContain('"invalid","批評未說明具體理由"');
    expect(csv).not.toContain('太慢');
    expect((await patch('valid', false)).status).toBe(401);
    expect((await patch('unknown')).status).toBe(400);
    expect((await patch('valid')).status).toBe(200);
    expect(await (await list()).json()).toMatchObject({ totalResponses: 3, invalidResponses: 0 });
    expect((await patch('invalid')).status).toBe(200);
    expect(await (await list('?filter=invalid')).json()).toMatchObject({ feedback: [{ contentReason: '人工判定' }] });
    expect((await patch('recheck')).status).toBe(200);
    expect(await (await list('?filter=invalid')).json()).toMatchObject({ feedback: [{ contentReason: '批評未說明具體理由' }] });
    sqlite.exec('UPDATE survey_responses SET is_suspicious = 1 WHERE id = 1');
    expect((await patch('valid')).status).toBe(200);
    expect(await (await list()).json()).toMatchObject({ totalResponses: 2, suspiciousResponses: 1, invalidResponses: 0 });
    sqlite.close();
  });
});

describe('survey admin API', () => {
  it('rejects unauthenticated access to statistics', async () => {
    const response = await getSurveyAdmin({ env: envFor(), request: new Request('https://holybear.tw/api/admin/survey') } as never);
    expect(response.status).toBe(401);

    const csvResponse = await getSurveyAdmin({ env: envFor(), request: new Request('https://holybear.tw/api/admin/survey?format=csv') } as never);
    expect(csvResponse.status).toBe(401);
  });

  it('returns statistics and feedback only with the survey secret', async () => {
    const response = await getSurveyAdmin({
      env: envFor(),
      request: new Request('https://holybear.tw/api/admin/survey', { headers: { authorization: 'Bearer survey-admin-secret' } }),
    } as never);
    expect(response.status).toBe(200);
    expect((await response.json() as { totalResponses?: number }).totalResponses).toBe(2);
  });

  it('supports authenticated CSV export and single-response deletion', async () => {
    const response = await getSurveyAdmin({
      env: envFor(),
      request: new Request('https://holybear.tw/api/admin/survey?format=csv', { headers: { authorization: 'Bearer survey-admin-secret' } }),
    } as never);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/csv');

    const deleted = await deleteSurveyResponse({
      env: envFor(),
      params: { id: '1' },
      request: new Request('https://holybear.tw/api/admin/survey/1', { method: 'DELETE', headers: { authorization: 'Bearer survey-admin-secret' } }),
    } as never);
    expect(deleted.status).toBe(200);
  });

  it.each(['=HYPERLINK("https://example.test","open")', '+1+1', '-1+1', '@SUM(1,1)', '  =1+1', '\t=1+1', '\r=1+1', '\n=1+1'])(
    'exports formula-like feedback as spreadsheet text: %s',
    async (feedback) => {
      const state = makeStatefulDb([{ improvement_feedback: feedback, other_feedback: '一般回饋 "內容",保留' }]);
      const response = await getSurveyAdmin({
        env: envFor(state.db),
        request: new Request('https://holybear.tw/api/admin/survey?format=csv', { headers: { authorization: 'Bearer survey-admin-secret' } }),
      } as never);
      expect(response.status).toBe(200);
      const exported = await response.text();
      expect(exported).toContain(`"'${feedback.replace(/"/g, '""')}"`);
      expect(exported).toContain('"一般回饋 ""內容"",保留"');
      expect(state.responses[0].improvement_feedback).toBe(feedback);

      const jsonResponse = await getSurveyAdmin({
        env: envFor(state.db),
        request: new Request('https://holybear.tw/api/admin/survey', { headers: { authorization: 'Bearer survey-admin-secret' } }),
      } as never);
      const payload = await jsonResponse.json() as { feedback: Array<{ improvementFeedback: string }> };
      expect(payload.feedback[0].improvementFeedback).toBe(feedback);
    },
  );

  it('returns trusted statistics separately from all accepted responses', async () => {
    const state = makeStatefulDb([
      { satisfaction_score: 5, is_suspicious: 0 },
      { satisfaction_score: 1, is_suspicious: 1, risk_flags: 'rapid_abuse_pattern' },
    ]);
    const trusted = await getSurveyAdmin({
      env: envFor(state.db),
      request: new Request('https://holybear.tw/api/admin/survey?view=trusted', { headers: { authorization: 'Bearer survey-admin-secret' } }),
    } as never);
    expect(trusted.status).toBe(200);
    const trustedPayload = await trusted.json() as { totalResponses: number; trustedResponses: number; suspiciousResponses: number; allStats: { totalResponses: number } };
    expect(trustedPayload.totalResponses).toBe(1);
    expect(trustedPayload.trustedResponses).toBe(1);
    expect(trustedPayload.suspiciousResponses).toBe(1);
    expect(trustedPayload.allStats.totalResponses).toBe(2);

    const all = await getSurveyAdmin({
      env: envFor(state.db),
      request: new Request('https://holybear.tw/api/admin/survey?view=all&filter=suspicious', { headers: { authorization: 'Bearer survey-admin-secret' } }),
    } as never);
    expect(all.status).toBe(200);
    const allPayload = await all.json() as { totalResponses: number; feedback: Array<{ isSuspicious: boolean; fingerprintPreview: string }> };
    expect(allPayload.totalResponses).toBe(2);
    expect(allPayload.feedback).toHaveLength(1);
    expect(allPayload.feedback[0].isSuspicious).toBe(true);
    expect(allPayload.feedback[0].fingerprintPreview.length).toBeLessThanOrEqual(9);
  });

  it('rejects unauthenticated deletion', async () => {
    const response = await deleteSurveyResponse({
      env: envFor(),
      params: { id: '1' },
      request: new Request('https://holybear.tw/api/admin/survey/1', { method: 'DELETE' }),
    } as never);
    expect(response.status).toBe(401);
  });
});

describe('survey funnel', () => {
  it('aggregates events and counts attributed submissions using their current moderation status', async () => {
    const { db, sqlite } = createTestD1('migrations-survey');
    const env = envFor(db as never);
    const record = (query: string, body?: string) => recordSurveyEvent({
      env, request: new Request('https://holybear.tw/api/survey/events?' + query, { method: 'POST', body }),
    } as never);
    // Cloudflare Pages can expose a zero-byte POST as a non-null body stream.
    expect((await record('source=home&event=impression', '')).status).toBe(204);
    for (const event of ['impression', 'click', 'start']) {
      expect((await record('source=home&event=' + event)).status).toBe(204);
    }
    expect((await record('source=result&event=start')).status).toBe(204);
    expect((await record('source=unknown&event=start')).status).toBe(400);
    expect((await record('source=home&event=completed')).status).toBe(400);
    expect((await record('source=home&event=start', 'unexpected')).status).toBe(400);
    const invalid = makeRequest({ ...validBody, source: null });
    expect((await submitSurvey({ env, request: invalid } as never)).status).toBe(400);
    for (const [index, source] of ['home', 'home', 'home', undefined, 'result'].entries()) {
      const request = makeRequest({ ...validBody, anonymousId: crypto.randomUUID(), source },
        { 'cf-connecting-ip': '192.0.2.' + (index + 1) });
      expect((await submitSurvey({ env, request } as never)).status).toBe(201);
    }
    sqlite.exec("UPDATE survey_responses SET is_suspicious = 1 WHERE id = 1");
    sqlite.exec("UPDATE survey_responses SET content_status = 'invalid' WHERE id = 2");
    sqlite.exec("UPDATE survey_responses SET content_status = 'review' WHERE id = 3");
    sqlite.exec('UPDATE survey_responses SET source = NULL WHERE id = 5');
    const admin = await getSurveyAdmin({
      env, request: new Request('https://holybear.tw/api/admin/survey?filter=invalid', {
        headers: { authorization: 'Bearer survey-admin-secret' },
      }),
    } as never);
    expect(await admin.json()).toMatchObject({
      allStats: { totalResponses: 5 },
      funnel: [
        { source: 'home', impressions: 2, clicks: 1, starts: 1, completed: 3, trusted: 1 },
        { source: 'result', impressions: 0, clicks: 0, starts: 1, completed: 0, trusted: 0 },
        { source: 'direct', impressions: 0, clicks: 0, starts: 0, completed: 1, trusted: 1 },
      ],
    });
    sqlite.close();
  });
});
