import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Info, LoaderCircle, RefreshCw, Sparkles } from 'lucide-react';
import { maintenanceFetch } from '../services/maintenanceAccess';
import { getTaiwanDate } from '../services/nexonService';
import type { DashboardData } from '../types';
import './maplePropensity.css';

type PropensityFieldKey =
  | 'charisma_level'
  | 'sensibility_level'
  | 'insight_level'
  | 'willingness_level'
  | 'handicraft_level'
  | 'charm_level';

interface PropensityResponse {
  date?: string | null;
  charisma_level?: number | null;
  sensibility_level?: number | null;
  insight_level?: number | null;
  willingness_level?: number | null;
  handicraft_level?: number | null;
  charm_level?: number | null;
}

interface PropensityItem {
  key: PropensityFieldKey;
  label: string;
  level: number | null;
}

const MAX_LEVEL = 100;
const TOTAL_MAX = MAX_LEVEL * 6;
const PROXY_NOT_READY_MESSAGE = '性向代理路徑尚未部署或暫時無法取得';
const ERROR_MESSAGE = '性向資料暫時無法取得，請稍後再試';

const PROPENSITY_FIELDS: ReadonlyArray<{ key: PropensityFieldKey; label: string }> = [
  { key: 'charisma_level', label: '領導力' },
  { key: 'sensibility_level', label: '感性' },
  { key: 'insight_level', label: '洞察力' },
  { key: 'willingness_level', label: '意志' },
  { key: 'handicraft_level', label: '手藝' },
  { key: 'charm_level', label: '魅力' },
];

// 以 ocid|date 為鍵進行模組級快取，避免來回切換工具分頁時重複呼叫官方 API。
const propensityCache = new Map<string, PropensityResponse>();

const getCacheKey = (ocid: string, date: string) => `${ocid}|${date}`;

const readLevel = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

const clampLevel = (level: number) => Math.max(0, Math.min(MAX_LEVEL, level));

const formatLevelText = (level: number | null) => (level === null ? '—' : `Lv.${level}`);

const buildRadarPoints = (
  items: PropensityItem[],
  centerX: number,
  centerY: number,
  radius: number,
) =>
  items.map((item, index) => {
    const angle = (Math.PI * 2 * index) / items.length - Math.PI / 2;
    const ratio = item.level === null ? 0 : clampLevel(item.level) / MAX_LEVEL;
    return {
      x: centerX + radius * ratio * Math.cos(angle),
      y: centerY + radius * ratio * Math.sin(angle),
    };
  });

const polygonPoints = (points: Array<{ x: number; y: number }>) =>
  points.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ');

function PropensityRadar({ items }: { items: PropensityItem[] }) {
  const size = 260;
  const center = size / 2;
  const radius = 78;
  const labelRadius = radius + 31;
  const sides = items.length;

  const ringPoints = (levelRatio: number) =>
    polygonPoints(
      Array.from({ length: sides }, (_, index) => {
        const angle = (Math.PI * 2 * index) / sides - Math.PI / 2;
        return {
          x: center + radius * levelRatio * Math.cos(angle),
          y: center + radius * levelRatio * Math.sin(angle),
        };
      }),
    );

  const dataPoints = buildRadarPoints(items, center, center, radius);

  return (
    <div className="mp-radar-wrap">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="mp-radar-svg"
        role="img"
        aria-label="六項性向等級雷達圖"
      >
        <title>六項性向等級雷達圖</title>

        {[0.2, 0.4, 0.6, 0.8, 1].map((ratio) => (
          <polygon
            key={ratio}
            points={ringPoints(ratio)}
            fill="none"
            stroke="var(--dash-line)"
            strokeWidth={ratio === 1 ? 1.2 : 1}
            strokeDasharray={ratio === 1 ? undefined : '2 2'}
          />
        ))}

        {items.map((item, index) => {
          const angle = (Math.PI * 2 * index) / sides - Math.PI / 2;
          const endX = center + radius * Math.cos(angle);
          const endY = center + radius * Math.sin(angle);
          return (
            <line
              key={item.key}
              x1={center}
              y1={center}
              x2={endX}
              y2={endY}
              stroke="var(--dash-line)"
              strokeWidth={1}
            />
          );
        })}

        <polygon
          points={polygonPoints(dataPoints)}
          fill="var(--dash-bar-soft, var(--dash-cyan))"
          stroke="var(--dash-bar-solid, var(--dash-cyan))"
          strokeWidth={2}
          strokeLinejoin="round"
        />

        {dataPoints.map((point, index) => {
          const item = items[index];
          if (item.level === null) return null;
          return (
            <circle
              key={item.key}
              cx={point.x}
              cy={point.y}
              r={3.5}
              fill="var(--dash-bar-solid, var(--dash-cyan))"
            >
              <title>{`${item.label}：Lv.${item.level} / ${MAX_LEVEL}`}</title>
            </circle>
          );
        })}

        {items.map((item, index) => {
          const angle = (Math.PI * 2 * index) / sides - Math.PI / 2;
          const x = center + labelRadius * Math.cos(angle);
          const y = center + labelRadius * Math.sin(angle);
          return (
            <text
              key={item.key}
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="middle"
            >
              <tspan x={x} dy="-0.35em" className="mp-radar-label">
                {item.label}
              </tspan>
              <tspan x={x} dy="1.25em" className="mp-radar-value">
                {formatLevelText(item.level)}
              </tspan>
            </text>
          );
        })}
      </svg>
    </div>
  );
}

