import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronUp, Crown, LoaderCircle, Search, Shield, Users, X } from 'lucide-react';
import { SERVER_ICONS } from '../constants';
import { maintenanceFetch } from '../services/maintenanceAccess';
import { getTaiwanDate } from '../services/nexonService';
import './modals.css';

/** Official `GET /maplestorytw/v1/guild/id` body. Confirmed in guild-import.ts. */
interface GuildIdResponse {
  oguild_id?: string;
}

/** Official guild skill row used by `guild_skill` and `guild_noblesse_skill`. */
interface GuildSkill {
  skill_name?: string;
  skill_description?: string;
  skill_level?: number;
  skill_effect?: string;
  skill_icon?: string;
}

/**
 * Official `GET /maplestorytw/v1/guild/basic` body.
 * guild-import.ts only types the roster subset used for import:
 * date, world_name, guild_name, guild_member_count, guild_member.
 * Remaining display fields follow the TMS Open API schema.
 * `guild_mark` / `guild_mark_custom` are shown only when the payload includes them.
 */
interface GuildBasicResponse {
  date?: string | null;
  world_name?: string;
  guild_name?: string;
  guild_level?: number;
  guild_fame?: number;
  guild_point?: number;
  guild_master_name?: string;
  guild_member_count?: number;
  guild_member?: string[];
  guild_skill?: GuildSkill[];
  guild_noblesse_skill?: GuildSkill[];
  guild_mark?: string | null;
  guild_mark_custom?: string | null;
}

interface GuildLookupResult {
  oguildId: string;
  basic: GuildBasicResponse;
}

type MemberFilter = 'all' | 'master';

const PROXY_NOT_READY_MESSAGE = '公會代理路徑尚未部署，部署後即可查詢';
const LOOKUP_FAILED_MESSAGE = '查無此公會或暫時無法取得';
const WORLD_NAMES = Object.keys(SERVER_ICONS);
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const guildLookupCache = new Map<string, GuildLookupResult>();

const cacheKeyOf = (guildName: string, worldName: string, date: string) =>
  `${worldName}\u0000${guildName}\u0000${date}`;

const readErrorCode = async (response: Response): Promise<string | undefined> => {
  try {
    const payload = await response.clone().json() as { error?: { code?: string }; code?: string };
    return payload?.error?.code ?? payload?.code;
  } catch {
    return undefined;
  }
};

const lookupErrorMessage = async (response: Response): Promise<string> => {
  if (response.status === 404) {
    const code = await readErrorCode(response);
    if (code === 'unknown_nexon_route') return PROXY_NOT_READY_MESSAGE;
  }
  return LOOKUP_FAILED_MESSAGE;
};

const asTrimmedString = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

const asFiniteNumber = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

const asStringList = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string' && item.trim() !== '').map((item) => item.trim())
    : [];

const asSkillList = (value: unknown): GuildSkill[] =>
  Array.isArray(value)
    ? value.filter((item): item is GuildSkill => Boolean(item) && typeof item === 'object' && !Array.isArray(item))
    : [];

const markImageSrc = (value: unknown): string | null => {
  const raw = asTrimmedString(value);
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw) || raw.startsWith('data:image/')) return raw;
  return null;
};

const formatCount = (value: number | null): string =>
  value === null ? '—' : value.toLocaleString('zh-TW');

