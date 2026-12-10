import type { GrowthCharacterHistory, GrowthEventPage, GrowthHistoryStatus } from './growthTypes';

export type { GrowthCharacterHistory, GrowthEventPage, GrowthHistoryStatus } from './growthTypes';

const parseError = async (response: Response, fallback: string) => {
  try {
    const payload = await response.json();
    return payload?.error?.message || payload?.message || fallback;
  } catch {
    return fallback;
  }
};

export const fetchGrowthHistoryStatus = async (ocid: string): Promise<GrowthHistoryStatus> => {
  const response = await fetch(`/api/growth/status?ocid=${encodeURIComponent(ocid)}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(await parseError(response, `成長檔案狀態讀取失敗 (${response.status})`));
  return response.json();
};

export const fetchGrowthSiteKey = async (): Promise<string | null> => {
  const response = await fetch('/api/growth/site-key', { cache: 'no-store' });
  if (!response.ok) throw new Error(`成長驗證設定讀取失敗 (${response.status})`);
  const payload = await response.json() as { siteKey?: unknown };
  return typeof payload.siteKey === 'string' && payload.siteKey.trim() ? payload.siteKey.trim() : null;
};

export const createGrowthProfile = async (ocid: string, turnstileToken: string) => {
  const response = await fetch('/api/growth/generate', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-turnstile-token': turnstileToken,
    },
    body: JSON.stringify({ ocid }),
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(await parseError(response, `生成成長檔案失敗 (${response.status})`));
  return response.json();
};

export const resumeGrowthTracking = async (ocid: string): Promise<GrowthHistoryStatus> => {
  const response = await fetch('/api/growth/resume', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ocid }),
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(await parseError(response, `繼續追蹤成長報告失敗 (${response.status})`));
  return response.json();
};

export const fetchGrowthEvents = async (ocid: string, page: number): Promise<GrowthEventPage> => {
  const params = new URLSearchParams({ ocid, page: String(page) });
  const response = await fetch(`/api/growth/events?${params.toString()}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(await parseError(response, `成長大事記讀取失敗 (${response.status})`));
  return response.json();
};

export const fetchGrowthCharacterHistory = async (
  ocid: string,
  start: string,
  end: string,
): Promise<GrowthCharacterHistory> => {
  const params = new URLSearchParams({ ocid, start, end });
  const response = await fetch(`/api/growth/history?${params.toString()}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(await parseError(response, `成長紀錄讀取失敗 (${response.status})`));
  return response.json();
};
