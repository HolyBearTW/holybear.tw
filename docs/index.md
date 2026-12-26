---
layout: home
title: 文件列表
description: 聖小熊的技術文件與教學

hero:
  name: "聖小熊的技術文件"
  text: "各類教學與專案紀錄"
  tagline: "整理、分享、協作，讓知識更有價值"
  image:
    src: /logo.png
    alt: HolyBearTW Docs
  actions:
    - theme: alt
      text: 跳到底部
      link: "#bottom"
    - theme: alt
      text: 回到主站
      link: "/"
---

<script setup lang="ts">
import ReadingReturn from '../.vitepress/components/ReadingReturn.vue'
import PostMeta from '../.vitepress/theme/PostMeta.vue'
import DocsIndexShowcase from '../.vitepress/components/DocsIndexShowcase.vue'
// hash 切換新舊版文章列表
import { onMounted, onUnmounted, ref, computed, watch } from 'vue'

const STORAGE_KEY = 'blogVersion';
const isOldVersion = ref(false);
const toggleVersion = () => {
  isOldVersion.value = !isOldVersion.value;
  // 寫入 localStorage
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, isOldVersion.value ? 'old' : 'new');
  }
  window.scrollTo({ top: 0, behavior: 'auto' });

}

import { useAuthors } from '../.vitepress/components/useAuthors.js'
import { data as allPosts } from '../.vitepress/theme/posts.data.ts'
import { useRoute } from 'vitepress'

const route = useRoute()
watch(() => route.path, () => {
  if (window.location.hash) window.location.hash = ''
})

// 呼叫 Composable，取得需要的共用資料和狀態
const { authorsData, isEnglish } = useAuthors()

// 產生顯示用作者陣列
const displayAuthors = computed(() => {
  return Object.keys(authorsData).map(login => {
    const author = authorsData[login];
    return {
      login: login,
      url: author.url,
      name: isEnglish.value && author.name_en ? author.name_en : author.name
    }
  })
})

const fallbackImg = '/blog_no_image.svg'

// 只顯示 /docs/ 開頭的文章
const posts = allPosts.filter(
  post => Boolean(post) && post.url.startsWith('/docs/')
).map(post => ({
  ...post,
  image: post.image || fallbackImg,
  tags: Array.isArray(post.tags) ? post.tags : (Array.isArray(post.tag) ? post.tag : (post.tag ? [post.tag] : [])),
  category: Array.isArray(post.category) ? post.category : (post.category ? [post.category] : [] )
})).sort((a, b) => {
  // 依日期新到舊排序，無日期的排最後
  if (!a.date && !b.date) return 0;
  if (!a.date) return 1;
  if (!b.date) return -1;
  return b.date.localeCompare(a.date);
});

// 分頁邏輯
const postsPerPage = 10
const currentPage = ref(1)
const totalPages = computed(() => Math.ceil(posts.length / postsPerPage))
const paginatedPosts = computed(() => {
  const start = (currentPage.value - 1) * postsPerPage
  const end = start + postsPerPage
  return posts.slice(start, end)
})

const goToPage = (page: number) => {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }
}

const pageNumbers = computed(() => {
  const pages = []
  for (let i = 1; i <= totalPages.value; i++) {
    pages.push(i)
  }
  return pages
})

// 初始設置
onMounted(() => {
  // 讀取 localStorage 狀態
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'old') isOldVersion.value = true;
    if (saved === 'new') isOldVersion.value = false;
  }
  document.body.classList.add('blog-index-page');
})

onUnmounted(() => {
  document.body.classList.remove('blog-index-page')
})

</script>


