<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { Copy, Check, CircleAlert, Languages, Columns2, Rows2, Trash2 } from 'lucide-vue-next';
import * as OpenCC from 'opencc-js';

// --- 1. 在此新增「純簡轉繁」選項 ---
const conversionOptions = ref([
  { label: '簡轉繁 (台灣化)', from: 'cn', to: 'twp', group: '常用轉換' },
  { label: '簡轉繁 (香港化)', from: 'cn', to: 'hk', group: '常用轉換' },
  { label: '簡轉繁', from: 'cn', to: 't', group: '常用轉換' },
  { label: '繁轉簡', from: 'tw', to: 'cn', group: '常用轉換' },

  { label: '去除台灣化', pipeline: [{ from: 'tw', to: 'cn' }, { from: 'cn', to: 't' }], group: '進階轉換' },
  { label: '去除香港化', pipeline: [{ from: 'hk', to: 'cn' }, { from: 'cn', to: 't' }], group: '進階轉換' },
  
  { label: '台灣繁體 ↔ 香港繁體', from: 'tw', to: 'hk', group: '地區繁體互轉' },
]);

// --- 後續 script 內容完全不變 ---
const groupedOptions = computed(() => {
  return conversionOptions.value.reduce((groups, option) => {
    const groupName = option.group;
    if (!groups[groupName]) {
      groups[groupName] = [];
    }
    groups[groupName].push(option);
    return groups;
  }, {});
});

const currentMode = ref(conversionOptions.value[0]);
const inputText = ref('滑鼠和伺服器在台灣是很常見的資訊技術詞彙。');
const outputText = ref('');
const isStacked = ref(false);
const isMobile = ref(false);

// Rebuild dictionaries only when the selected conversion changes.
const converters = computed(() => {
  const { pipeline, from, to } = currentMode.value;
  return (pipeline ?? [{ from, to }]).map(step => OpenCC.Converter(step));
});

const performConversion = () => {
  let text = inputText.value;
  for (const convert of converters.value) text = convert(text);

  // 替換標點符號為台灣格式
  text = text.replace(/“/g, "「").replace(/”/g, "」");

  outputText.value = text;
};

const setModeAndConvert = (mode) => {
  if (mode.label === '台灣繁體 ↔ 香港繁體') {
    if(currentMode.value.from === 'tw') {
      mode.from = 'hk';
      mode.to = 'tw';
    } else {
      mode.from = 'tw';
      mode.to = 'hk';
    }
  }
  currentMode.value = mode;
  performConversion();
};

const copyState = ref('idle');
let copyResetTimer;

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    copyState.value = 'copied';
  } catch {
    copyState.value = 'error';
  }
  clearTimeout(copyResetTimer);
  copyResetTimer = setTimeout(() => { copyState.value = 'idle' }, copyState.value === 'error' ? 4500 : 2200);
}

const clearInput = () => {
  inputText.value = '';
  performConversion(); // 確保清空後也更新轉換結果
};

const toggleLayout = () => {
  isStacked.value = !isStacked.value;
};

function checkMobile() {
  isMobile.value = window.innerWidth <= 768;
}
onMounted(() => {
  checkMobile();
  window.addEventListener('resize', checkMobile);
});
onBeforeUnmount(() => {
  clearTimeout(copyResetTimer);
  window.removeEventListener('resize', checkMobile);
});

performConversion();
</script>

<template>
  <div class="page-container opencc-converter-page">
    <div class="converter-container">
      <div class="mode-selector">
        <header class="mode-heading">
          <h2 id="conversion-mode"><Languages :size="24" /> 選擇轉換模式</h2>
          <small>OpenCC-JS</small>
        </header>
        
        <div 
          v-for="(group, groupName) in groupedOptions" 
          :key="groupName"
          class="button-group-wrapper"
        >
          <h5 class="group-title">{{ groupName }}</h5>
          <div class="buttons-group">
            <button
              v-for="option in group"
              :key="option.label"
              :class="{ active: currentMode.label === option.label }"
              :aria-pressed="currentMode.label === option.label"
              @click="setModeAndConvert(option)"
            >
              {{ option.label }}
            </button>
          </div>
        </div>
      </div>

      <div class="io-grid" :class="{ 'stacked': isStacked }">
        <div class="textarea-wrapper">
          <h4><label for="conversion-source">原文</label><small>{{ inputText.length }} 字元</small></h4>
          <textarea id="conversion-source" v-model="inputText" placeholder="輸入或貼上想轉換的文字" @input="performConversion" rows="8"></textarea>
          <div class="button-group">
            <button @click="clearInput" class="copy-button"><Trash2 :size="15" />清空</button>
            <button @click="toggleLayout" class="copy-button" v-show="!isMobile"><component :is="isStacked ? Columns2 : Rows2" :size="15" />{{ isStacked ? '左右並排' : '上下排列' }}</button>
          </div>
        </div>
        <div class="textarea-wrapper">
          <h4>轉換結果<small :key="currentMode.label">{{ currentMode.label }} · {{ outputText.length }} 字元</small></h4>
          <div class="result-box">
            <p :key="currentMode.label">{{ outputText }}</p>
          </div>
          <div class="copy-actions" :data-copy-state="copyState" aria-live="polite">
            <button type="button" class="copy-button copy-result-button" @click="copyToClipboard(outputText)">
              <component :is="copyState === 'copied' ? Check : copyState === 'error' ? CircleAlert : Copy"
                :size="16" aria-hidden="true" />
              {{ copyState === 'copied' ? '已複製' : copyState === 'error' ? '複製失敗' : '複製' }}
            </button>
            <span v-if="copyState === 'error'">請手動選取轉換結果並複製。</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 您的 Root 和 Page Container 樣式可以保留 */