export default function MaplePropensity({ data }: { data: DashboardData }) {
  const cacheKey = getCacheKey(data.ocid, data.lastUpdated);
  const [result, setResult] = useState<PropensityResponse | null>(() =>
    propensityCache.get(cacheKey) ?? null,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const loadPropensity = useCallback(async (forceRefresh = false) => {
    if (!data.ocid) {
      setError(ERROR_MESSAGE);
      setLoading(false);
      return;
    }

    if (!forceRefresh) {
      const cached = propensityCache.get(cacheKey);
      if (cached) {
        setResult(cached);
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
        data.lastUpdated && data.lastUpdated !== getTaiwanDate()
          ? `&date=${encodeURIComponent(data.lastUpdated)}`
          : '';
      const url = `/api/nexon/character/propensity?ocid=${encodeURIComponent(data.ocid)}${dateParam}`;
      const response = await maintenanceFetch(url, {
        headers: { accept: 'application/json' },
        signal: controller.signal,
      });

      if (response.status === 404) {
        let isUnknownRoute = false;
        try {
          const payload = await response.clone().json() as { error?: { code?: string }; code?: string };
          const code = payload?.error?.code ?? payload?.code;
          isUnknownRoute = code === 'unknown_nexon_route';
        } catch {
          isUnknownRoute = false;
        }
        if (!controller.signal.aborted) setError(isUnknownRoute ? PROXY_NOT_READY_MESSAGE : ERROR_MESSAGE);
        return;
      }

      if (!response.ok) {
        if (!controller.signal.aborted) setError(ERROR_MESSAGE);
        return;
      }

      const payload = (await response.json()) as unknown;
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        if (!controller.signal.aborted) setError(ERROR_MESSAGE);
        return;
      }

      const raw = payload as Record<string, unknown>;
      const normalized: PropensityResponse = {
        date: typeof raw.date === 'string' ? raw.date : null,
        charisma_level: readLevel(raw.charisma_level),
        sensibility_level: readLevel(raw.sensibility_level),
        insight_level: readLevel(raw.insight_level),
        willingness_level: readLevel(raw.willingness_level),
        handicraft_level: readLevel(raw.handicraft_level),
        charm_level: readLevel(raw.charm_level),
      };

      propensityCache.set(cacheKey, normalized);
      if (!controller.signal.aborted) {
        setResult(normalized);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (!controller.signal.aborted) setError(ERROR_MESSAGE);
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setLoading(false);
      }
    }
  }, [cacheKey, data.lastUpdated, data.ocid]);

  useEffect(() => {
    const cached = propensityCache.get(cacheKey);
    if (cached) {
      setResult(cached);
      setError(null);
      setLoading(false);
      return;
    }

    setResult(null);
    void loadPropensity(false);
    return () => {
      abortRef.current?.abort();
    };
  }, [cacheKey, loadPropensity]);

  const items: PropensityItem[] = PROPENSITY_FIELDS.map(({ key, label }) => ({
    key,
    label,
    level: result ? readLevel(result[key]) : null,
  }));

  const validLevels = items
    .map((item) => item.level)
    .filter((level): level is number => level !== null);
  const hasAnyValue = validLevels.length > 0;
  const hasMissing = validLevels.length < items.length;
  const totalLevel = validLevels.reduce((sum, level) => sum + level, 0);
  const charmLevel = result ? readLevel(result.charm_level) : null;

  return (
    <section className="mp-panel" aria-label="性向系統">
      <div className="mp-header">
        <h3>
          <Sparkles size={18} aria-hidden="true" />
          性向系統
        </h3>
        {result && (
          <div className="mp-meta">
            <span className="mp-total">
              合計等級{' '}
              <strong>{hasAnyValue ? totalLevel.toLocaleString('zh-TW') : '—'}</strong> / {TOTAL_MAX}
            </span>
            <button
              type="button"
              className="mp-btn"
              onClick={() => loadPropensity(true)}
              disabled={loading}
            >
              {loading ? (
                <LoaderCircle size={15} className="mp-spin" aria-hidden="true" />
              ) : (
                <RefreshCw size={15} aria-hidden="true" />
              )}
              {loading ? '讀取中…' : '重新讀取'}
            </button>
          </div>
        )}
      </div>

      {!result && !error && (
        <div className="mp-loading" role="status" aria-live="polite">
          <LoaderCircle size={16} className="mp-spin" aria-hidden="true" />
          <span>性向資料讀取中…</span>
        </div>
      )}

      {!result && error && (
        <div className="mp-error" role="alert">
          <span className="mp-error-text">
            <AlertCircle size={16} aria-hidden="true" />
            {error}
          </span>
          <button
            type="button"
            className="mp-btn"
            onClick={() => loadPropensity(true)}
            disabled={loading}
          >
            {loading ? (
              <LoaderCircle size={15} className="mp-spin" aria-hidden="true" />
            ) : (
              <RefreshCw size={15} aria-hidden="true" />
            )}
            重試
          </button>
        </div>
      )}

      {result && (
        <>
          {error && (
            <div className="mp-error" role="alert">
              <span className="mp-error-text">
                <AlertCircle size={16} aria-hidden="true" />
                {error}
              </span>
              <button
                type="button"
                className="mp-btn"
                onClick={() => loadPropensity(true)}
                disabled={loading}
              >
                <RefreshCw size={15} aria-hidden="true" />
                重試
              </button>
            </div>
          )}

          <div className="mp-body">
            <PropensityRadar items={items} />

            <ul className="mp-list">
              {items.map((item) => {
                const percent = item.level === null ? 0 : (clampLevel(item.level) / MAX_LEVEL) * 100;
                return (
                  <li key={item.key} className="mp-row">
                    <div className="mp-row-head">
                      <span className="mp-row-name">{item.label}</span>
                      <span className={`mp-row-level${item.level === null ? ' is-missing' : ''}`}>
                        {item.level === null ? (
                          '—'
                        ) : (
                          <>
                            Lv.{item.level} <small>/ {MAX_LEVEL}</small>
                          </>
                        )}
                      </span>
                    </div>
                    <div
                      className="mp-progress"
                      role="progressbar"
                      aria-label={`${item.label}等級`}
                      aria-valuemin={0}
                      aria-valuemax={MAX_LEVEL}
                      aria-valuenow={item.level === null ? undefined : clampLevel(item.level)}
                    >
                      <div className="mp-progress-fill" style={{ width: `${percent}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          {charmLevel !== null && charmLevel < 30 && (
            <p className="mp-notice">
              <Info size={16} aria-hidden="true" />
              魅力達 Lv.30 可解鎖口袋道具欄位
            </p>
          )}

          <p className="mp-caption">
            資料基準：{data.lastUpdated}
            {hasMissing ? '（部分欄位未提供，缺值顯示「—」）' : ''}
          </p>
        </>
      )}
    </section>
  );
}
