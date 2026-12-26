<script setup lang="ts">
import { computed } from 'vue'
import { formatDateToYYYYMMDD } from '../theme/fuwari/utils/date-utils'
const props = defineProps<{ date: Date }>()
const parts = computed(() => formatDateToYYYYMMDD(props.date).split('-'))
</script>

<template>
  <span class="date-cover" aria-hidden="true">
    <small>{{ parts[0] }} / {{ parts[1] }}</small>
    <b>{{ parts[2] }}</b>
  </span>
</template>

<style scoped>
.date-cover {
  position:absolute; inset:0; display:grid; place-content:center; justify-items:center;
  container-type:inline-size; color:#dbfffa;
  background:repeating-radial-gradient(ellipse at 110% 125%, transparent 0 14px,#a4fff421 15px 16px),
    linear-gradient(140deg,#073048,#126e79);
}
.date-cover small { font:700 clamp(11px,6cqw,17px)/1.5 monospace; letter-spacing:.13em }
.date-cover b { font-size:min(45cqw,6rem); letter-spacing:-.07em; line-height:1.1 }
</style>
