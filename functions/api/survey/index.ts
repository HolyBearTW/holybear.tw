import type { AppPagesFunction } from '../../_shared/env';
import { errorResponse, json, methodNotAllowed, HttpError } from '../../_shared/http';
import {
  classifySurveyFeedback,
  createSurveyIpFingerprint,
  deriveSurveyRiskFlags,
  parseSurveySubmission,
  readSurveyAbuseSignals,
  recordSurveyAbuseEvent,
  surveyCooldownSince,
  verifySurveyTurnstile,
  type SurveySubmission,
} from '../../_shared/survey';

export const onRequestPost: AppPagesFunction = async ({ env, request, waitUntil }) => {
  try {
    if (!env.SURVEY_DB) throw new HttpError(503, 'survey_storage_unavailable', '問卷資料庫尚未設定');
    const ipFingerprint = await createSurveyIpFingerprint(request, env.SURVEY_FINGERPRINT_SECRET);

    let submission: SurveySubmission;
    try {
      submission = await parseSurveySubmission(request);
    } catch (error) {
      await recordSurveyAbuseEvent(env.SURVEY_DB, ipFingerprint, 'schema_invalid');
      throw error;
    }

    try {
      await verifySurveyTurnstile(request, env);
    } catch (error) {
      if (error instanceof HttpError && ['turnstile_required', 'turnstile_rejected'].includes(error.code)) {
        await recordSurveyAbuseEvent(env.SURVEY_DB, ipFingerprint, 'turnstile_failed');
      }
      throw error;
    }

    const cooldownSince = surveyCooldownSince();
    const signals = await readSurveyAbuseSignals(env.SURVEY_DB, ipFingerprint, cooldownSince);
    const riskFlags = deriveSurveyRiskFlags(signals);
    const content = classifySurveyFeedback(submission.improvementFeedback, submission.otherFeedback);
    const result = await env.SURVEY_DB.prepare(`
      INSERT OR IGNORE INTO survey_responses (
        anonymous_id,
        usage_frequency,
        satisfaction_score,
        support_continue,
        future_use_intent,
        improvement_feedback,
        other_feedback,
        ip_fingerprint,
        risk_flags,
        is_suspicious,
        contact_email,
        content_status,
        content_reason,
        source
      )
      SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14
      WHERE NOT EXISTS (
        SELECT 1 FROM survey_responses
        WHERE anonymous_id = ?1
          OR (ip_fingerprint = ?8 AND created_at >= ?15)
      )
    `).bind(
      submission.anonymousId,
      submission.usageFrequency,
      submission.satisfactionScore,
      submission.supportContinue,
      submission.futureUseIntent,
      submission.improvementFeedback,
      submission.otherFeedback,
      ipFingerprint,
      riskFlags.join(','),
      riskFlags.length ? 1 : 0,
      submission.contactEmail,
      content.status,
      content.reason,
      submission.source,
      cooldownSince,
    ).run();

    if (!result.meta.changes) {
      const duplicateBrowser = await env.SURVEY_DB.prepare(
        'SELECT id FROM survey_responses WHERE anonymous_id = ?1 LIMIT 1',
      ).bind(submission.anonymousId).first<{ id: number }>();
      if (duplicateBrowser) {
        await recordSurveyAbuseEvent(env.SURVEY_DB, ipFingerprint, 'duplicate_browser');
        throw new HttpError(409, 'survey_already_submitted', '此瀏覽器已提交過問卷');
      }

      const networkCooldown = await env.SURVEY_DB.prepare(
        'SELECT id FROM survey_responses WHERE ip_fingerprint = ?1 AND created_at >= ?2 LIMIT 1',
      ).bind(ipFingerprint, cooldownSince).first<{ id: number }>();
      if (networkCooldown) {
        await recordSurveyAbuseEvent(env.SURVEY_DB, ipFingerprint, 'network_cooldown');
        throw new HttpError(429, 'SURVEY_NETWORK_COOLDOWN', '此網路近期已提交過問卷，請稍後再試。');
      }

      throw new HttpError(409, 'survey_submission_conflict', '問卷送出時發生衝突，請稍後再試');
    }

    const { SURVEY_TELEGRAM_BOT_TOKEN: token, SURVEY_TELEGRAM_CHAT_ID: chatId } = env;
    if (token && chatId) {
      const frequency = { frequent: '經常使用', occasional: '偶爾使用', rare: '很少使用', stopped: '已停止使用' };
      const support = { support: '支持', indifferent: '無所謂', oppose: '不支持' };
      const text = [
        '🔔 聖小熊｜收到新問卷',
        `滿意度：${submission.satisfactionScore} / 5`,
        `使用頻率：${frequency[submission.usageFrequency]}`,
        `繼續營運：${support[submission.supportContinue]}`,
        '查看後台 https://holybear.tw/admin/survey',
      ].join('\n');
      waitUntil(fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text, link_preview_options: { is_disabled: true } }),
      }).then(response => {
        if (!response.ok) console.error('Survey Telegram notification failed', response.status);
      }).catch(() => console.error('Survey Telegram notification failed')));
    }

    return json({
      ok: true,
      message: '感謝你的回饋！你的意見會作為後續功能規劃參考。',
    }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
};

export const onRequest = () => methodNotAllowed(['POST']);
