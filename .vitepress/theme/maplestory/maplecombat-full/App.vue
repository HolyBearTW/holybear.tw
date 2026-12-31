<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { useUiStore } from '@maplecombat/stores/ui'
import { useCharacterStore } from '@maplecombat/stores/character'
import { useBuffsStore } from '@maplecombat/stores/buffs'
import { LEGACY_SOUL_SKILL_IDS } from '@maplecombat/core/buffs/delta'
import { applySelectedEquipment, selectedEquipmentKey } from '@maplecombat/services/equipmentCatalog'
import CompactToolbar from '@maplecombat/components/layout/CompactToolbar.vue'
import CharacterInputView from '@maplecombat/components/character/CharacterInputView.vue'
import EquipmentChangeView from '@maplecombat/components/equipment/EquipmentChangeView.vue'
import ValueConversionView from '@maplecombat/components/conversion/ValueConversionView.vue'
import WeightedAnalysisView from '@maplecombat/components/weighted/WeightedAnalysisView.vue'
import { useStateSlotsStore } from '@maplecombat/stores/stateSlots'

const ui = useUiStore()
const slots = useStateSlotsStore()
const character = useCharacterStore()
const buffs = useBuffsStore()
const activeTab = computed(() => slots.isWeightedActive ? 'weighted' : ui.activeView)
const visitedTabs = reactive(new Set([activeTab.value]))
watch(activeTab, tab => visitedTabs.add(tab))

// 分頁首次掛載後，由 EquipmentChangeView 和 BuffPanel 自己的 watcher 接手。
const stopEquipmentSync = watch(selectedEquipmentKey, () => applySelectedEquipment(character.setFieldsBatch))
const stopSoulSync = watch(
  () => LEGACY_SOUL_SKILL_IDS.some(id => buffs.state[id] > 0),
  enabled => {
    if (enabled && character.fields.soulWeaponEnabled === true) character.setField('soulWeaponEnabled', false)
  },
)

const validationWarnings = computed(() => {
  const warnings: string[] = []
  const fieldNumber = (id: string) => Number(character.fields[id]) || 0
  // Nexon API 回傳的是已結算面板，MapleCombat 原公式則要求拆分「技能・消耗」與特殊來源。
  // 公式結果必須維持獨立計算；與官方面板的差距用來找缺漏，禁止再用官方戰力比例縮放。
  if (fieldNumber('baseMain') <= 0 || fieldNumber('atk') <= 0) {
    warnings.push('主屬基本數值或攻擊力為 0，後續換算會失真。')
  }
  if (fieldNumber('percentMain') > 1500 || fieldNumber('percentAtk') > 500) {
    warnings.push('屬性％或攻擊力％高於合理檢查範圍，可能把總數值誤填到百分比欄。')
  }
  if (fieldNumber('bossDmg') > 1500 || fieldNumber('critDmg') > 500 || fieldNumber('famFinal') > 250) {
    warnings.push('B 傷、爆傷或萌獸終傷明顯偏高，請確認沒有把含 Buff 結果重複輸入。')
  }
  if (fieldNumber('effMonsterDefense') < 0 || fieldNumber('effMonsterDefense') > 500) {
    warnings.push('怪物防禦率通常應在 0～500% 間；目前輸入會使實際增幅無法正確比較。')
  }
  return warnings
})
</script>

<template>
  <div class="maplecombat-shell">
    <CompactToolbar />
    <div v-if="validationWarnings.length" class="holybear-validation-banner" role="alert">
      <strong>⚠️ 數值防呆提醒</strong>
      <ul>
        <li v-for="warning in validationWarnings" :key="warning">{{ warning }}</li>
      </ul>
    </div>
    <div class="container">
      <WeightedAnalysisView
        v-if="visitedTabs.has('weighted')"
        v-show="activeTab === 'weighted'"
        :view="activeTab === 'weighted' ? ui.activeView : 'characterInput'"
      />
      <CharacterInputView
        v-if="visitedTabs.has('characterInput')"
        v-show="activeTab === 'characterInput'"
        @vue:mounted="stopSoulSync"
      />
      <EquipmentChangeView
        v-if="visitedTabs.has('equipmentChange')"
        v-show="activeTab === 'equipmentChange'"
        @vue:mounted="stopEquipmentSync"
      />
      <ValueConversionView
        v-if="visitedTabs.has('valueConversion')"
        :active="activeTab === 'valueConversion'"
      />
    </div>
  </div>
</template>