async function fetchGuildLookup(
  guildName: string,
  worldName: string,
  date: string,
  signal: AbortSignal,
): Promise<GuildLookupResult> {
  const key = cacheKeyOf(guildName, worldName, date);
  const cached = guildLookupCache.get(key);
  if (cached) return cached;

  const idParams = new URLSearchParams({ guild_name: guildName, world_name: worldName });
  const idResponse = await maintenanceFetch(`/api/nexon/guild/id?${idParams}`, {
    headers: { accept: 'application/json' },
    signal,
  });
  if (!idResponse.ok) {
    throw new Error(await lookupErrorMessage(idResponse));
  }
  const idPayload = await idResponse.json() as GuildIdResponse;
  const oguildId = asTrimmedString(idPayload?.oguild_id);
  if (!oguildId) throw new Error(LOOKUP_FAILED_MESSAGE);

  const basicParams = new URLSearchParams({ oguild_id: oguildId });
  if (date) basicParams.set('date', date);
  const basicResponse = await maintenanceFetch(`/api/nexon/guild/basic?${basicParams}`, {
    headers: { accept: 'application/json' },
    signal,
  });
  if (!basicResponse.ok) {
    throw new Error(await lookupErrorMessage(basicResponse));
  }
  const basicPayload = await basicResponse.json() as unknown;
  if (!basicPayload || typeof basicPayload !== 'object' || Array.isArray(basicPayload)) {
    throw new Error(LOOKUP_FAILED_MESSAGE);
  }

  const result: GuildLookupResult = { oguildId, basic: basicPayload as GuildBasicResponse };
  guildLookupCache.set(key, result);
  return result;
}

function GuildMark({ basic }: { basic: GuildBasicResponse }) {
  const customSrc = markImageSrc(basic.guild_mark_custom);
  const markSrc = markImageSrc(basic.guild_mark);
  const src = customSrc || markSrc;
  if (!src) return null;
  return (
    <img
      src={src}
      alt={`${asTrimmedString(basic.guild_name) || '公會'}標誌`}
      width={48}
      height={48}
      className="h-12 w-12 shrink-0 rounded-md object-contain"
      style={{ border: '1px solid var(--mm-line)', background: 'var(--mm-surface-elevated)' }}
    />
  );
}