<!-- 新增 blog-header-row header 區塊 -->
<ReadingReturn listing />
<div class="blog-header-row" :class="{ 'with-divider': isOldVersion }">
  <h2 class="blog-title">
    <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="feather feather-book-open"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path></svg>
    <span>{{ isEnglish ? 'Docs' : '文件' }}</span>
  </h2>
  <div class="blog-authors">
    <strong>{{ isEnglish ? 'Authors:' : '作者群：' }}</strong>
    <span
      v-for="author in displayAuthors"
      :key="author.login"
      class="author-link"
    >
      <a :href="author.url" target="_blank" rel="noopener">
        <img
          :src="`https://github.com/${author.login}.png`"
          :alt="author.name"
          class="author-avatar"
        />
        {{ author.name }}
      </a>
    </span>
  </div>
  <div class="blog-header-actions">
    <a
      @click.prevent="toggleVersion"
      href="#"
      class="new-post-btn switch-version-btn"
      style="margin-right: 0.5em;"
    >
      {{ isOldVersion ? '體驗新版列表' : '切回舊版列表' }}
    </a>
    <a
      class="new-post-btn"
      href="https://github.com/HolyBearTW/holybear.tw/new/main/docs"
      target="_blank"
      rel="noopener"
    >➕ {{ isEnglish ? 'New Post' : '新增文件' }}</a>
  </div>
</div>

<DocsIndexShowcase
  v-if="!isOldVersion"
  :posts="paginatedPosts"
  :is-first-page="currentPage === 1"
/>
<!-- 舊版文章列表區塊 -->
<div v-else class="blog-articles-grid old-version">
  <div v-for="post in paginatedPosts" :key="post.url" class="post-item">
    <a :href="post.url" class="post-item-link">
      <div class="post-thumbnail-wrapper">
        <img :src="post.image" :alt="post.title" class="post-thumbnail" />
      </div>
      <div class="post-info">
        <div class="post-title-row">
          <span
            v-if="post.category && post.category.length"
            class="category"
            v-for="c in post.category"
            :key="'cat-' + c"
          >{{ c }}</span>
          <h2 class="post-title">{{ post.title }}</h2>
        </div>
        <ClientOnly>
          <PostMeta :post="post" />
        </ClientOnly>
        <div v-if="post.excerpt" class="post-excerpt" v-html="post.excerpt"></div>
        <span class="read-more">{{ isEnglish ? 'Read More' : '繼續閱讀' }} &gt;</span>
      </div>
    </a>
  </div>
</div>


<div class="pagination" v-if="totalPages > 1">
  <button class="pagination-button" :disabled="currentPage === 1" @click="goToPage(currentPage - 1)">上一頁</button>
  <button
    v-for="page in pageNumbers"
    :key="page"
    class="pagination-button"
    :class="{ active: page === currentPage }"
    @click="goToPage(page)">
    {{ page }}
  </button>
  <button class="pagination-button" :disabled="currentPage === totalPages" @click="goToPage(currentPage + 1)">下一頁</button>
</div>

<!-- 底部錨點 -->
<div id="bottom"></div>

<style scoped>
/* 橫向排列，標題、作者群、按鈕同層 */
/* 橫向排列，標題、作者群、按鈕同層，底部齊平 */
/* blog-header-row 樣式調整，讓作者群不會被擠到左側 */
/* blog-header-row 樣式調整，讓作者群靠左、按鈕靠右，不受按鈕字數影響 */
.blog-header-row {
  display: flex;
  align-items: flex-end;
  justify-content: flex-start;
  gap: 2.2rem;
  margin-bottom: 0.5rem;
  flex-wrap: nowrap;
  flex-direction: row;
  position: unset;
}
.blog-header-actions {
  display: flex;
  align-items: flex-end;
  gap: 0.5em;
  margin-bottom: 0;
  margin-left: auto;
}
/* 切換按鈕沿用 new-post-btn 樣式，僅調整 margin-right */
.switch-version-btn {
  margin-right: 0.5em;
}
/* TAG 標籤顏色統一區塊（含主色、淺色、深色） */
/* 統一卡片下方 tag 標籤樣式（深灰底、淺灰字、深灰邊框） */
/* 只覆蓋顏色，形狀完全繼承 .badge，確保 tag 與 category 標籤一致 */
/* 只保留一組，與內頁同步，確保 specificity 正確 */
.badge.tag {
  background: #eaf4fb !important;
  color: #2077c7 !important;
  border: 1px solid #b5d0ea !important;
}
.dark .badge.tag {
  background: #23263a !important;
  color: #b5c6e0 !important;
  border: 1px solid #3b3b3b !important;
}
.dark .card {
  background: #1c1c1c !important;
  border-color: #2a2a2a !important;
}
/* 強制所有 badge 形狀完全一致 */
.badge,
.badge.category,
.badge.tag {
  font-size: 13px !important;
  line-height: 1 !important;
  padding: 8px 12px !important;
  border-radius: 999px !important;
}
.badge {
  background: #2a2a2a;
  color: #cce;
  border: 1px solid #3b3b3b;
}

