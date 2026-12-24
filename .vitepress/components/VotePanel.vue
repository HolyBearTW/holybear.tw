<template>
  <div class="vote-panel" v-if="hydrated">
    <button v-glass
      class="vote-button vote-button--up lg-glass"
      @click="handleVote('up')"
      :disabled="loading"
      :class="{ active: userVote === 'up' }"
      :aria-pressed="userVote === 'up'"
    >
      <ThumbsUp :size="17" :stroke-width="2" aria-hidden="true" />
      <span class="vote-button__label">{{ upLabel }}</span>
      <span class="vote-button__count">{{ up }}</span>
    </button>
    <button v-glass
      class="vote-button vote-button--down lg-glass"
      @click="handleVote('down')"
      :disabled="loading"
      :class="{ active: userVote === 'down' }"
      :aria-pressed="userVote === 'down'"
    >
      <ThumbsDown :size="17" :stroke-width="2" aria-hidden="true" />
      <span class="vote-button__label">{{ downLabel }}</span>
      <span class="vote-button__count">{{ down }}</span>
    </button>
  </div>
</template>

<script setup>
import './article-interaction.css'
import { vGlass } from '../theme/fuwari/utils/liquidGlass'
import { ref, watch, onMounted, computed } from 'vue'
import { useVote } from './useVote'
import { useData } from 'vitepress'
import { ThumbsDown, ThumbsUp } from 'lucide-vue-next'

const { page, site } = useData()
const articleId = computed(() => page.value.relativePath.replaceAll('/', '__'))

const { up, down, vote, unvote, loading, fetchVotes } = useVote(articleId)

const userVote = ref(null)
const hydrated = ref(false)

// 取得當前語系
const lang = computed(() => site.value.lang)

// 不同語言的按鈕文字
const upLabel = computed(() =>
  lang.value.startsWith('en') ? 'Like' : '推'
)
const downLabel = computed(() =>
  lang.value.startsWith('en') ? 'Dislike' : '噓'
)

function refreshUserVote() {
  userVote.value = localStorage.getItem('vote_' + articleId.value) || null
}

onMounted(async () => {
  refreshUserVote()
  hydrated.value = true
  await fetchVotes()
})

watch(articleId, async () => {
  refreshUserVote()
  await fetchVotes()
})

async function handleVote(type) {
  if (loading.value) return
  if (userVote.value === type) {
    await unvote(type)
    userVote.value = null
    localStorage.removeItem('vote_' + articleId.value)
  } else {
    if (userVote.value) {
      await unvote(userVote.value)
    }
    await vote(type)
    userVote.value = type
    localStorage.setItem('vote_' + articleId.value, type)
  }
  await fetchVotes()
}
</script>

<style scoped>
.vote-panel {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.65rem;
  width: fit-content;
  max-width: 100%;
  margin: 2rem auto 1.5rem;
}

.vote-button {
  --vote-accent: #086a7b;
  display: inline-flex;
  min-width: 7rem;
  min-height: 2.55rem;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.42rem 0.55rem 0.42rem 0.75rem;
  border: 1px solid color-mix(in srgb, var(--vote-accent) 28%, var(--vp-c-divider));
  border-radius: 999px;
  color: #365967;
  background: var(--hb-vote-fill);
  box-shadow: var(--hb-button-edge);
  -webkit-backdrop-filter: blur(var(--hb-result-blur, 3px)) saturate(var(--hb-result-saturate, 165%));
  backdrop-filter: var(--lg-filter, ) blur(1px) saturate(135%);
  font: inherit;
  font-size: 0.92rem;
  font-weight: 700;
  cursor: pointer;
  transition: transform 160ms ease, color 160ms ease, background-color 160ms ease, border-color 160ms ease, box-shadow 160ms ease;
}


.vote-button--down { --vote-accent: #aa344e; }

.vote-button > svg {
  flex: none;
  color: var(--vote-accent);
}

.vote-button__count {
  display: inline-grid;
  min-width: 1.7rem;
  min-height: 1.55rem;
  padding: 0 0.4rem;
  place-items: center;
  border-radius: 0.5rem;
  color: var(--vote-accent);
  background: color-mix(in srgb, var(--vote-accent) 12%, transparent);
  font-size: 0.78rem;
  font-variant-numeric: tabular-nums;
}

.vote-button:hover:not(:disabled, .active) {
  transform: translateY(-1px);
  color: var(--vote-accent);
  border-color: color-mix(in srgb, var(--vote-accent) 58%, var(--vp-c-divider));
  background: color-mix(in srgb, var(--vote-accent) 12%, rgba(247, 252, 255, 0.42));
  box-shadow: 0 9px 22px color-mix(in srgb, var(--vote-accent) 13%, rgba(35, 76, 94, 0.08));
}

.vote-panel .vote-button.active {
  color: #fff;
  border-color: color-mix(in srgb, var(--vote-accent) 82%, #fff);
  background: color-mix(in srgb, var(--vote-accent) 86%, #12313b);
  box-shadow: 0 9px 24px color-mix(in srgb, var(--vote-accent) 26%, transparent);
}

.vote-button.active > svg,
.vote-button.active .vote-button__count { color: #fff; }
.vote-button.active .vote-button__count { background: rgba(255, 255, 255, 0.17); }

.vote-button:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--vote-accent) 72%, #fff);
  outline-offset: 3px;
}

.vote-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

:global(html.dark .vote-panel .vote-button) {
  --vote-accent: #76e5ef;
  color: #eef7fc;
  border-color: color-mix(in srgb, var(--vote-accent) 36%, #ffffff3d);
  background: var(--hb-vote-fill);
  text-shadow: 0 1px 3px #000610cc;
}
:global(html.dark .vote-panel .vote-button--down) { --vote-accent: #ff9dae; }
:global(html.dark .vote-panel .vote-button:hover:not(:disabled, .active)) {
  color: var(--vote-accent);
  background: color-mix(in srgb, var(--vote-accent) 11%, #071321);
}

:global(html.dark .vote-panel .vote-button.active) {
  color: #fff;
  background: color-mix(in srgb, var(--vote-accent) 40%, #071321);
}

@media (max-width: 420px) {
  .vote-button { min-width: 6.5rem; }
}
</style>
