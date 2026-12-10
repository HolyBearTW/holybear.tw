import type { AppPagesFunction } from '../../_shared/env';
import { getGrowthHistory, growthHistoryRangeDecision, normalizeGrowthOcid } from '../../_shared/growth-tracker';
import { errorResponse, HttpError, json, methodNotAllowed } from '../../_shared/http';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const onRequestGet: AppPagesFunction = async ({ env, request }) => {
  try {
    const params = new URL(request.url).searchParams;
    const ocid = normalizeGrowthOcid(params.get('ocid'));
    const start = params.get('start') || '';
    const end = params.get('end') || '';
    if (!ocid) throw new HttpError(400, 'invalid_growth_ocid', '角色識別碼格式不正確');
    if (!DATE_PATTERN.test(start) || !DATE_PATTERN.test(end) || start > end) {
      throw new HttpError(400, 'invalid_growth_range', '成長紀錄日期範圍不正確');
    }
    const decision = await growthHistoryRangeDecision(env.DB, ocid, start, end);
    if (decision === 'too_long') {
      throw new HttpError(400, 'invalid_growth_range', '成長紀錄一次最多查詢 367 天');
    }
    if (decision === 'invalid') {
      throw new HttpError(400, 'invalid_growth_range', '成長紀錄日期範圍不正確');
    }
    const history = await getGrowthHistory(env.DB, ocid, start, end);
    if (!history) throw new HttpError(404, 'growth_profile_not_found', '尚未建立成長檔案');
    return json(history);
  } catch (error) {
    return errorResponse(error);
  }
};

export const onRequest = () => methodNotAllowed(['GET']);
