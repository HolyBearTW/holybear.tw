import type { AppPagesFunction } from '../../_shared/env';
import { getGrowthStatus, normalizeGrowthOcid, recordGrowthProfileQuery } from '../../_shared/growth-tracker';
import { errorResponse, HttpError, json, methodNotAllowed } from '../../_shared/http';

export const onRequestGet: AppPagesFunction = async ({ env, request }) => {
  try {
    const ocid = normalizeGrowthOcid(new URL(request.url).searchParams.get('ocid'));
    if (!ocid) throw new HttpError(400, 'invalid_growth_ocid', '角色識別碼格式不正確');
    const status = await getGrowthStatus(env.DB, ocid);
    if (status.tracked && !status.trackingPaused) await recordGrowthProfileQuery(env.DB, ocid);
    return json(status);
  } catch (error) {
    return errorResponse(error);
  }
};

export const onRequest = () => methodNotAllowed(['GET']);
