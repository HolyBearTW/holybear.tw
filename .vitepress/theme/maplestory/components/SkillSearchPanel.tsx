import React, { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { DashboardData, Skill } from '../types';

const JOB_GRADES = [0, 1, 2, 3, 4, 5, 6] as const;
type JobGrade = (typeof JOB_GRADES)[number];
type GradeFilter = 'all' | JobGrade;

const PAGE_SIZE = 60;
const LIGHTWEIGHT_MESSAGE = '目前僅載入工具輕量資料，請切回「完整分析」後即可搜尋 0～6 轉技能';

interface IndexedSkill {
  key: string;
  grade: JobGrade;
  skill: Skill;
}

const skillGroupOf = (data: DashboardData, grade: JobGrade) => data[`skill${grade}`];

const formatSkillText = (value?: string) => (value || '').replace(/\\n/g, '\n').trim();

const collectSkills = (data: DashboardData): IndexedSkill[] => {
  const result: IndexedSkill[] = [];
  for (const grade of JOB_GRADES) {
    const list = skillGroupOf(data, grade)?.character_skill;
    if (!Array.isArray(list)) continue;
    list.forEach((skill, index) => {
      if (!skill) return;
      result.push({
        key: `${grade}-${index}-${skill.skill_name || ''}`,
        grade,
        skill,
      });
    });
  }
  return result;
};

const loadedGradesOf = (data: DashboardData): JobGrade[] =>
  JOB_GRADES.filter(grade => Boolean(skillGroupOf(data, grade)));

const gradesWithSkillsOf = (skills: IndexedSkill[]): JobGrade[] => {
  const present = new Set(skills.map(item => item.grade));
  return JOB_GRADES.filter(grade => present.has(grade));
};

const matchesKeyword = (skill: Skill, keyword: string) => {
  if (!keyword) return true;
  const haystack = [skill.skill_name, skill.skill_description, skill.skill_effect]
    .filter(Boolean)
    .join('\n')
    .toLowerCase();
  return haystack.includes(keyword);
};

function SkillIcon({ src }: { src?: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (!src || failed) {
    return <span className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-md bg-[var(--dash-fill)] text-[10px] font-bold text-[var(--dash-muted)]" aria-hidden="true">技</span>;
  }
  return <img src={src} alt="" width={32} height={32} className="h-8 w-8 flex-none rounded-md object-contain" onError={() => setFailed(true)} />;
}

export default function SkillSearchPanel({ data }: { data: DashboardData }) {
  const [keyword, setKeyword] = useState('');
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const skills = useMemo(() => collectSkills(data), [data]);
  const loadedGrades = useMemo(() => loadedGradesOf(data), [data]);
  const availableGrades = useMemo(() => gradesWithSkillsOf(skills), [skills]);

  useEffect(() => {
    setKeyword('');
    setGradeFilter('all');
    setVisibleCount(PAGE_SIZE);
  }, [data.ocid, data.lastUpdated]);

  useEffect(() => {
    if (gradeFilter !== 'all' && !availableGrades.includes(gradeFilter)) setGradeFilter('all');
  }, [availableGrades, gradeFilter]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [keyword, gradeFilter]);

  const normalizedKeyword = keyword.trim().toLowerCase();
  const filtered = useMemo(() => skills.filter(item => {
    if (gradeFilter !== 'all' && item.grade !== gradeFilter) return false;
    return matchesKeyword(item.skill, normalizedKeyword);
  }), [skills, gradeFilter, normalizedKeyword]);

  const visible = filtered.slice(0, visibleCount);
  const remaining = Math.max(0, filtered.length - visible.length);
  const loadedLabel = loadedGrades.map(grade => `${grade} 轉`).join('、');

  if (skills.length === 0) {
    return (
      <section className="w-full min-w-0 max-w-full overflow-x-hidden text-sm text-[var(--dash-ink)]" aria-label="已查詢角色技能搜尋">
        <p className="m-0 break-words text-[var(--dash-muted)]">{LIGHTWEIGHT_MESSAGE}</p>
      </section>
    );
  }

  return (
    <section className="w-full min-w-0 max-w-full space-y-3 overflow-x-hidden text-sm text-[var(--dash-ink)]" aria-label="已查詢角色技能搜尋">
      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-2">
        <h3 className="!m-0 min-w-0 break-words font-bold">技能搜尋</h3>
        <span className="min-w-0 break-words text-xs text-[var(--dash-muted)]">已載入：{loadedLabel || '無'}</span>
      </div>

      <label className="relative block min-w-0">
        <span className="sr-only">搜尋技能名稱、說明或效果</span>
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dash-muted)]" aria-hidden="true" />
        <input
          type="search"
          value={keyword}
          onChange={event => setKeyword(event.target.value)}
          placeholder="搜尋技能名稱、說明或效果"
          autoComplete="off"
          className="box-border w-full min-w-0 max-w-full rounded-xl border border-[var(--dash-line)] bg-[var(--vp-c-bg)] py-2.5 pl-9 pr-3 text-base text-[var(--dash-ink)] outline-none focus-visible:border-[var(--dash-cyan)]"
        />
      </label>

      <div className="flex min-w-0 flex-wrap gap-1.5" role="group" aria-label="轉職篩選">
        <button
          type="button"
          aria-pressed={gradeFilter === 'all'}
          onClick={() => setGradeFilter('all')}
          className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${gradeFilter === 'all' ? 'border-[var(--dash-cyan)] bg-[var(--dash-glow)] text-[var(--dash-cyan)]' : 'border-[var(--dash-line)] bg-[var(--dash-fill)] text-[var(--dash-muted)]'}`}
        >
          全部
        </button>
        {availableGrades.map(grade => (
          <button
            key={grade}
            type="button"
            aria-pressed={gradeFilter === grade}
            onClick={() => setGradeFilter(grade)}
            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${gradeFilter === grade ? 'border-[var(--dash-cyan)] bg-[var(--dash-glow)] text-[var(--dash-cyan)]' : 'border-[var(--dash-line)] bg-[var(--dash-fill)] text-[var(--dash-muted)]'}`}
          >
            {grade} 轉
          </button>
        ))}
      </div>

      <p className="m-0 break-words text-xs text-[var(--dash-muted)]">
        符合 {filtered.length} 筆{filtered.length > visible.length ? `，目前顯示 ${visible.length} 筆` : ''}
      </p>

      {filtered.length === 0 ? (
        <p className="m-0 break-words text-[var(--dash-muted)]">沒有符合的技能。</p>
      ) : (
        <ul className="m-0 list-none space-y-2 p-0">
          {visible.map(({ key, grade, skill }) => {
            const effect = formatSkillText(skill.skill_effect);
            const description = formatSkillText(skill.skill_description);
            const name = skill.skill_name || '未命名技能';
            return (
              <li key={key} className="flex min-w-0 items-start gap-2.5 rounded-xl border border-[var(--dash-line)] bg-[var(--dash-fill)] p-3">
                <SkillIcon src={skill.skill_icon} />
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <strong className="min-w-0 break-words text-[var(--dash-ink)]">{name}</strong>
                    <span className="flex-none text-xs font-semibold text-[var(--dash-cyan)]">{grade} 轉</span>
                    <span className="flex-none text-xs text-[var(--dash-muted)]">Lv.{skill.skill_level ?? '—'}</span>
                  </div>
                  {effect && <p className="mt-1 mb-0 whitespace-pre-wrap break-words text-xs text-[var(--dash-ink)]">{effect}</p>}
                  {description && description !== effect && <p className="mt-1 mb-0 whitespace-pre-wrap break-words text-xs text-[var(--dash-muted)]">{description}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {remaining > 0 && (
        <button
          type="button"
          onClick={() => setVisibleCount(count => count + PAGE_SIZE)}
          className="w-full min-w-0 rounded-xl border border-[var(--dash-line)] bg-[var(--vp-c-bg)] px-3 py-2 text-sm font-bold text-[var(--dash-cyan)] hover:border-[var(--dash-cyan)] hover:bg-[var(--dash-glow)]"
        >
          載入更多（尚餘 {remaining} 筆）
        </button>
      )}
    </section>
  );
}
