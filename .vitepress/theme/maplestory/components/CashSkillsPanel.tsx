import type { DashboardData } from '../types';
import { formatCrystalExpiry, isPermanentExpiry } from '../services/mapleExpiry';

const CASH_PRESET_SOURCES = [
  { key: 'cash_item_equipment_base', label: '目前穿戴' },
  { key: 'cash_item_equipment_preset_1', label: '預設 1' },
  { key: 'cash_item_equipment_preset_2', label: '預設 2' },
  { key: 'cash_item_equipment_preset_3', label: '預設 3' },
  { key: 'additional_cash_item_equipment_base', label: '附加目前穿戴' },
  { key: 'additional_cash_item_equipment_preset_1', label: '附加預設 1' },
  { key: 'additional_cash_item_equipment_preset_2', label: '附加預設 2' },
  { key: 'additional_cash_item_equipment_preset_3', label: '附加預設 3' },
] as const;

interface CashSkillView {
  name?: string;
  icon?: string;
  description?: string;
  level?: number;
}

interface CashSkillItemView {
  key: string;
  name?: string;
  icon?: string;
  part?: string;
  slot?: string;
  sourceLabel: string;
  expiry?: string;
  skills: CashSkillView[];
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function readText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const text = value.trim();
  return text ? text : undefined;
}

function readNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function isNonEmptySkillField(value: unknown): boolean {
  if (value == null) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.some(entry => isNonEmptySkillField(entry));
  const record = asRecord(value);
  if (!record) return false;
  return Object.values(record).some(entry => isNonEmptySkillField(entry));
}

function readSkill(value: unknown): CashSkillView | null {
  const nameFromString = readText(value);
  if (nameFromString) return { name: nameFromString };

  const record = asRecord(value);
  if (!record) return null;

  const skill: CashSkillView = {
    name: readText(record.skill_name) ?? readText(record.name),
    icon: readText(record.skill_icon) ?? readText(record.icon),
    description:
      readText(record.skill_description)
      ?? readText(record.description)
      ?? readText(record.skill_effect),
    level: readNumber(record.skill_level) ?? readNumber(record.level),
  };

  return skill.name || skill.icon || skill.description || skill.level != null ? skill : null;
}

function collectSkills(value: unknown): CashSkillView[] {
  if (Array.isArray(value)) {
    return value.map(readSkill).filter((skill): skill is CashSkillView => skill !== null);
  }
  const single = readSkill(value);
  return single ? [single] : [];
}

function mergeSkills(primary: CashSkillView[], secondary: CashSkillView[]): CashSkillView[] {
  const merged = [...primary];
  for (const skill of secondary) {
    const existing = skill.name
      ? merged.find(entry => entry.name === skill.name)
      : undefined;
    if (!existing) {
      merged.push(skill);
      continue;
    }
    existing.icon ??= skill.icon;
    existing.description ??= skill.description;
    existing.level ??= skill.level;
  }
  return merged;
}

function formatValidExpiry(value: unknown): string | undefined {
  const raw = readText(value);
  if (!raw || isPermanentExpiry(raw) || raw === 'expired') return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [year, month, day] = raw.split('-').map(Number);
    const probe = new Date(Date.UTC(year, month - 1, day));
    if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) {
      return undefined;
    }
    return raw;
  }
  const time = Date.parse(raw);
  if (!Number.isFinite(time)) return undefined;
  return formatCrystalExpiry(raw);
}

function collectCashSkillItems(data: DashboardData): CashSkillItemView[] {
  const cash = asRecord(data.cashItemEquipment);
  if (!cash) return [];

  const items: CashSkillItemView[] = [];
  for (const source of CASH_PRESET_SOURCES) {
    const group = cash[source.key];
    if (!Array.isArray(group)) continue;

    group.forEach((entry, index) => {
      const item = asRecord(entry);
      if (!item) return;

      const skillsField = item.skills;
      const skillInfoField = item.skill_info;
      if (!isNonEmptySkillField(skillsField) && !isNonEmptySkillField(skillInfoField)) return;

      items.push({
        key: `${source.key}:${index}:${readText(item.cash_item_name) ?? 'item'}`,
        name: readText(item.cash_item_name),
        icon: readText(item.cash_item_icon),
        part: readText(item.cash_item_equipment_part),
        slot: readText(item.cash_item_equipment_slot),
        sourceLabel: source.label,
        expiry: formatValidExpiry(item.date_expire),
        skills: mergeSkills(collectSkills(skillInfoField), collectSkills(skillsField)),
      });
    });
  }
  return items;
}

