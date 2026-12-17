import type { AppPagesFunction } from '../../_shared/env';
import { errorResponse, HttpError, methodNotAllowed } from '../../_shared/http';
import { parseSurveySource } from '../../_shared/survey';

export const onRequestPost: AppPagesFunction = async ({ env, request }) => {
  try {
    if (!env.SURVEY_DB) throw new HttpError(503, 'survey_storage_unavailable', '問卷資料庫尚未設定');
    const params = new URL(request.url).searchParams;
    const source = parseSurveySource(params.get('source'));
    const event = params.get('event');
    if (event !== 'impression' && event !== 'click' && event !== 'start') {
      throw new HttpError(400, 'invalid_survey_event', '問卷事件不正確');
    }
    // Pages may provide an empty stream for a zero-byte POST.
    if (request.body && !(await request.body.getReader().read()).done) {
      throw new HttpError(400, 'unexpected_event_body', '問卷事件不接受內容');
    }

    const column = { impression: 'impressions', click: 'clicks', start: 'starts' }[event];
    await env.SURVEY_DB.prepare(`UPDATE survey_funnel SET ${column} = ${column} + 1 WHERE source = ?1`).bind(source).run();
    return new Response(null, { status: 204 });
  } catch (error) {
    return errorResponse(error);
  }
};

export const onRequest = () => methodNotAllowed(['POST']);
