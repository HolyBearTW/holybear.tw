import { classifySurveyFeedback } from '../../../_shared/survey';
import { requireSurveyAdmin } from '../../../_shared/admin-auth';
import type { AppPagesFunction } from '../../../_shared/env';
import { errorResponse, HttpError, json, methodNotAllowed, singleParam } from '../../../_shared/http';

const manageResponse: AppPagesFunction<'id'> = async ({ env, params, request }) => {
  try {
    requireSurveyAdmin(request, env);
    if (!env.SURVEY_DB) throw new HttpError(503, 'survey_storage_unavailable', '問卷資料庫尚未設定');
    const id = Number.parseInt(singleParam(params.id), 10);
    if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(400, 'invalid_survey_id', '回覆編號不正確');

    if (request.method === 'PATCH') {
      const action = new URL(request.url).searchParams.get('action');
      if (action !== 'valid' && action !== 'invalid' && action !== 'recheck') {
        throw new HttpError(400, 'invalid_survey_action', '不支援的審核操作');
      }
      const row = await env.SURVEY_DB.prepare(
        'SELECT improvement_feedback, other_feedback FROM survey_responses WHERE id = ?1',
      ).bind(id).first<{ improvement_feedback: string; other_feedback: string }>();
      if (!row) throw new HttpError(404, 'survey_response_not_found', '找不到這筆問卷回覆');
      const content = action === 'recheck'
        ? classifySurveyFeedback(row.improvement_feedback, row.other_feedback)
        : { status: action, reason: '人工判定' };
      await env.SURVEY_DB.prepare(
        'UPDATE survey_responses SET content_status = ?1, content_reason = ?2 WHERE id = ?3',
      ).bind(content.status, content.reason, id).run();
      return json({ ok: true });
    }

    const result = await env.SURVEY_DB.prepare('DELETE FROM survey_responses WHERE id = ?1').bind(id).run();
    if (!result.meta.changes) throw new HttpError(404, 'survey_response_not_found', '找不到這筆問卷回覆');
    return json({ ok: true, deletedId: id });
  } catch (error) {
    return errorResponse(error);
  }
};

export { manageResponse as onRequestDelete, manageResponse as onRequestPatch };
export const onRequest = () => methodNotAllowed(['DELETE', 'PATCH']);
