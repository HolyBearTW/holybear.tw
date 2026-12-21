import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Link2, LoaderCircle, RefreshCw, Search } from 'lucide-react';
import { maintenanceFetch } from '../services/maintenanceAccess';
import { getTaiwanDate } from '../services/nexonService';
import type { CharacterLinkSkill, DashboardData, LinkSkill } from '../types';
import SkillPager, { SKILLS_PER_PAGE } from './SkillPager';

type PresetNo = 1 | 2 | 3;
type TabId = 'active' | PresetNo;
type DiffKind = 'added' | 'removed' | 'level';

interface SkillDiff {
  kind: DiffKind;
  skill: LinkSkill;
  fromLevel?: number;
  toLevel?: number;
}

const PRESET_NOS: readonly PresetNo[] = [1, 2, 3];
const ERROR_MESSAGE = '傳授技能資料暫時無法取得，請稍後再試';
const PROXY_NOT_READY_MESSAGE = '傳授技能代理路徑尚未部署或暫時無法取得';

// 以 ocid|date 為鍵進行模組級快取，避免工具分頁來回切換時重複呼叫官方 API。
const linkSkillCache = new Map<string, CharacterLinkSkill>();

const getCacheKey = (ocid: string, date: string) => `${ocid}|${date}`;

const parsePresetNo = (value: unknown): PresetNo => {
  const parsed = typeof value === 'number' ? value : parseInt(String(value ?? ''), 10);
  return parsed === 2 || parsed === 3 ? parsed : 1;
};

const isLinkSkill = (value: unknown): value is LinkSkill => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const skill = value as Partial<LinkSkill>;
  return typeof skill.skill_name === 'string' && skill.skill_name.length > 0;
};

const asSkillList = (value: unknown): LinkSkill[] =>
  Array.isArray(value) ? value.filter(isLinkSkill) : [];

const readPresetSkills = (linkSkill: CharacterLinkSkill, presetNo: PresetNo): LinkSkill[] =>
  asSkillList(linkSkill[`character_link_skill_preset_${presetNo}`]);

const hasUsableLinkSkill = (linkSkill: CharacterLinkSkill | null | undefined): boolean => {
  if (!linkSkill || typeof linkSkill !== 'object') return false;
  if (isLinkSkill(linkSkill.character_owned_link_skill)) return true;
  if (asSkillList(linkSkill.character_link_skill).length > 0) return true;
  if (PRESET_NOS.some((presetNo) => readPresetSkills(linkSkill, presetNo).length > 0)) return true;
  return linkSkill.preset_no != null || linkSkill.use_preset_no != null;
};

const normalizeLinkSkill = (raw: unknown): CharacterLinkSkill | null => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const payload = raw as Record<string, unknown>;
  const owned = payload.character_owned_link_skill;
  return {
    preset_no: payload.preset_no as CharacterLinkSkill['preset_no'],
    use_preset_no: payload.use_preset_no as CharacterLinkSkill['use_preset_no'],
    character_link_skill: asSkillList(payload.character_link_skill),
    character_owned_link_skill: isLinkSkill(owned) ? owned : null,
    character_link_skill_preset_1: asSkillList(payload.character_link_skill_preset_1),
    character_link_skill_preset_2: asSkillList(payload.character_link_skill_preset_2),
    character_link_skill_preset_3: asSkillList(payload.character_link_skill_preset_3),
  };
};

const formatSkillText = (value: string | undefined) =>
  (value ?? '').replace(/\\n/g, ' ').replace(/\n/g, ' ').trim();

const matchesQuery = (skill: LinkSkill, query: string) => {
  if (!query) return true;
  const haystack = [
    skill.skill_name,
    formatSkillText(skill.skill_effect),
    formatSkillText(skill.skill_description),
    String(skill.skill_level ?? ''),
  ]
    .join(' ')
    .toLowerCase();
  return haystack.includes(query);
};

const skillMap = (skills: LinkSkill[]) => {
  const map = new Map<string, LinkSkill>();
  for (const skill of skills) {
    if (!map.has(skill.skill_name)) map.set(skill.skill_name, skill);
  }
  return map;
};

const comparePresets = (baseline: LinkSkill[], selected: LinkSkill[]): SkillDiff[] => {
  const baseMap = skillMap(baseline);
  const selectedMap = skillMap(selected);
  const diffs: SkillDiff[] = [];

  for (const skill of selected) {
    const previous = baseMap.get(skill.skill_name);
    if (!previous) {
      diffs.push({ kind: 'added', skill });
      continue;
    }
    if (previous.skill_level !== skill.skill_level) {
      diffs.push({
        kind: 'level',
        skill,
        fromLevel: previous.skill_level,
        toLevel: skill.skill_level,
      });
    }
  }

  for (const skill of baseline) {
    if (!selectedMap.has(skill.skill_name)) {
      diffs.push({ kind: 'removed', skill });
    }
  }

  return diffs;
};

