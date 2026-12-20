import React from 'react';
import type { DashboardData } from '../types';

const EMPTY_MESSAGE = '目前查詢未包含師徒能力加成資料（或角色未啟用師徒系統）';

type MentorshipRow = {
  key: string;
  label: string;
  value: string;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const formatScalar = (value: unknown): string | null => {
  if (value == null) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed ? trimmed : null;
  }
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'boolean') return value ? '是' : '否';
  if (typeof value === 'bigint') return value.toString();
  return null;
};

const readConfirmedStatPair = (value: Record<string, unknown>) => {
  const hasName = Object.prototype.hasOwnProperty.call(value, 'stat_name');
  const hasValue = Object.prototype.hasOwnProperty.call(value, 'stat_value');
  if (!hasName && !hasValue) return null;
  const label = formatScalar(value.stat_name);
  const amount = formatScalar(value.stat_value);
  if (!label && !amount) return null;
  return {
    label: label ?? '未命名項目',
    value: amount ?? '—',
  };
};

const collectRows = (value: unknown, path: string): MentorshipRow[] => {
  if (value == null) return [];

  const scalar = formatScalar(value);
  if (scalar !== null) {
    return [{ key: path || 'value', label: path || '師徒能力加成', value: scalar }];
  }

  if (Array.isArray(value)) {
    return value.flatMap((item, index) =>
      collectRows(item, path ? `${path}.${index + 1}` : `項目 ${index + 1}`),
    );
  }

  if (!isRecord(value)) return [];

  const pair = readConfirmedStatPair(value);
  const extraEntries = Object.entries(value).filter(([key]) => key !== 'stat_name' && key !== 'stat_value');
  const extraRows = extraEntries.flatMap(([key, nested]) =>
    collectRows(nested, path ? `${path}.${key}` : key),
  );

  if (pair) {
    return [
      { key: path || pair.label, label: pair.label, value: pair.value },
      ...extraRows,
    ];
  }

  return Object.entries(value).flatMap(([key, nested]) =>
    collectRows(nested, path ? `${path}.${key}` : key),
  );
};

const readMentorshipStat = (data: DashboardData): unknown =>
  (data.stat as unknown as Record<string, unknown> | null | undefined)?.mentorship_stat;

export default function MentorshipPanel({ data }: { data: DashboardData }) {
  const mentorshipStat = readMentorshipStat(data);
  const rows = collectRows(mentorshipStat, '');
  const characterName = data.basic?.character_name;

  return (
    <section
      className="min-w-0 w-full max-w-full overflow-x-hidden rounded-xl border border-[var(--dash-line)] bg-[var(--vp-c-bg)] p-4 text-[var(--dash-ink)]"
      aria-label="師徒能力加成分析"
    >
      <header className="mb-3 flex min-w-0 flex-wrap items-baseline justify-between gap-2">
        <h3 className="m-0 min-w-0 break-words text-base font-bold text-[var(--dash-ink)]">
          師徒能力加成分析
        </h3>
        {characterName ? (
          <span className="min-w-0 break-words text-xs text-[var(--dash-muted)]">{characterName}</span>
        ) : null}
      </header>

      {rows.length === 0 ? (
        <p className="m-0 break-words text-sm leading-6 text-[var(--dash-muted)]">{EMPTY_MESSAGE}</p>
      ) : (
        <ul className="m-0 grid min-w-0 list-none gap-2 p-0">
          {rows.map((row) => (
            <li
              key={row.key}
              className="grid min-w-0 grid-cols-1 gap-1 rounded-lg bg-[var(--dash-fill)] px-3 py-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-3"
            >
              <span className="min-w-0 break-words text-sm text-[var(--dash-muted)]">{row.label}</span>
              <strong className="min-w-0 break-all text-sm font-bold tabular-nums text-[var(--dash-cyan)] sm:text-right">
                {row.value}
              </strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
