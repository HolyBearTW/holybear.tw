import type { AppPagesFunction } from '../../../_shared/env';
import { requireSurveyAdmin } from '../../../_shared/admin-auth';
import { normalizeCharacterName } from '../../../_shared/character-repository';
import {
  createPermanentFullHistoryProfile,
  grantPermanentFullHistory,
  normalizeGrowthOcid,
} from '../../../_shared/growth-tracker';
import { errorResponse, HttpError, json, methodNotAllowed } from '../../../_shared/http';

interface GrantBody {
  ocid?: unknown;
  characterName?: unknown;
}

interface CharacterMatch {
  ocid: string;
  characterName: string;
  worldName: string;
}

const readGrantBody = async (request: Request): Promise<GrantBody> => {
  const text = await request.text();
  if (text.length > 2_000) throw new HttpError(400, 'invalid_growth_grant', '指定內容過長');
  if (!text.trim()) return {};
  try {
    const body = JSON.parse(text) as GrantBody;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new HttpError(400, 'invalid_growth_grant', '指定內容格式不正確');
    }
    return body;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, 'invalid_growth_grant', '指定內容格式不正確');
  }
};

const resolveGrantTarget = async (db: D1Database, body: GrantBody): Promise<CharacterMatch> => {
  const suppliedOcid = typeof body.ocid === 'string' ? body.ocid.trim() : '';
  const ocid = suppliedOcid ? normalizeGrowthOcid(suppliedOcid) : null;
  const characterName = typeof body.characterName === 'string' ? body.characterName.trim().normalize('NFC') : '';
  if (suppliedOcid && !ocid) throw new HttpError(400, 'invalid_growth_ocid', '角色識別碼格式不正確');
  if (!ocid && !characterName) throw new HttpError(400, 'invalid_growth_grant', '請提供角色名稱或 OCID');
  if (characterName.length > 100) throw new HttpError(400, 'invalid_growth_grant', '角色名稱過長');

  if (ocid) {
    const character = await db.prepare(`
      SELECT ocid, character_name, world_name FROM characters WHERE ocid = ?1 LIMIT 1
    `).bind(ocid).first<{ ocid: string; character_name: string; world_name: string }>();
    const profile = await db.prepare(`
      SELECT ocid, character_name FROM growth_profiles WHERE ocid = ?1 LIMIT 1
    `).bind(ocid).first<{ ocid: string; character_name: string }>();
    if (!character && !profile) {
      throw new HttpError(404, 'growth_character_not_found', '找不到這個角色。請先在網站查詢過，或確認 OCID。');
    }
    return {
      ocid,
      characterName: character?.character_name || profile?.character_name || '',
      worldName: character?.world_name || '',
    };
  }

  const characters = await db.prepare(`
    SELECT ocid, character_name, world_name FROM characters
    WHERE normalized_name = ?1 AND is_active = 1
    ORDER BY updated_at DESC, ocid ASC
  `).bind(normalizeCharacterName(characterName)).all<{ ocid: string; character_name: string; world_name: string }>();
  const profiles = await db.prepare(`
    SELECT ocid, character_name FROM growth_profiles WHERE character_name = ?1 ORDER BY ocid ASC
  `).bind(characterName).all<{ ocid: string; character_name: string }>();
  const matches = new Map<string, CharacterMatch>();
  for (const row of characters.results) {
    matches.set(row.ocid, { ocid: row.ocid, characterName: row.character_name, worldName: row.world_name });
  }
  for (const row of profiles.results) {
    if (!matches.has(row.ocid)) matches.set(row.ocid, { ocid: row.ocid, characterName: row.character_name, worldName: '' });
  }
  if (matches.size === 0) {
    throw new HttpError(404, 'growth_character_not_found', '找不到這個角色。請先在網站查詢過，或改用 OCID。');
  }
  if (matches.size > 1) {
    throw new HttpError(409, 'ambiguous_growth_character', '有多個同名角色，請改用 OCID 指定。');
  }
  return [...matches.values()][0];
};

export const onRequestPost: AppPagesFunction = async ({ env, request }) => {
  try {
    requireSurveyAdmin(request, env);
    const target = await resolveGrantTarget(env.DB, await readGrantBody(request));
    const existing = await env.DB.prepare(`SELECT ocid FROM growth_profiles WHERE ocid = ?1 LIMIT 1`)
      .bind(target.ocid).first<{ ocid: string }>();
    const result = existing
      ? await grantPermanentFullHistory(env.DB, target.ocid)
      : await createPermanentFullHistoryProfile(env.DB, target.ocid, target.characterName);
    if (result.status === 'missing') {
      throw new HttpError(404, 'growth_character_not_found', '找不到這個角色的成長檔案。');
    }
    if (result.status === 'stopped') {
      throw new HttpError(409, 'growth_profile_stopped', '這個角色的自動更新已停止，無法開啟永久回補。');
    }
    return json({
      ocid: result.profile.ocid,
      characterName: result.profile.character_name || target.characterName,
      worldName: target.worldName,
      fullHistory: result.profile.full_history === 1,
      scanStartDate: result.profile.scan_start_date,
      rewound: result.rewound,
      created: !existing,
    });
  } catch (error) {
    return errorResponse(error);
  }
};

export const onRequest = () => methodNotAllowed(['POST']);