/* 強制新版 category 標籤顏色與舊版一致，且不會被覆蓋 */
.cards .badges .badge.category {
  background: #e0f7fa !important;
  color: #00796b !important;
  border: 1.5px solid #00b8b8 !important;
  z-index: 1;
}
.dark .cards .badges .badge.category {
  background: #00363a !important;
  color: #4dd0e1 !important;
  border: 1.5px solid #00b8b8 !important;
  z-index: 1;
}
.badge.category {
  /* 只保留 shape，顏色與邊框交給下方高 specificity 控制 */
}
/* 分頁樣式 */
.pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
  margin-top: 2rem;
  padding: 1rem 0;
  flex-wrap: wrap;
}

.pagination-button {
  padding: 8px 12px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
  transition: all 0.2s ease;
  min-width: 40px;
}

/* 手機版分頁樣式調整 */
@media (max-width: 719px) {
  .pagination {
    gap: 6px;
    padding: 0.8rem 0;
  }
  
  .pagination-button {
    padding: 10px 14px;
    font-size: 16px;
    min-width: 44px;
    min-height: 44px;
  }
}

.pagination-button:hover:not(:disabled),
.pagination-button.active {
  background: var(--vp-c-brand);
  color: var(--vp-c-white);
  border-color: var(--vp-c-brand);
}

.pagination-button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.pagination-button:disabled:hover {
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  border-color: var(--vp-c-divider);
}

