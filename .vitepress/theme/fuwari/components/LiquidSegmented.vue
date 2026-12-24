<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import type { Root } from 'react-dom/client'

export interface LiquidSegmentOption {
  label: string
}

const props = withDefaults(defineProps<{
  options: LiquidSegmentOption[]
  value: number
  ariaLabel?: string
  minSlot?: number
}>(), {
  ariaLabel: '',
})

const emit = defineEmits<{
  change: [index: number]
}>()

const host = ref<HTMLElement | null>(null)
const ready = ref(false)
let root: Root | null = null
let reactMods: {
  createElement: typeof import('react').createElement
  PureLiquidSegmented: typeof import('./PureLiquidSegmented').default
} | null = null

function renderReact() {
  if (!root || !reactMods) return
  const { createElement, PureLiquidSegmented } = reactMods
  root.render(
    createElement(PureLiquidSegmented, {
      options: props.options.map(o => o.label),
      value: props.value,
      scrollable: !!props.minSlot,
      style: props.minSlot ? { minWidth: props.minSlot * props.options.length + 8 } : undefined,
      'aria-label': props.ariaLabel || undefined,
      onChange: (index: number) => emit('change', index),
    })
  )
}

onMounted(async () => {
  if (!host.value) return
  const [{ createElement }, { createRoot }, { default: PureLiquidSegmented }] = await Promise.all([
    import('react'),
    import('react-dom/client'),
    import('./PureLiquidSegmented'),
  ])
  if (!host.value?.isConnected) return
  reactMods = { createElement, PureLiquidSegmented }
  root = createRoot(host.value)
  renderReact()
  ready.value = true
})

watch(() => [props.value, props.options, props.ariaLabel, props.minSlot], () => {
  renderReact()
}, { deep: true })

onUnmounted(() => {
  root?.unmount()
  root = null
  reactMods = null
})
</script>

<template>
  <div class="liquid-segmented-wrap" :class="{ 'is-ready': ready }">
    <div v-if="!ready" class="liquid-segmented-fallback" role="tablist" :aria-label="ariaLabel">
      <button
        v-for="(item, idx) in options"
        :key="item.label"
        type="button"
        :class="{ active: idx === value }"
        @click="emit('change', idx)"
      >
        {{ item.label }}
      </button>
    </div>
    <div ref="host" class="liquid-segmented-host" />
  </div>
</template>

<style scoped>
.liquid-segmented-wrap {
  display: inline-flex;
  align-items: center;
  flex: none;
  min-height: 38px;
}

.liquid-segmented-host {
  display: inline-flex;
  align-items: center;
}

.liquid-segmented-fallback {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.36);
}

.liquid-segmented-fallback button {
  padding: 0.32rem 0.9rem;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 0.875rem;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
}

.liquid-segmented-fallback button.active {
  background: rgba(255, 255, 255, 0.32);
}
</style>