export default function CashSkillsPanel({ data }: { data: DashboardData }) {
  const items = collectCashSkillItems(data);

  if (items.length === 0) {
    return (
      <section
        className="min-w-0 w-full max-w-full overflow-x-hidden rounded-xl border border-[var(--dash-line)] bg-[var(--vp-c-bg)] p-4 text-[var(--dash-ink)]"
        aria-label="點裝附加技能"
      >
        <h3 className="m-0 mb-3 min-w-0 break-words text-base font-bold text-[var(--dash-ink)]">點裝附加技能</h3>
        <p className="m-0 min-w-0 break-words text-sm leading-6 text-[var(--dash-muted)]">
          目前穿戴的點裝沒有附加技能資料
        </p>
      </section>
    );
  }

  return (
    <section
      className="w-full min-w-0 max-w-full space-y-3 overflow-x-hidden rounded-xl border border-[var(--dash-line)] bg-[var(--vp-c-bg)] p-4 text-sm text-[var(--dash-ink)]"
      aria-label="點裝附加技能"
    >
      <h3 className="!m-0 break-words text-base font-bold text-[var(--dash-ink)]">點裝附加技能</h3>
      <ul className="m-0 list-none space-y-3 p-0">
        {items.map(item => (
          <li
            key={item.key}
            className="min-w-0 max-w-full rounded-xl border border-[var(--dash-line)] bg-[var(--dash-fill)] p-3"
          >
            <div className="flex min-w-0 items-start gap-2.5">
              {item.icon && (
                <img
                  src={item.icon}
                  alt=""
                  width={32}
                  height={32}
                  className="h-8 w-8 shrink-0 object-contain"
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                  {item.name && (
                    <strong className="min-w-0 break-words text-[var(--dash-ink)]">{item.name}</strong>
                  )}
                  <span className="rounded-md bg-[var(--vp-c-bg)] px-1.5 py-0.5 text-xs font-semibold text-[var(--dash-cyan)]">
                    {item.sourceLabel}
                  </span>
                </div>
                {(item.part || item.slot) && (
                  <p className="mt-0.5 break-words text-xs text-[var(--dash-muted)]">
                    {[item.part, item.slot && item.slot !== item.part ? item.slot : undefined]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
                {item.expiry && (
                  <p className="mt-0.5 break-words text-xs text-[var(--dash-amber)]">
                    到期 {item.expiry}
                  </p>
                )}
              </div>
            </div>

            {item.skills.length > 0 && (
              <ul className="mt-2.5 m-0 list-none space-y-2 p-0">
                {item.skills.map((skill, skillIndex) => (
                  <li
                    key={`${item.key}:skill:${skillIndex}:${skill.name ?? ''}`}
                    className="flex min-w-0 items-start gap-2 rounded-lg bg-[var(--vp-c-bg)] px-2.5 py-2"
                  >
                    {skill.icon && (
                      <img
                        src={skill.icon}
                        alt=""
                        width={24}
                        height={24}
                        className="mt-0.5 h-6 w-6 shrink-0 object-contain"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      {(skill.name || skill.level != null) && (
                        <p className="m-0 break-words font-semibold text-[var(--dash-ink)]">
                          {skill.name}
                          {skill.level != null && (
                            <span className="ml-1.5 text-xs font-medium text-[var(--dash-cyan)]">
                              Lv.{skill.level}
                            </span>
                          )}
                        </p>
                      )}
                      {skill.description && (
                        <p className="mt-0.5 m-0 break-words text-xs leading-relaxed text-[var(--dash-muted)]">
                          {skill.description}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
