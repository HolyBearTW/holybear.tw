import { useVisibleMotion } from './useVisibleMotion';
import React from 'react';
import { Activity } from 'lucide-react';
import { CHARACTER_SAMPLE_NOTICE } from '../data/sampleNotice';
import { DashboardData } from '../types';
import { createRadarEquivalentProfile } from '../calculator/mapleCombatCalculator';
import './resultSections.css';

interface StatRadarChartProps {
  data: DashboardData;
}

const formatScore = (value: number) => Math.round(value).toLocaleString('zh-TW');

const StatRadarChart: React.FC<StatRadarChartProps> = ({ data }) => {
  const [hoveredIndex, setHoveredIndex] = React.useState<number | null>(null);
  const overallTooltip = React.useRef<SVGGElement>(null);
  const hoverFrame = React.useRef<number | null>(null);
  const pointer = React.useRef({ x: 0, y: 0 });
  const radar = React.useMemo(() => createRadarEquivalentProfile(data), [data]);
  const referenceDate = React.useMemo(() => new Intl.DateTimeFormat('zh-TW', {
    timeZone: 'Asia/Taipei', year: 'numeric', month: 'numeric', day: 'numeric',
  }).format(new Date(radar.referenceGeneratedAt)), [radar.referenceGeneratedAt]);
  const overallBaseline = Math.max(1, radar.overallEquivalentMain);
  const referenceMax = Math.max(1, radar.referenceMax);
  const stats = radar.axes.map((axis) => ({
    ...axis,
    normalized: Math.max(0, Math.min(1, axis.equivalentMain / referenceMax)),
    relativePercent: Math.max(0, axis.equivalentMain / overallBaseline * 100),
  }));

  const viewWidth = 280;
  const viewHeight = 256;
  const centerX = viewWidth / 2;
  const centerY = viewHeight / 2;
  const radius = 80;
  const sides = 6;
  const overallWidth = 152;
  const overallHeight = 38;
  const hideOverallTooltip = React.useCallback(() => {
    if (hoverFrame.current !== null) window.cancelAnimationFrame(hoverFrame.current);
    hoverFrame.current = null;
    overallTooltip.current?.setAttribute('visibility', 'hidden');
  }, []);
  React.useLayoutEffect(() => hideOverallTooltip, [hideOverallTooltip]);

  // Moving along the reference line changes only the tooltip position, not the chart data.
  function moveOverallTooltip(event: React.MouseEvent<SVGPolygonElement>) {
    const position = pointer.current;
    position.x = event.clientX;
    position.y = event.clientY;
    if (hoverFrame.current !== null) return;
    const svg = event.currentTarget.ownerSVGElement;
    if (!svg) return;
    hoverFrame.current = window.requestAnimationFrame(() => {
      hoverFrame.current = null;
      const tooltip = overallTooltip.current;
      if (!tooltip) return;
      const bounds = svg.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const x = (position.x - bounds.left) * viewWidth / bounds.width;
      const y = (position.y - bounds.top) * viewHeight / bounds.height;
      const tooltipX = Math.max(overallWidth / 2 + 4, Math.min(viewWidth - overallWidth / 2 - 4, x));
      const tooltipY = y < centerY
        ? Math.min(viewHeight - overallHeight - 4, y + 12)
        : Math.max(4, y - overallHeight - 12);
      const transform = `translate(${tooltipX} ${tooltipY})`;
      if (tooltip.getAttribute('transform') !== transform) tooltip.setAttribute('transform', transform);
      if (tooltip.getAttribute('visibility') !== 'visible') tooltip.setAttribute('visibility', 'visible');
    });
  }
  const getPoint = (index: number, normalized: number) => {
    const angle = (Math.PI * 2 * index) / sides - Math.PI / 2;
    const r = radius * Math.max(0, Math.min(1, normalized));
    return { x: centerX + r * Math.cos(angle), y: centerY + r * Math.sin(angle) };
  };
  const getLabelPoint = (index: number) => {
    const angle = (Math.PI * 2 * index) / sides - Math.PI / 2;
    const r = radius + 28;
    return { x: centerX + r * Math.cos(angle), y: centerY + r * Math.sin(angle) };
  };

  const series = React.useRef<SVGGElement>(null);
  const visible = useVisibleMotion(series);
  React.useLayoutEffect(() => {
    if (!visible) return;
    const animation = series.current!.animate(
      [{ transform: 'scale(.08)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }],
      { duration: 600, easing: 'cubic-bezier(.2,.8,.2,1)' }
    );
    return () => animation.cancel();
  }, [visible]);

  const dataPoints = stats.map((stat, index) => getPoint(index, stat.normalized));
  const overallNormalized = Math.max(0, Math.min(1, radar.overallEquivalentMain / referenceMax));
  const overallPoints = stats.map((_, index) => getPoint(index, overallNormalized));
  const polygon = (points: Array<{ x: number; y: number }>) => points.map((point) => `${point.x},${point.y}`).join(' ');

  return (
    <div className="w-full min-w-0">
      <div className="maple-rs-head">
        <div className="maple-rs-head-main">
          <span className="maple-rs-head-icon" aria-hidden="true"><Activity /></span>
          <h3 className="maple-rs-title">能力雷達圖</h3>
          <span className="maple-rs-head-rule" aria-hidden="true" />
        </div>
      </div>

      <div className="maple-rs-radar-hero">
        <div>
          <div className="maple-rs-radar-hero-label">戰鬥力對應整體等價主屬</div>
          <div className="maple-rs-radar-hero-value">{formatScore(radar.overallEquivalentMain)}</div>
        </div>
        <div className="maple-rs-note text-right">
          <div>同職業 {radar.referenceSampleSize.toLocaleString('zh-TW')} 名／Lv.260+ {radar.referenceTotalSize.toLocaleString('zh-TW')} 名</div>
          <div>台版樣本更新 {referenceDate}</div>
        </div>
      </div>

      <div className="maple-rs-radar-canvas">
        <svg viewBox={`0 0 ${viewWidth} ${viewHeight}`} className="maple-rs-radar-svg" aria-label="台版等價能力雷達圖">
          {[0.2, 0.4, 0.6, 0.8, 1].map((level) => (
            <polygon
              key={level}
              points={polygon(Array.from({ length: sides }, (_, index) => getPoint(index, level)))}
              fill="none"
              stroke="var(--rs-radar-grid)"
              strokeWidth="1"
              strokeDasharray={level === 1 ? '0' : '2 2'}
            />
          ))}
          {Array.from({ length: sides }, (_, index) => {
            const point = getPoint(index, 1);
            return <line key={index} x1={centerX} y1={centerY} x2={point.x} y2={point.y} stroke="var(--rs-radar-grid)" strokeWidth="1" />;
          })}

          <g ref={series} style={{ transformOrigin: "center" }}>
            <polygon className="maple-rs-radar-reference" points={polygon(overallPoints)} fill="none" stroke="var(--rs-radar-ref)" strokeWidth="1.5" strokeDasharray="5 4" />
            <polygon points={polygon(dataPoints)} fill="var(--rs-radar-fill)" stroke="var(--rs-radar-stroke)" strokeWidth="2" />
            <polygon
              points={polygon(overallPoints)}
              fill="none"
              stroke="transparent"
              strokeWidth="12"
              pointerEvents="stroke"
              onMouseEnter={() => setHoveredIndex(null)}
              onMouseMove={moveOverallTooltip}
              onMouseLeave={hideOverallTooltip}
              style={{ cursor: 'help' }}
            />

            {dataPoints.map((point, index) => (
              <g
                key={stats[index].key}
                onMouseEnter={() => {
                  hideOverallTooltip();
                  setHoveredIndex(index);
                }}
                onMouseLeave={() => setHoveredIndex(null)}
                onClick={() => setHoveredIndex((current) => current === index ? null : index)}
                style={{ cursor: 'pointer' }}
              >
                <circle cx={point.x} cy={point.y} r="11" fill="transparent" />
                <circle
                  className="maple-rs-radar-point"
                  cx={point.x}
                  cy={point.y}
                  r={hoveredIndex === index ? 4.5 : 3}
                  fill={hoveredIndex === index ? 'var(--rs-ink)' : 'var(--rs-radar-stroke)'}
                />
              </g>
            ))}
          </g>

          {stats.map((stat, index) => {
            const point = getLabelPoint(index);
            return (
              <text
                key={stat.key}
                x={point.x}
                y={point.y}
                textAnchor="middle"
                dominantBaseline="middle"
                className={`maple-rs-radar-label ${hoveredIndex === index ? 'is-active' : ''}`}
              >
                {stat.label}
              </text>
            );
          })}

          {hoveredIndex !== null && (() => {
            const point = dataPoints[hoveredIndex];
            const stat = stats[hoveredIndex];
            const showsAttackSources = stat.key === 'attackPercent';
            const attackDetails = showsAttackSources ? stat.detail.split('｜') : [];
            const tooltipWidth = showsAttackSources ? 176 : 154;
            const tooltipHeight = showsAttackSources ? 82 + attackDetails.length * 14 : 78;
            const tooltipX = Math.max(tooltipWidth / 2 + 4, Math.min(viewWidth - tooltipWidth / 2 - 4, point.x));
            const tooltipY = point.y < centerY
              ? Math.min(viewHeight - tooltipHeight - 4, point.y + 14)
              : Math.max(4, point.y - tooltipHeight - 10);
            return (
              <g pointerEvents="none">
                <rect x={tooltipX - tooltipWidth / 2} y={tooltipY} width={tooltipWidth} height={tooltipHeight} rx="8" fill="var(--rs-tooltip-bg)" stroke="var(--rs-tooltip-border)" strokeWidth="1" />
                <text x={tooltipX} y={tooltipY + 16} textAnchor="middle" fill="var(--rs-muted)" fontSize="11" fontWeight="600">
                  原始值 {stat.rawValue.toLocaleString('zh-TW')}{stat.rawUnit}
                </text>
                <text x={tooltipX} y={tooltipY + 33} textAnchor="middle" fill="var(--rs-ink)" fontSize="11.5" fontWeight="800">
                  {stat.label}換算 {formatScore(stat.equivalentMain)}
                </text>
                <text x={tooltipX} y={tooltipY + 50} textAnchor="middle" fill="var(--rs-cyan)" fontSize="11" fontWeight="800">
                  整體等價 {formatScore(radar.overallEquivalentMain)}
                </text>
                {showsAttackSources && (
                  <>
                    {attackDetails.map((detail, detailIndex) => (
                      <text key={detail} x={tooltipX} y={tooltipY + 66 + detailIndex * 14} textAnchor="middle" fill="var(--rs-muted)" fontSize="9.5" fontWeight="600">
                        {detail}
                      </text>
                    ))}
                  </>
                )}
                <text x={tooltipX} y={tooltipY + (showsAttackSources ? 69 + attackDetails.length * 14 : 67)} textAnchor="middle" fill="var(--rs-muted)" fontSize="10" fontWeight="700">
                  整體基準比 {stat.relativePercent.toFixed(1)}%
                </text>
              </g>
            );
          })()}

          <g ref={overallTooltip} pointerEvents="none" visibility="hidden">
            <rect x={-overallWidth / 2} y={0} width={overallWidth} height={overallHeight} rx="8" fill="var(--rs-tooltip-bg)" stroke="var(--rs-radar-ref)" strokeWidth="1" />
            <text x={0} y={23} textAnchor="middle" fill="var(--rs-cyan)" fontSize="11.5" fontWeight="800">
              整體等價 {formatScore(radar.overallEquivalentMain)}
            </text>
          </g>
        </svg>
      </div>

      <div className="maple-rs-radar-legend">
        <span className="maple-rs-radar-legend-item">
          <i className="inline-block h-0.5 w-3.5" style={{ background: 'var(--rs-radar-stroke)' }} />
          各項換算
        </span>
        <span className="maple-rs-radar-legend-item">
          <i className="inline-block w-3.5 border-t-2 border-dashed" style={{ borderColor: 'var(--rs-radar-ref)' }} />
          整體等價 {formatScore(radar.overallEquivalentMain)}
        </span>
      </div>
      <p className="maple-rs-note mt-1.5 text-center">
        六軸依同職業台版分位換算；虛線代表戰鬥力對應的整體等價主屬。
      </p>
      <details className="maple-rs-radar-details">
        <summary>樣本來源與限制</summary>
        <p>{CHARACTER_SAMPLE_NOTICE}</p>
      </details>
    </div>
  );
};

export default StatRadarChart;
