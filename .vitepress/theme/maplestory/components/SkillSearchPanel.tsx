import MapleTabs from './MapleTabs';
import React, { useEffect, useMemo, useState } from 'react';
import SkillPager, { SKILLS_PER_PAGE } from './SkillPager';
import { Search } from 'lucide-react';
import { SKILL_GRADES, type SkillDashboardData } from '../services/nexonService';
import type { Skill } from '../types';

type JobGrade = (typeof SKILL_GRADES)[number]['grade'];
type GradeFilter = 'all' | JobGrade;

const LIGHTWEIGHT_MESSAGE = '目前僅載入工具輕量資料，請切回「完整分析」後即可搜尋 0～6 轉與超技能';

interface IndexedSkill {
  key: string;
  grade: JobGrade;
  skill: Skill;
}

const gradeLabel = (grade: JobGrade) => {
  if (grade === 'hyperpassive') return '超技能被動';
  if (grade === 'hyperactive') return '超技能主動';
  return `${grade} 轉`;
};

const formatSkillText = (value?: string | null) => (value || '').replace(/\\n|\r\n?/g, '\n').trim();

const collectSkills = (data: SkillDashboardData): IndexedSkill[] => {
  const result: IndexedSkill[] = [];
  for (const { grade, key } of SKILL_GRADES) {
    const list = data[key]?.character_skill;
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

const matchesKeyword = (skill: Skill, keyword: string) => {
  if (!keyword) return true;
  const haystack = [skill.skill_name, skill.skill_description, skill.skill_effect, skill.skill_effect_next]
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

export default function SkillSearchPanel({ data }: { data: SkillDashboardData }) {
  const [keyword, setKeyword] = useState('');
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('all');
  const [page, setPage] = useState(1);

  const skills = useMemo(() => collectSkills(data), [data]);
  const availableGrades = useMemo(() => [...new Set(skills.map(item => item.grade))], [skills]);

  useEffect(() => {
    setKeyword('');
    setGradeFilter('all');
    setPage(1);
  }, [data.ocid, data.lastUpdated]);

  useEffect(() => {
    if (gradeFilter !== 'all' && !availableGrades.includes(gradeFilter)) setGradeFilter('all');
  }, [availableGrades, gradeFilter]);

  const normalizedKeyword = keyword.trim().toLowerCase();
  const matches = useMemo(() => skills.filter(item => matchesKeyword(item.skill, normalizedKeyword)), [skills, normalizedKeyword]);
  const filtered = gradeFilter === 'all' ? matches : matches.filter(item => item.grade === gradeFilter);
  const start = (page - 1) * SKILLS_PER_PAGE;
  const visible = filtered.slice(start, start + SKILLS_PER_PAGE);
  const loadedLabel = availableGrades.map(gradeLabel).join('、');

  if (skills.length === 0) {
    return (
      <section className="w-full min-w-0 max-w-full text-sm text-[var(--dash-ink)]" aria-label="已查詢角色技能搜尋">
        <p className="m-0 break-words text-[var(--dash-muted)]">{LIGHTWEIGHT_MESSAGE}</p>
      </section>
    );
  }

  return (
    <section className="w-full min-w-0 max-w-full space-y-3 text-sm text-[var(--dash-ink)]" aria-label="已查詢角色技能搜尋">
      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-2">
        <h3 className="!m-0 min-w-0 break-words font-bold">技能搜尋</h3>
        <span className="min-w-0 break-words text-xs text-[var(--dash-muted)]">已載入：{loadedLabel || '無'}</span>
      </div>

      <label className="relative isolate block min-w-0">
        <span className="sr-only">搜尋技能名稱、說明或效果</span>
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-[var(--dash-ink)]" aria-hidden="true" />
        <input
          type="search"
          value={keyword}
          onChange={event => { setKeyword(event.target.value); setPage(1); }}
          placeholder="搜尋技能名稱、說明或效果"
          autoComplete="off"
          className="box-border w-full min-w-0 max-w-full rounded-xl border border-[var(--dash-line)] bg-[var(--vp-c-bg)] py-2.5 pl-9 pr-3 text-base text-[var(--dash-ink)] outline-none focus-visible:border-[var(--dash-cyan)]"
        />
      </label>

      <MapleTabs label="轉職篩選" minSlot={availableGrades.some(grade => grade.startsWith('hyper')) ? 86 : 70} value={gradeFilter}
        tabs={(['all', ...availableGrades] as GradeFilter[]).map(key => ({
          key, label: <span>{key === 'all' ? '全部' : gradeLabel(key)}
            <small>{key === 'all' ? matches.length : matches.filter(item => item.grade === key).length}</small>
          </span>,
        }))}
        onChange={key => { setGradeFilter(key); setPage(1); }} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span role="status" className="text-xs text-[var(--dash-muted)]">
          符合 {filtered.length} 筆{filtered.length > SKILLS_PER_PAGE && `，顯示第 ${start + 1}～${start + visible.length} 筆`}
        </span>
        <SkillPager page={page} total={filtered.length} onChange={setPage} />
      </div>

      {filtered.length === 0 ? (
        <p className="m-0 break-words text-[var(--dash-muted)]">沒有符合的技能。</p>
      ) : (
        <ul className="m-0 grid list-none gap-2 p-0 lg:grid-cols-2">
          {visible.map(({ key, grade, skill }) => {
            const effect = formatSkillText(skill.skill_effect);
            const nextEffect = formatSkillText(skill.skill_effect_next);
            const description = formatSkillText(skill.skill_description);
            const name = skill.skill_name || '未命名技能';
            return (
              <li key={key} className="flex min-w-0 items-start gap-2.5 rounded-xl border border-[var(--dash-line)] bg-[var(--dash-fill)] p-3">
                <SkillIcon src={skill.skill_icon} />
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <strong className="min-w-0 break-words text-[var(--dash-ink)]">{name}</strong>
                    <span className="flex-none text-xs font-semibold text-[var(--dash-cyan)]">{gradeLabel(grade)}</span>
                    <span className="flex-none text-xs text-[var(--dash-muted)]">Lv.{skill.skill_level ?? '—'}</span>
                  </div>
                  {effect && <p className="mt-1 mb-0 whitespace-pre-wrap break-words text-xs text-[var(--dash-ink)]">{effect}</p>}
                  {description && description !== effect && <p className="mt-1 mb-0 whitespace-pre-wrap break-words text-xs text-[var(--dash-muted)]">{description}</p>}
                  {nextEffect && nextEffect !== effect && (
                    <div className="mt-2 border-l-2 border-[var(--dash-cyan)] pl-2 text-xs text-[var(--dash-ink)]">
                      <span className="font-semibold">下一等級效果</span>
                      <p className="mt-0.5 mb-0 whitespace-pre-wrap break-words">{nextEffect}</p>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

    </section>
  );
}