function SkillSection({
  title,
  skills,
  expanded,
  onToggle,
}: {
  title: string;
  skills: GuildSkill[];
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <section className="maple-ui-subcard min-w-0 overflow-hidden">
      <button
        type="button"
        data-no-glass=""
        className="maple-ui-btn maple-guild-accordion-btn flex w-full min-w-0 items-center justify-between gap-2 px-3 py-2.5 text-left"
        aria-expanded={expanded}
        onClick={onToggle}
      >
        <span className="min-w-0 truncate text-sm font-bold">{title}（{skills.length}）</span>
        {expanded ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
      </button>
      {expanded ? (
        <ul className="m-0 flex list-none flex-col gap-2 p-3 pt-0">
          {skills.length === 0 ? (
            <li className="maple-ui-muted text-sm">目前沒有技能資料</li>
          ) : skills.map((skill, index) => {
            const name = asTrimmedString(skill.skill_name) || `技能 ${index + 1}`;
            const icon = markImageSrc(skill.skill_icon);
            const level = asFiniteNumber(skill.skill_level);
            return (
              <li
                key={`${name}-${index}`}
                className="flex min-w-0 items-start gap-2 rounded-md px-2 py-2"
                style={{ background: 'var(--mm-surface-elevated)', border: '1px solid var(--mm-line)' }}
              >
                {icon ? (
                  <img src={icon} alt="" width={28} height={28} className="mt-0.5 h-7 w-7 shrink-0 object-contain" />
                ) : null}
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <strong className="break-all text-sm">{name}</strong>
                    {level !== null ? <span className="maple-ui-muted text-xs">Lv.{level}</span> : null}
                  </div>
                  {asTrimmedString(skill.skill_effect) ? (
                    <p className="m-0 mt-1 break-words text-xs" style={{ color: 'var(--mm-ink)' }}>
                      {asTrimmedString(skill.skill_effect)}
                    </p>
                  ) : null}
                  {asTrimmedString(skill.skill_description) ? (
                    <p className="maple-ui-muted m-0 mt-1 break-words text-xs">
                      {asTrimmedString(skill.skill_description)}
                    </p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}

export default function GuildLookupModal({
  onClose,
  initialGuildName = '',
  initialWorldName = '',
  onSelectCharacter,
}: {
  onClose: () => void;
  initialGuildName?: string;
  initialWorldName?: string;
  onSelectCharacter?: (name: string) => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const worldOptions = initialWorldName && !WORLD_NAMES.includes(initialWorldName)
    ? [initialWorldName, ...WORLD_NAMES]
    : WORLD_NAMES;
  const defaultWorld = initialWorldName || WORLD_NAMES[0] || '';
  const [guildName, setGuildName] = useState(initialGuildName);
  const [worldName, setWorldName] = useState(defaultWorld);
  const [date, setDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GuildLookupResult | null>(null);
  const [memberQuery, setMemberQuery] = useState('');
  const [memberFilter, setMemberFilter] = useState<MemberFilter>('all');
  const [selectedMember, setSelectedMember] = useState<string | null>(null);
  const [skillsOpen, setSkillsOpen] = useState(false);
  const [noblesseOpen, setNoblesseOpen] = useState(false);

  const maxDate = getTaiwanDate();

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey) {
        if (document.activeElement === first || !dialogRef.current.contains(document.activeElement)) {
          event.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !dialogRef.current.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      previousFocused?.focus();
      abortRef.current?.abort();
    };
  }, [onClose]);

  const runLookup = useCallback(async (nextGuildName: string, nextWorldName: string, nextDate: string) => {
    const normalizedGuild = nextGuildName.trim().normalize('NFC');
    const normalizedWorld = nextWorldName.trim().normalize('NFC');
    const normalizedDate = nextDate.trim();
    if (!normalizedGuild || !normalizedWorld) {
      setError('請輸入公會名稱並選擇伺服器');
      setResult(null);
      return;
    }
    if (normalizedDate && !DATE_PATTERN.test(normalizedDate)) {
      setError(LOOKUP_FAILED_MESSAGE);
      setResult(null);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);
    setSelectedMember(null);
    setMemberQuery('');
    setMemberFilter('all');

    try {
      const payload = await fetchGuildLookup(normalizedGuild, normalizedWorld, normalizedDate, controller.signal);
      if (!controller.signal.aborted) setResult(payload);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (!controller.signal.aborted) {
        setResult(null);
        setError(err instanceof Error && err.message === PROXY_NOT_READY_MESSAGE
          ? PROXY_NOT_READY_MESSAGE
          : LOOKUP_FAILED_MESSAGE);
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (initialGuildName.trim() && initialWorldName.trim()) {
      void runLookup(initialGuildName, initialWorldName, '');
    }
  }, [initialGuildName, initialWorldName, runLookup]);

  const basic = result?.basic;
  const members = useMemo(() => asStringList(basic?.guild_member), [basic]);
  const masterName = asTrimmedString(basic?.guild_master_name);
  const guildSkills = useMemo(() => asSkillList(basic?.guild_skill), [basic]);
  const noblesseSkills = useMemo(() => asSkillList(basic?.guild_noblesse_skill), [basic]);
  const resultWorld = asTrimmedString(basic?.world_name) || worldName;
  const worldIcon = SERVER_ICONS[resultWorld];

  const filteredMembers = useMemo(() => {
    const keyword = memberQuery.trim().toLowerCase();
    return members.filter((name) => {
      if (memberFilter === 'master' && name !== masterName) return false;
      if (keyword && !name.toLowerCase().includes(keyword)) return false;
      return true;
    });
  }, [masterName, memberFilter, memberQuery, members]);

  if (typeof document === 'undefined') return null;

  return createPortal((
    <div
      className="maple-ui-backdrop fixed inset-0 z-[10020] flex items-end justify-center p-2 sm:items-center sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="maple-guild-lookup-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <style>{`
        .maple-guild-lookup-modal { width: min(100%, 760px); max-width: 100%; }
        .maple-guild-lookup-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
        @media (max-width: 420px) {
          .maple-guild-lookup-grid { grid-template-columns: minmax(0, 1fr); }
          .maple-guild-lookup-modal { max-height: 96dvh; }
        }
      `}</style>
      <div
        ref={dialogRef}
        data-no-glass=""
        className="maple-ui-modal maple-guild-lookup-modal flex max-h-[92dvh] w-full flex-col overflow-hidden"
      >
        <header className="maple-ui-header flex shrink-0 items-start justify-between gap-3 border-b px-3 py-3 sm:px-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="maple-ui-icon-badge mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center" aria-hidden="true">
              <Shield size={20} />
            </span>
            <div className="min-w-0">
              <h2 id="maple-guild-lookup-title" className="maple-ui-title m-0 text-lg font-extrabold leading-tight">
                公會查詢與成員名冊
              </h2>
              <p className="maple-ui-subtitle m-0 mt-1 text-xs">
                以官方公會名稱與伺服器查詢基本資料、名冊與技能
              </p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="關閉公會查詢"
            className="maple-ui-btn-close inline-flex h-9 w-9 shrink-0 items-center justify-center p-0"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-3 py-3 sm:px-5">
          <form
            className="flex min-w-0 flex-col gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void runLookup(guildName, worldName, date);
            }}
          >
            <div className="maple-guild-lookup-grid">
              <label className="flex min-w-0 flex-col gap-1 text-xs">
                <span className="maple-ui-label">公會名稱</span>
                <input
                  className="maple-ui-input w-full min-w-0 px-3 py-2 text-sm"
                  value={guildName}
                  onChange={(event) => setGuildName(event.target.value)}
                  maxLength={64}
                  autoComplete="off"
                  placeholder="輸入公會名稱"
                />
              </label>
              <label className="flex min-w-0 flex-col gap-1 text-xs">
                <span className="maple-ui-label">伺服器</span>
                <select
                  className="maple-ui-select w-full min-w-0 px-3 py-2 text-sm"
                  value={worldName}
                  onChange={(event) => setWorldName(event.target.value)}
                >
                  {worldOptions.map((name) => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-end">
              <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs">
                <span className="maple-ui-label">查詢日期（選填）</span>
                <input
                  type="date"
                  className="maple-ui-input w-full min-w-0 px-3 py-2 text-sm"
                  value={date}
                  max={maxDate}
                  onChange={(event) => setDate(event.target.value)}
                />
              </label>
              <button
                type="submit"
                className="maple-ui-btn-primary inline-flex h-10 shrink-0 items-center justify-center gap-1.5 px-4 text-sm font-bold"
                disabled={loading}
              >
                {loading ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <Search size={16} aria-hidden="true" />}
                查詢公會
              </button>
            </div>
          </form>

          {error ? (
            <p className="maple-ui-callout-danger mt-3 rounded-md px-3 py-2 text-sm" role="alert">{error}</p>
          ) : null}

          {basic ? (
            <div className="mt-4 flex min-w-0 flex-col gap-3">
              <section className="maple-ui-subcard min-w-0 p-3">
                <div className="flex min-w-0 items-start gap-3">
                  <GuildMark basic={basic} />
                  <div className="min-w-0 flex-1">
                    <h3 className="m-0 break-all text-base font-extrabold">
                      {asTrimmedString(basic.guild_name) || guildName.trim() || '未命名公會'}
                    </h3>
                    <p className="maple-ui-muted m-0 mt-1 flex min-w-0 items-center gap-1.5 text-xs">
                      {worldIcon ? <img src={worldIcon} alt="" width={14} height={14} className="h-3.5 w-3.5 shrink-0 object-contain" /> : null}
                      <span className="truncate">{resultWorld || '—'}</span>
                      {asTrimmedString(basic.date) ? <span className="truncate">· {asTrimmedString(basic.date)}</span> : null}
                    </p>
                  </div>
                </div>
                <dl className="maple-guild-lookup-grid mt-3 mb-0">
                  {[
                    ['等級', formatCount(asFiniteNumber(basic.guild_level))],
                    ['名聲', formatCount(asFiniteNumber(basic.guild_fame))],
                    ['公會點數', formatCount(asFiniteNumber(basic.guild_point))],
                    ['會長', masterName || '—'],
                    ['成員數', formatCount(asFiniteNumber(basic.guild_member_count) ?? members.length)],
                  ].map(([label, value]) => (
                    <div key={label} className="min-w-0 rounded-md px-2.5 py-2" style={{ background: 'var(--mm-surface-elevated)', border: '1px solid var(--mm-line)' }}>
                      <dt className="maple-ui-label m-0 text-[11px]">{label}</dt>
                      <dd className="m-0 mt-0.5 break-all text-sm font-bold">{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>

              <section className="maple-ui-subcard min-w-0 p-2 sm:p-3">
                <div className="mb-2 flex min-w-0 items-center gap-2">
                  <Users size={16} aria-hidden="true" style={{ color: 'var(--mm-cyan)' }} />
                  <h3 className="m-0 text-sm font-extrabold">成員名冊</h3>
                  <span className="maple-ui-muted text-xs">{filteredMembers.length} / {members.length}</span>
                </div>
                <div className="maple-guild-lookup-grid">
                  <label className="flex min-w-0 flex-col gap-1 text-xs">
                    <span className="maple-ui-label">搜尋成員</span>
                    <input
                      className="maple-ui-input w-full min-w-0 px-3 py-2 text-sm"
                      value={memberQuery}
                      onChange={(event) => setMemberQuery(event.target.value)}
                      placeholder="輸入角色名稱"
                    />
                  </label>
                  <label className="flex min-w-0 flex-col gap-1 text-xs">
                    <span className="maple-ui-label">篩選</span>
                    <select
                      className="maple-ui-select w-full min-w-0 px-3 py-2 text-sm"
                      value={memberFilter}
                      onChange={(event) => setMemberFilter(event.target.value as MemberFilter)}
                    >
                      <option value="all">全部成員</option>
                      <option value="master">僅會長</option>
                    </select>
                  </label>
                </div>
                {selectedMember ? (
                  <div className="maple-ui-callout-cyan mt-2 mb-0 flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-md px-3 py-2 text-sm">
                    <p className="m-0 min-w-0 break-all">已選取成員：{selectedMember}</p>
                    {onSelectCharacter ? (
                      <button
                        type="button"
                        className="maple-ui-btn-primary inline-flex h-8 shrink-0 items-center justify-center px-3 text-xs font-bold"
                        onClick={() => onSelectCharacter(selectedMember)}
                      >
                        查詢此角色
                      </button>
                    ) : null}
                  </div>
                ) : null}
                <ul className="mt-2 mb-0 grid max-h-64 min-w-0 grid-cols-2 list-none gap-1.5 overflow-x-hidden overflow-y-auto p-1 sm:grid-cols-3 md:grid-cols-4">
                  {filteredMembers.length === 0 ? (
                    <li className="maple-ui-muted col-span-full px-1 py-2 text-sm">沒有符合條件的成員</li>
                  ) : filteredMembers.map((name) => {
                    const isMaster = Boolean(masterName) && name === masterName;
                    const isSelected = selectedMember === name;
                    return (
                      <li key={name} className="min-w-0">
                        <button
                          type="button"
                          data-no-glass=""
                          className={`maple-ui-btn maple-guild-member-btn flex min-h-9 w-full min-w-0 items-center justify-between gap-1 px-1 py-1.5 text-left text-xs min-[360px]:text-[13px] sm:px-2 sm:text-sm ${isSelected ? 'maple-ui-btn-active' : ''}`}
                          title={name}
                          aria-pressed={isSelected}
                          onClick={() => setSelectedMember(name)}
                        >
                          <span className="min-w-0 truncate">{name}</span>
                          {isMaster && <Crown className="shrink-0" size={13} role="img" aria-label="會長" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>

              <SkillSection
                title="公會技能"
                skills={guildSkills}
                expanded={skillsOpen}
                onToggle={() => setSkillsOpen((open) => !open)}
              />
              <SkillSection
                title="貴族技能"
                skills={noblesseSkills}
                expanded={noblesseOpen}
                onToggle={() => setNoblesseOpen((open) => !open)}
              />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  ), document.body);
}
