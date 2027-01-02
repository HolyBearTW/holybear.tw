const cdn = 'https://cdn.holybear.tw/union';

// 台版 WZ unionRank 每階各有五段，實際階級以 union_grade 為準。
const tiers = ['新手戰地聯盟', '老手戰地聯盟', '大師戰地聯盟', '宗師戰地聯盟', '總司令聯盟'];

export function resolveUnionBadgeUrl(grade?: string | null) {
  const match = grade?.replace(/\s+/g, '').match(/^(.+)([1-5])(?:階段)?$/);
  if (!match) return null;
  const tier = tiers.indexOf(match[1]);
  if (tier < 0) return null;
  const id = tier * 5 + Number(match[2]);
  return `${cdn}/badges/grade-${String(id).padStart(2, '0')}.png`;
}

// Artifact.img 的欄位順序。API 可能只回傳部分水晶，圖檔依名稱查找。
export const unionArtifactCrystalNames: readonly string[] = [
  '菇菇寶貝', '綠水靈', '刺菇菇', '木妖', '石巨人', '巴洛古', '殘暴炎魔', '粉豆', '拉圖斯',
];

export function normalizeUnionCrystalName(name?: string | null) {
  return name?.trim().replace(/^水晶\s*[:：]\s*/, '') ?? '';
}

// 原圖與小圖的共用等級不同，停用圖則由同一欄位的所有等級共用。
const crystalLevels = {
  normal: [1, 2, 2, 2, 5],
  small: [1, 1, 3, 3, 5],
};

function isCrystalLevel(level?: number | null): level is number {
  return level != null && Number.isInteger(level) && level >= 1 && level <= 5;
}

export function resolveUnionArtifactCrystalUrl(
  name?: string | null,
  level?: number | null,
  isActive = true,
  size: keyof typeof crystalLevels = 'normal',
) {
  const index = unionArtifactCrystalNames.indexOf(normalizeUnionCrystalName(name));
  if (index < 0) return null;
  const base = `${cdn}/artifact/crystal-${String(index + 1).padStart(2, '0')}`;
  if (!isActive) return `${base}-disabled.png`;
  if (!isCrystalLevel(level)) return null;
  return `${base}-${size === 'small' ? 'small-' : ''}lv${crystalLevels[size][level - 1]}.png`;
}

export function resolveUnionArtifactGradeUrl(level: number, variant: 'enabled' | 'small' | 'disabled') {
  return isCrystalLevel(level) ? `${cdn}/artifact/grade-${variant}-${level}.png` : null;
}
