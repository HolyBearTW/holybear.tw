import type { AppPagesFunction } from '../../_shared/env';
import { getGrowthEventsPage, normalizeGrowthOcid } from '../../_shared/growth-tracker';
import { errorResponse, HttpError, json, methodNotAllowed } from '../../_shared/http';

export const onRequestGet: AppPagesFunction = async ({ env, request }) => {
  try {
    const params = new URL(request.url).searchParams;
    const ocid = normalizeGrowthOcid(params.get('ocid'));
    if (!ocid) throw new HttpError(400, 'invalid_growth_ocid', '角色識別碼格式不正確');
    const rawPage = params.get('page');
    const page = rawPage == null || rawPage === '' ? 1 : Number(rawPage);
    if (!Number.isSafeInteger(page) || page < 1 || page > 100_000) {
      throw new HttpError(400, 'invalid_growth_event_page', '大事記頁次不正確');
    }
    const events = await getGrowthEventsPage(env.DB, ocid, page);
    if (!events) throw new HttpError(404, 'growth_profile_not_found', '尚未建立成長檔案');
    return json(events);
  } catch (error) {
    return errorResponse(error);
  }
};

export const onRequest = () => methodNotAllowed(['GET']);