.page-container {
  max-width: 1190px;
  margin: 0 auto;
  padding: 0 24px 2rem;
}
.converter-container { 
  border: 1px solid var(--vp-c-divider); 
  padding: 1.5rem; 
  border-radius: 12px; 
  background-color: var(--panel-glass-bg, color-mix(in srgb, var(--vp-c-bg) 45%, transparent));
  color: var(--panel-text-color, var(--vp-c-text-1));
  -webkit-backdrop-filter: blur(var(--hb-result-blur, 3px)) saturate(var(--hb-result-saturate, 170%));
  backdrop-filter: var(--lg-filter, ) blur(var(--hb-result-blur, 3px)) saturate(var(--hb-result-saturate, 170%));
}
.io-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: 1rem;
}
.io-grid.stacked { grid-template-columns: minmax(0, 1fr); }
.textarea-wrapper { min-width: 0; }
.mode-heading, .textarea-wrapper h4 {
  display:flex; justify-content:space-between; align-items:center; gap:8px;
  margin:0 0 12px; color:var(--hb-glass-ink);
}
.mode-heading h2 { display:flex; align-items:center; gap:10px; margin:0; padding:0; border:0; font-size:var(--hb-type-section) }
.mode-heading small, .textarea-wrapper small { color:var(--hb-glass-sub); font:600 .8rem/1.45 system-ui; font-variant-numeric:tabular-nums }
.textarea-wrapper small, .result-box p { animation:hb-reveal var(--hb-motion-base) var(--hb-ease-out) }
.textarea-wrapper h4 { font-size:1rem; flex-wrap:wrap }
.mode-selector { padding-bottom:20px; border-bottom:1px solid var(--vp-c-divider); margin-bottom:20px }
.button-group-wrapper { display:flex; gap:16px; align-items:center; margin-top:12px }
.converter-container .mode-selector .group-title { flex:none; min-width:7em; color:var(--hb-glass-sub); font-size:.875rem; margin:0 !important }
.buttons-group { display:flex; flex-wrap:wrap; gap:8px }
.buttons-group button {
  border-radius:999px; font-size:14px; font-weight:600; padding:8px 14px; min-height:40px;
  color:var(--hb-glass-ink); border:1px solid var(--hb-control-line);
  transition:background-color var(--hb-motion-fast),color var(--hb-motion-fast);
}
.buttons-group button:hover { background-color:var(--vp-c-bg-soft) }
@layer hb-actions {
  .opencc-converter-page .buttons-group button.active {
    background:linear-gradient(140deg,#086c7e,#06465b) !important;
    color:white !important;
    text-shadow:none !important;
  }
}
.copy-button { display:inline-flex; align-items:center; gap:6px }
@media(max-width:480px) {
  .converter-container { padding:14px }
  .mode-heading small { display:none }
  .buttons-group { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); width:100% }
  .buttons-group button:only-child { grid-column:1/-1 }
  .textarea-wrapper h4 { padding-right:24px }
  .buttons-group button { flex:1 1 auto; font-size:13px; padding:8px 10px }
}
textarea {
  width: 100%;
  padding: 12px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  font-size: 1em;
  resize: vertical;
  height: 200px;
  box-sizing: border-box;
  background-color: rgba(255, 255, 255, 0.3);
  color: var(--vp-c-text-1);
  word-wrap: break-word;
  overflow-wrap: break-word;
  white-space: pre-wrap; /* 保留換行並自動換行 */
}

.dark textarea {
  background-color: rgba(0, 0, 0, 0.3) !important;
}
textarea:focus { border-color: var(--vp-c-brand); outline: none; }

.result-box {
  width: 100%;
  height: 200px;
  background-color: rgba(255, 255, 255, 0.3);
  padding: 12px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  color: var(--vp-c-text-1);
  overflow: auto;
  box-sizing: border-box;
  font-size: 1em;
  margin-bottom: 0.5rem; /* 增加框框與按鈕之間的小間距 */
  word-wrap: break-word;
  overflow-wrap: break-word;
  white-space: pre-wrap; /* 保留換行並自動換行 */
}

.dark .result-box {
  background-color: rgba(0, 0, 0, 0.3) !important;
}

.result-box p { margin: 0; white-space: pre-wrap; word-wrap: break-word; }

/* 複製按鈕樣式 */
.copy-button {
  padding: 6px 14px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
  transition: all 0.2s ease;
  color: var(--vp-c-text-1);
}
.copy-button:hover {
  background: var(--vp-c-bg-mute);
  border-color: var(--vp-c-brand-light);
}
.copy-button:active {
  background: var(--vp-c-brand);
  color: var(--vp-c-bg);
  border-color: var(--vp-c-brand);
}

.copy-actions, .copy-result-button {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--hb-space-2);
}
.copy-result-button { min-width: 7em; justify-content: center }
.copy-actions[data-copy-state="copied"] svg { color: var(--hb-success) }
.copy-actions[data-copy-state="error"] { color: var(--hb-error); font-size: var(--hb-type-caption) }
.copy-actions svg { animation: hb-reveal var(--hb-motion-fast) var(--hb-ease-out) }

/* Removed redundant dark mode overrides */

@media (max-width: 768px) {
  .io-grid { grid-template-columns: 1fr; }
  .button-group-wrapper { flex-direction: column; align-items: flex-start; gap: 8px; }
  .group-title { text-align: left; width: auto; }
}

.button-group {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-top: 0; /* 完全移除按鈕組與輸入框之間的間距 */
}

</style>
