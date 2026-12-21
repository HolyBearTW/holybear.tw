import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export const SKILLS_PER_PAGE = 6;

export default function SkillPager({ page, total, onChange }: {
  page: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const pages = Math.ceil(total / SKILLS_PER_PAGE);
  if (pages <= 1) return null;

  return (
    <nav aria-label="技能分頁" className="mt-skill-pager">
      <button type="button" disabled={page === 1} onClick={() => onChange(page - 1)}>
        <ChevronLeft size={16} aria-hidden="true" />上一頁
      </button>
      <select aria-label="跳至技能頁次" value={page} onChange={event => onChange(Number(event.target.value))}>
        {Array.from({ length: pages }, (_, i) => <option key={i} value={i + 1}>第 {i + 1} / {pages} 頁</option>)}
      </select>
      <button type="button" disabled={page === pages} onClick={() => onChange(page + 1)}>
        下一頁<ChevronRight size={16} aria-hidden="true" />
      </button>
    </nav>
  );
}
