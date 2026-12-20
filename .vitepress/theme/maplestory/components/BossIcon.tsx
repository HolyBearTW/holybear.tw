import React from 'react';

const BOSS_ICON_FILES: Record<string, string> = {
  巴德利斯: 'Baldrix_icon.png',
  林波: 'Limbo_icon.png',
  燦爛的凶星: 'RadiantMaleficStar_icon.png',
  咖凌: 'Kaling_icon.png',
  尤比太: 'Jupiter_icon.png',
  貝蘿娜: 'Bellona_icon.png',
  梅琳: 'Maerin_icon.png',
  凱伊: 'Kai_S4_icon.png',
  最初的敵對者: 'FirstAdversary_icon.png',
  監視者卡洛斯: 'Kalos_icon.png',
  受選的賽蓮: 'Seren_icon.png',
  黑魔法師: 'BlackMage_icon.png',
  頓凱爾: 'Darknell_icon.png',
  瑪麗西亞: 'Malitia_icon.png',
  真希拉: 'VerusHilla_icon.png',
  戴斯克: 'Gloom_icon.png',
  威爾: 'Will_icon.png',
  露希妲: 'Lucid_icon.png',
  守護天使綠水靈: 'GuardianAngelSlime_icon.png',
  戴米安: 'Damien_icon.png',
  史烏: 'Lotus_icon.png',
  西格諾斯: 'Cygnus_icon.png',
  粉豆: 'PinkBean_icon.png',
  濃姬: 'PrincessNo_icon.png',
  阿卡伊農: 'Arkarium_icon.png',
  暗黑龍王: 'Horntail_icon.png',
  凡雷恩: 'VonLeon_icon.png',
  貝倫: 'Vellum_icon.png',
  血腥皇后: 'CrimsonQueen_icon.png',
  斑斑: 'VonBon_icon.png',
  比艾樂: 'Pierre_icon.png',
  拉圖斯: 'Papulatus_icon.png',
  卡翁: 'OMNICLN_icon.png',
  森蘭丸: 'MoriRanmaru_icon.png',
  希拉: 'Hilla_icon.png',
  梅格耐斯: 'Magnus_icon.png',
  殘暴炎魔: 'Zakum_icon.png',
};

export default function BossIcon({ name, compact = false }: { name: string; compact?: boolean }) {
  const file = BOSS_ICON_FILES[name];
  if (!file) return null;
  return (
    <img
      src={'/maplestory/boss-icons/' + file}
      alt=""
      width={compact ? 24 : 66}
      height={compact ? 24 : 67}
      loading="lazy"
      decoding="async"
      className={'shrink-0 rounded-md object-contain ' + (compact ? 'h-6 w-6' : 'h-[67px] w-[66px]')}
    />
  );
}
