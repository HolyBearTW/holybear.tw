import type { AppPagesFunction } from '../../_shared/env';
import { getGrowthStatus, normalizeGrowthOcid, resumeGrowthTracking } from '../../_shared/growth-tracker';
import { errorResponse, HttpError, json, methodNotAllowed } from '../../_shared/http';

export const onRequestPost: AppPagesFunction = async ({ env, request }) => {
  try {
    const contentType = request.headers.get('content-type') || '';
    if (!contentType.toLowerCase().includes('application/json')) {
      throw new HttpError(415, 'unsupported_media_type', '請使用 application/json');
    }
    const payload = await request.json().catch(() => null) as { ocid?: unknown } | null;
    const ocid = normalizeGrowthOcid(payload?.ocid);
    if (!ocid) throw new HttpError(400, 'invalid_growth_ocid', '角色識別碼格式不正確');
    const result = await resumeGrowthTracking(env.DB, ocid);
    if (result.status === 'missing') {
      throw new HttpError(404, 'growth_profile_not_found', '尚未建立成長檔案');
    }
    if (result.status === 'stopped') {
      throw new HttpError(409, 'growth_profile_stopped', '這個角色的自動更新已停止，無法繼續追蹤。');
    }
    return json(await getGrowthStatus(env.DB, ocid));
  } catch (error) {
    return errorResponse(error);
  }
};

export const onRequest = () => methodNotAllowed(['POST']);
