<script setup lang="ts">
import { onUnmounted, ref } from 'vue'

const message = ref('')
let timer: ReturnType<typeof setTimeout>
function show(text: string) {
  clearTimeout(timer)
  message.value = text
  timer = setTimeout(() => { message.value = '' }, 4000)
}
defineExpose({ show })
onUnmounted(() => clearTimeout(timer))
</script>

<template>
  <ClientOnly>
    <Teleport to="body">
      <div role="status" class="hb-status">
        <Transition><span v-if="message" :key="message">{{ message }}</span></Transition>
      </div>
    </Teleport>
  </ClientOnly>
</template>

<style scoped>
.hb-status {
  position: fixed;
  inset: calc(var(--vp-nav-height, 64px) + 12px) 1rem auto;
  z-index: 10021;
  display: grid;
  justify-items: center;
  pointer-events: none;
}
.hb-status span {
  grid-area: 1 / 1;
  max-width: 32rem;
  padding: .75rem var(--hb-space-4);
  font-size: var(--hb-type-caption);
  line-height: 1.6;
  white-space: pre-line;
  border-radius: var(--hb-radius-control);
  background: #102538;
  color: #f4fbff;
  box-shadow: 0 6px 24px #07152630;
  transition: opacity var(--hb-motion-fast), translate var(--hb-motion-base) var(--hb-ease-out);
}
.v-enter-from, .v-leave-to { opacity: 0; translate: 0 -8px }
</style>