/* --- blog-header-row 樣式 --- */
.blog-header-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 4rem;
  /* border-bottom: 1px dashed var(--vp-c-divider, #e5e5e5); */
  margin-bottom: 0.5rem;
  flex-wrap: nowrap;
  flex-direction: row;
  position: unset;
}
.blog-title {
  font-size: 2.5rem;
  font-weight: 900;
  letter-spacing: 0.03em;
  margin: 0 1.2rem 0 0;
  line-height: 0.7;
  color: var(--vp-c-text-1);
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
}
.blog-title svg {
  margin-bottom: 2px;
}
.blog-authors {
  color: var(--vp-c-text-2, #444);
  font-size: 1.12rem;
  display: flex;
  align-items: baseline;
  gap: 0.3em;
  flex-wrap: wrap;
  min-width: 0;
  margin-bottom: 0;
  position: relative;
  align-items: center;
  margin-left: auto;
  transform: translateX(-0.5rem);
}
.blog-authors strong {
  margin-right: 0.5em;
}
.author-link {
  position: relative;
  display: inline-block;
}
.author-avatar {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  margin-right: 0.22em;
  vertical-align: middle;
  box-shadow: 0 2px 8px #0001;
  border: 1px solid #ddd;
  background: #fff;
  object-fit: cover;
}
.blog-authors a {
  color: var(--vp-c-brand-1, #00b8b8);
  text-decoration: none;
  font-weight: 600;
  font-size: 1.07em;
  margin-left: 0.18em;
  margin-right: 0.18em;
  line-height: 1.6;
  display: inline-flex;
  align-items: center;
}
.blog-authors a:hover {
  text-decoration: underline;
}
.new-post-btn {
  background: var(--vp-c-brand);
  color: #000;
  font-weight: 600;
  padding: 0.32em 0.8em;
  border-radius: 10px;
  text-decoration: none;
  font-size: 0.95rem;
  transition: background 0.15s, color 0.15s;
  box-shadow: 0 2px 8px 0 #0001;
  white-space: nowrap;
  margin-bottom: 0.5rem;
  flex-shrink: 0;
}
.new-post-btn:hover {
  background: var(--vp-c-brand-dark);
  color: #000;
}
@media (max-width: 1029px) {
  .blog-header-row {
    display: flex;
    flex-direction: row;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    /* border-bottom: 1px dashed var(--vp-c-divider, #e5e5e5); */
    margin-bottom: 0 !important;
    padding-top: 0.5rem !important;
    padding-bottom: 0.2rem !important;
    gap: 0 !important;
  }
  .blog-title {
    margin: 0 !important;
    flex-shrink: 0;
    order: 0;
  }
  .new-post-btn {
    background: var(--vp-c-brand);
    color: #000;
    font-weight: 600;
    padding: 0.32em 0.8em;
    border-radius: 10px;
    text-decoration: none;
    font-size: 0.95rem;
    transition: background 0.15s, color 0.15s;
    box-shadow: 0 2px 8px 0 #0001;
    white-space: nowrap;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    margin: 0 !important;
    position: relative;
    top: -6px;
    order: 1;
  }
  .blog-authors {
    width: 100%;
    margin-top: 0 !important;
    margin-bottom: 0 !important;
    justify-content: center;
    display: flex;
    flex-direction: row;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.25em 0.25em;
    text-align: center;
    order: 2;
  }
  .blog-authors strong {
    white-space: nowrap;
    margin-right: 0 !important;
  }
  .author-link {
    display: flex;
    flex-direction: column;
    align-items: center;
    margin: 0.05em 0.25em !important;
  }
  .author-avatar {
    width: 32px;
    height: 32px;
    margin-right: 0 !important;
    margin-bottom: 3px !important;
  }
  .blog-authors a {
    font-size: 16px;
    margin: 0 !important;
    padding: 0 !important;
    display: flex;
    flex-direction: column;
    align-items: center;
  }
}

/* 響應式：手機和平板下 tag/category 標籤變小（scoped 內） */
@media (max-width: 900px) {
  .badge.tag,
  .badge.category {
    font-size: 12px !important;
    padding: 5px 9px !important;
  }
  .badges {
    margin-bottom: 4px !important;
    gap: 4px !important;
  }
  .title {
    margin-bottom: 0.3em !important;
  }
}

/* 舊版列表 blog-header-row 下方虛線分隔線 */
.blog-header-row.with-divider {
  border-bottom: 1.5px dashed var(--vp-c-divider, #e5e5e5);
  padding-bottom: 0.3em;
  margin-bottom: 0.7em;
}
</style>
<!-- 舊版文章列表專用樣式 -->
<style scoped>
.blog-articles-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.5rem;
}
.post-item {
  border-bottom: 1px dashed var(--vp-c-divider);
  padding: 0.7rem 0;
  margin: 0;
}
.blog-articles-grid > .post-item:last-child {
  border-bottom: none;
}
.post-item-link {
  display: flex;
  align-items: center;
  min-height: 122px;
  height: auto;
  padding: 0 1rem;
  border-radius: 8px;
  text-decoration: none;
  color: inherit;
  transition: background 0.2s, box-shadow 0.2s, transform 0.2s;
}
.post-item-link:hover {
  background-color: var(--vp-c-bg-soft);
  box-shadow: 0 2px 8px 0 #0001;
  transform: translateY(-3px);
}
.post-thumbnail-wrapper {
  flex-shrink: 0;
  width: 216px;
  height: 122px;
  margin-right: 1rem;
  border-radius: 4px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}
.post-thumbnail {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}
.post-info {
  flex: 1 1 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.post-title-row {
  display: flex;
  align-items: center;
  gap: 0.4em;
  margin-bottom: 0.2rem !important;
  margin-top: 0 !important;
}
.post-title, .post-info .post-title {
  border-top: none !important;
  padding-top: 0;
  margin-top: 0 !important;
  margin-bottom: 0.2rem !important;
  font-size: 1.3rem;
  line-height: 1.3;
  color: var(--vp-c-text-1);
  font-weight: 700;
  display: inline;
  vertical-align: middle;
}
.post-excerpt {
  color: var(--vp-c-text-2);
  line-height: 1.5;
  font-size: 0.95rem;
  margin-top: 0 !important;
  margin-bottom: 0 !important;
  padding: 0 !important;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-overflow: ellipsis;
}
.read-more {
  display: inline-block;
  color: var(--vp-c-brand-1);
  font-weight: 500;
  font-size: 0.9rem;
  margin-top: 0 !important;
  margin-bottom: 0;
}
.read-more:hover {
  text-decoration: underline;
}
@media (max-width: 767px) {
  .post-item {
    padding: 0.2rem 0;
  }
  .post-item-link {
    min-height: unset;
    padding: 0.2rem 0.5rem;
  }
  .post-thumbnail-wrapper {
    width: 110px;
    height: 90px;
    margin-right: 0.7rem;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .post-thumbnail {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
  }
  .post-info {
    flex: 1 1 0;
    min-width: 0;
  }
  .post-title, .post-info .post-title {
    font-size: 1.05rem;
  }
  .post-excerpt {
    font-size: 0.92rem;
    -webkit-line-clamp: 2;
  }
}
</style>

<style>

</style>

<style>
body.blog-index-page .vp-doc h2 {
  border-top: none !important;
  padding-top: 0 !important;
  margin-top: 0 !important;
}
body.blog-index-page main,
body.blog-index-page .VPContent,
body.blog-index-page .VPContent .content-container,
body.blog-index-page .VPDoc .content-container,
body.blog-index-page [class*="VPContent"],
body.blog-index-page [class*="content-container"] {
  border-top: none !important;
  box-shadow: none !important;
  outline: none !important;
}
</style>

<style>
  /* 舊版列表 category 標籤 shape 與新版一致，並有淺色/深色差異 */
body.blog-index-page .blog-articles-grid .badge.category,
body.blog-index-page .blog-articles-grid .category {
  display: inline-block;
  border-radius: 8px;
  border: 1.5px solid #00b8b8 !important;
  padding: 4px 12px;
  font-size: 0.95em;
  margin-right: 0.18em;
  margin-top: 0;
  margin-bottom: 0.2rem !important;
  line-height: 1.4;
  font-weight: 700;
  white-space: nowrap;
  overflow: visible;
  text-overflow: unset;
  height: auto;
  max-width: none;
  box-shadow: 0 1px 2px #0001;
  letter-spacing: 0.01em;
  transition: background 0.15s, color 0.15s, border 0.15s;
}
.blog-articles-grid .category {
  background: #e0f7fa !important;
  color: #00796b !important;
  border-radius: 8px;
  border: 1.5px solid #00b8b8 !important;
}
.dark .blog-articles-grid .category {
  background: #00363a !important;
  color: #4dd0e1 !important;
  border-radius: 8px;
  border: 1.5px solid #00b8b8 !important;
}
.blog-articles-grid .badge.category {
  background: #e0f7fa !important;
  color: #00796b !important;
  border: 1.5px solid #00b8b8 !important;
}
.dark .blog-articles-grid .badge.category {
  background: #00363a !important;
  color: #4dd0e1 !important;
  border: 1.5px solid #00b8b8 !important;
}
/* 響應式：手機和平板下 tag/category 標籤變小 */
@media (max-width: 900px) {
  .badge.tag,
  .badge.category {
    font-size: 11px !important;
    padding: 4px 8px !important;
  }
}
  </style>