const DIFF_LABEL: Record<DiffKind, string> = {
  added: '新增',
  removed: '移除',
  level: '等級變化',
};

function SkillIcon({ skill }: { skill: LinkSkill }) {
  if (!skill.skill_icon) {
    return (
      <span
        className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-[var(--dash-fill)] text-[var(--dash-muted)]"
        aria-hidden="true"
      >
        <Link2 size={16} />
      </span>
    );
  }
  return (
    <img
      src={skill.skill_icon}
      alt=""
      width={32}
      height={32}
      className="h-8 w-8 shrink-0 rounded-md object-contain"
    />
  );
}

function SkillRow({
  skill,
  badge,
  tone,
}: {
  skill: LinkSkill;
  badge?: string;
  tone?: DiffKind;
}) {
  const effect = formatSkillText(skill.skill_effect);
  const description = formatSkillText(skill.skill_description);
  const toneClass =
    tone === 'added'
      ? 'border-[var(--dash-cyan)] bg-[var(--dash-glow)]'
      : tone === 'removed'
        ? 'border-[var(--dash-amber)] bg-[var(--dash-fill)]'
        : tone === 'level'
          ? 'border-[var(--dash-cyan)] bg-[var(--dash-fill)]'
          : 'border-[var(--dash-line)] bg-[var(--dash-fill)]';

  return (
    <li className={`flex min-w-0 items-start gap-2.5 rounded-xl border p-3 ${toneClass}`}>
      <SkillIcon skill={skill} />
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <strong className="min-w-0 break-words text-[var(--dash-ink)]">{skill.skill_name}</strong>
          <span className="shrink-0 text-xs font-bold text-[var(--dash-cyan)]">
            Lv.{Number.isFinite(skill.skill_level) ? skill.skill_level : '—'}
          </span>
          {badge && (
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                tone === 'removed' ? 'text-[var(--dash-amber)]' : 'text-[var(--dash-cyan)]'
              }`}
            >
              {badge}
            </span>
          )}
        </div>
        {effect && (
          <p className="mt-1 break-words text-xs leading-5 text-[var(--dash-ink)]">{effect}</p>
        )}
        {description && description !== effect && (
          <p className="mt-0.5 break-words text-xs leading-5 text-[var(--dash-muted)]">{description}</p>
        )}
      </div>
    </li>
  );
}

function LinkSkillList({ children }: { children: React.ReactElement[] }) {
  const [page, setPage] = useState(1);
  const start = (page - 1) * SKILLS_PER_PAGE;
  return (
    <>
      <SkillPager page={page} total={children.length} onChange={setPage} />
      <ul className="m-0 grid list-none gap-2 p-0 lg:grid-cols-2">
        {children.slice(start, start + SKILLS_PER_PAGE)}
      </ul>
    </>
  );
}

export default function LinkSkillPanel({ data }: { data: DashboardData }) {
  const date = data.lastUpdated || '';
  const cacheKey = getCacheKey(data.ocid, date);
  const provided = hasUsableLinkSkill(data.linkSkill) ? data.linkSkill : null;

  const [fetched, setFetched] = useState<CharacterLinkSkill | null>(() =>
    provided ? null : (linkSkillCache.get(cacheKey) ?? null),
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>('active');
  const [query, setQuery] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const loadLinkSkill = useCallback(
    async (forceRefresh = false) => {
      if (!data.ocid) {
        setError(ERROR_MESSAGE);
        setLoading(false);
        return;
      }

      if (!forceRefresh) {
        const cached = linkSkillCache.get(cacheKey);
        if (cached) {
          setFetched(cached);
          setError(null);
          setLoading(false);
          return;
        }
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      setError(null);

      try {
        const dateParam =
          date && date !== getTaiwanDate() ? `&date=${encodeURIComponent(date)}` : '';
        const url = `/api/nexon/character/link-skill?ocid=${encodeURIComponent(data.ocid)}${dateParam}`;
        const response = await maintenanceFetch(url, {
          headers: { accept: 'application/json' },
          signal: controller.signal,
        });

        if (response.status === 404) {
          let isUnknownRoute = false;
          try {
            const payload = (await response.clone().json()) as {
              error?: { code?: string };
              code?: string;
            };
            const code = payload?.error?.code ?? payload?.code;
            isUnknownRoute = code === 'unknown_nexon_route';
          } catch {
            isUnknownRoute = false;
          }
          if (!controller.signal.aborted) {
            setError(isUnknownRoute ? PROXY_NOT_READY_MESSAGE : ERROR_MESSAGE);
          }
          return;
        }

        if (!response.ok) {
          if (!controller.signal.aborted) setError(ERROR_MESSAGE);
          return;
        }

        const normalized = normalizeLinkSkill(await response.json());
        if (!normalized) {
          if (!controller.signal.aborted) setError(ERROR_MESSAGE);
          return;
        }

        linkSkillCache.set(cacheKey, normalized);
        if (!controller.signal.aborted) setFetched(normalized);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (!controller.signal.aborted) setError(ERROR_MESSAGE);
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          setLoading(false);
        }
      }
    },
    [cacheKey, data.ocid, date],
  );

  useEffect(() => {
    setTab('active');
    setQuery('');
  }, [data.ocid, date]);

  useEffect(() => {
    if (provided) {
      setFetched(null);
      setError(null);
      setLoading(false);
      return;
    }

    const cached = linkSkillCache.get(cacheKey);
    if (cached) {
      setFetched(cached);
      setError(null);
      setLoading(false);
      return;
    }

    setFetched(null);
    void loadLinkSkill(false);
    return () => {
      abortRef.current?.abort();
    };
  }, [cacheKey, loadLinkSkill, provided]);

  const linkSkill = provided ?? fetched;
  const activePresetNo = parsePresetNo(linkSkill?.preset_no ?? linkSkill?.use_preset_no);
  const ownedSkill = isLinkSkill(linkSkill?.character_owned_link_skill)
    ? linkSkill.character_owned_link_skill
    : null;

  const activeSkills = useMemo(() => {
    if (!linkSkill) return [];
    const current = asSkillList(linkSkill.character_link_skill);
    return current.length > 0 ? current : readPresetSkills(linkSkill, activePresetNo);
  }, [activePresetNo, linkSkill]);

  const presetSkills = useMemo(() => {
    const lists: Record<PresetNo, LinkSkill[]> = { 1: [], 2: [], 3: [] };
    if (!linkSkill) return lists;
    for (const presetNo of PRESET_NOS) lists[presetNo] = readPresetSkills(linkSkill, presetNo);
    return lists;
  }, [linkSkill]);

  const selectedSkills = tab === 'active' ? activeSkills : presetSkills[tab];
  const selectedPresetEmpty = tab !== 'active' && selectedSkills.length === 0;
  const shouldCompare =
    tab !== 'active' && selectedSkills.length > 0 && tab !== activePresetNo;
  const diffs = useMemo(
    () => (shouldCompare ? comparePresets(activeSkills, selectedSkills) : []),
    [activeSkills, selectedSkills, shouldCompare],
  );

  const normalizedQuery = query.trim().toLowerCase();
  const visibleOwned = ownedSkill && matchesQuery(ownedSkill, normalizedQuery) ? ownedSkill : null;
  const visibleSkills = selectedSkills.filter((skill) => matchesQuery(skill, normalizedQuery));
  const visibleDiffs = diffs.filter((diff) => matchesQuery(diff.skill, normalizedQuery));

  const tabButtonClass = (selected: boolean) =>
    `min-h-9 shrink-0 rounded-lg border px-3 py-1.5 text-xs font-bold ${
      selected
        ? 'border-[var(--dash-cyan)] bg-[var(--dash-glow)] text-[var(--dash-cyan)]'
        : 'border-[var(--dash-line)] bg-[var(--dash-fill)] text-[var(--dash-muted)]'
    }`;

  return (
    <section
      className="w-full min-w-0 max-w-full overflow-x-hidden rounded-[14px] border border-[var(--dash-line)] p-4 text-sm text-[var(--dash-ink)]"
      aria-label="傳授技能配置"
    >
      <div className="mb-3 flex min-w-0 flex-wrap items-center justify-between gap-2">
        <h3 className="m-0 flex min-w-0 items-center gap-2 text-base font-bold text-[var(--dash-ink)]">
          <Link2 size={18} className="shrink-0 text-[var(--dash-cyan)]" aria-hidden="true" />
          <span className="min-w-0 break-words">傳授技能配置</span>
        </h3>
        {linkSkill && (
          <span className="rounded-full bg-[var(--dash-fill)] px-2.5 py-1 text-xs font-semibold text-[var(--dash-muted)]">
            使用中預設 {activePresetNo}
          </span>
        )}
      </div>

      {!linkSkill && !error && (
        <div className="flex items-center gap-2 text-[var(--dash-muted)]" role="status" aria-live="polite">
          <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
          <span>傳授技能資料讀取中…</span>
        </div>
      )}

      {!linkSkill && error && (
        <div
          className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--dash-fill)] p-3"
          role="alert"
        >
          <span className="flex min-w-0 items-center gap-2 break-words text-[var(--dash-amber)]">
            <AlertCircle size={16} className="shrink-0" aria-hidden="true" />
            {error}
          </span>
          <button
            type="button"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--dash-line)] bg-[var(--vp-c-bg)] px-3 py-1.5 text-xs font-bold text-[var(--dash-cyan)]"
            onClick={() => void loadLinkSkill(true)}
            disabled={loading}
          >
            {loading ? (
              <LoaderCircle size={15} className="animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw size={15} aria-hidden="true" />
            )}
            重試
          </button>
        </div>
      )}

      {linkSkill && (
        <div className="grid min-w-0 gap-4">
          {error && (
            <div
              className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--dash-fill)] p-3"
              role="alert"
            >
              <span className="flex min-w-0 items-center gap-2 break-words text-[var(--dash-amber)]">
                <AlertCircle size={16} className="shrink-0" aria-hidden="true" />
                {error}
              </span>
              <button
                type="button"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--dash-line)] bg-[var(--vp-c-bg)] px-3 py-1.5 text-xs font-bold text-[var(--dash-cyan)]"
                onClick={() => void loadLinkSkill(true)}
                disabled={loading}
              >
                <RefreshCw size={15} aria-hidden="true" />
                重試
              </button>
            </div>
          )}

          <label className="relative block min-w-0">
            <span className="sr-only">搜尋傳授技能</span>
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dash-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜尋技能名稱、效果或說明"
              className="w-full min-w-0 rounded-lg border border-[var(--dash-line)] bg-[var(--dash-fill)] py-2 pl-9 pr-3 text-base text-[var(--dash-ink)]"
            />
          </label>

          <section className="min-w-0" aria-label="自身持有傳授">
            <h4 className="mb-2 text-sm font-bold text-[var(--dash-ink)]">自身持有傳授</h4>
            {visibleOwned ? (
              <ul className="m-0 grid list-none gap-2 p-0">
                <SkillRow skill={visibleOwned} badge="自身" />
              </ul>
            ) : (
              <p className="m-0 text-xs text-[var(--dash-muted)]">
                {ownedSkill
                  ? '自身持有傳授不符合目前搜尋條件。'
                  : '這名角色目前沒有自身持有傳授資料。'}
              </p>
            )}
          </section>

          <section className="min-w-0" aria-label="傳授技能預設">
            <div className="mb-2 flex min-w-0 flex-wrap gap-2" role="tablist" aria-label="傳授技能預設切換">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'active'}
                className={tabButtonClass(tab === 'active')}
                onClick={() => setTab('active')}
              >
                使用中預設
              </button>
              {PRESET_NOS.map((presetNo) => (
                <button
                  key={presetNo}
                  type="button"
                  role="tab"
                  aria-selected={tab === presetNo}
                  className={tabButtonClass(tab === presetNo)}
                  onClick={() => setTab(presetNo)}
                >
                  預設 {presetNo}
                  {presetNo === activePresetNo ? ' · 使用中' : ''}
                  {presetSkills[presetNo].length === 0 ? ' · 空' : ''}
                </button>
              ))}
            </div>

            {selectedPresetEmpty ? (
              <p className="m-0 text-xs text-[var(--dash-muted)]">此預設沒有傳授技能。</p>
            ) : visibleSkills.length === 0 ? (
              <p className="m-0 text-xs text-[var(--dash-muted)]">
                {selectedSkills.length === 0
                  ? '目前沒有可顯示的傳授技能。'
                  : '沒有符合搜尋條件的傳授技能。'}
              </p>
            ) : (
              <LinkSkillList key={`${cacheKey}-${tab}-${query}`}>
                {visibleSkills.map((skill) => (
                  <SkillRow key={`${tab}-${skill.skill_name}`} skill={skill} />
                ))}
              </LinkSkillList>
            )}
          </section>

          {shouldCompare && (
            <section className="min-w-0" aria-label="預設差異比對">
              <h4 className="mb-2 text-sm font-bold text-[var(--dash-ink)]">
                預設差異比對（使用中預設 {activePresetNo} → 預設 {tab}）
              </h4>
              {visibleDiffs.length === 0 ? (
                <p className="m-0 text-xs text-[var(--dash-muted)]">
                  {diffs.length === 0
                    ? '此預設與使用中預設沒有傳授技能差異。'
                    : '差異項目不符合目前搜尋條件。'}
                </p>
              ) : (
                <LinkSkillList key={`${cacheKey}-${tab}-${query}`}>
                  {visibleDiffs.map((diff) => (
                    <SkillRow
                      key={`${diff.kind}-${diff.skill.skill_name}`}
                      skill={diff.skill}
                      tone={diff.kind}
                      badge={
                        diff.kind === 'level'
                          ? `${DIFF_LABEL.level} Lv.${diff.fromLevel} → Lv.${diff.toLevel}`
                          : DIFF_LABEL[diff.kind]
                      }
                    />
                  ))}
                </LinkSkillList>
              )}
            </section>
          )}

          <p className="m-0 text-xs text-[var(--dash-muted)]">資料基準：{date || '—'}</p>
        </div>
      )}
    </section>
  );
}
