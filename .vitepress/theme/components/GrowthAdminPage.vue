<template>
  <AdminShell title="楓之谷成長報告管理" subtitle="查詢已建立成長追蹤的角色、報告最後更新時間與歷史資料同步進度。" section="growth">
    <template #actions>
      <template v-if="authenticated">
        <button type="button" class="hb-admin-button" @click="loadReports(dashboard?.offset || 0)" :disabled="loading">↻ {{ loading ? '讀取中…' : '重新整理' }}</button>
        <button type="button" class="hb-admin-button" @click="logout">登出</button>
      </template>
    </template>
    <p v-if="errorMessage" class="hb-admin-error" role="alert">{{ errorMessage }}</p>
    <AdminLoginForm v-if="!authenticated" />
    <template v-else>
      <div v-if="dashboard" class="hb-admin-metrics" aria-label="成長報告概況">
        <article class="hb-admin-panel hb-admin-metric"><span>已建立追蹤</span><strong>{{ dashboard.summary.totalProfiles }}</strong><small>已要求生成報告的角色</small></article>
        <article class="hb-admin-panel hb-admin-metric"><span>已有成長報告</span><strong>{{ dashboard.summary.generatedReports }}</strong><small>已儲存歷史資料</small></article>
        <article class="hb-admin-panel hb-admin-metric"><span>同步中／待同步</span><strong>{{ dashboard.summary.syncingProfiles }}</strong><small>包含成長報告、靈魂武器與阿斯特拉</small></article>
        <article class="hb-admin-panel hb-admin-metric"><span>已暫停追蹤</span><strong>{{ dashboard.summary.pausedProfiles }}</strong><small>超過一個月沒有查詢</small></article>
        <article class="hb-admin-panel hb-admin-metric"><span>已停止更新</span><strong>{{ dashboard.summary.failedProfiles }}</strong><small>角色失效，仍保留已生成的報告</small></article>
      </div>
      <form class="hb-admin-panel hb-admin-filters" @submit.prevent="applyFilters">
        <label class="hb-admin-field"><span>角色搜尋</span><input v-model="queryInput" type="search" maxlength="100" placeholder="角色名稱或 OCID" :disabled="loading" /></label>
        <label class="hb-admin-field"><span>報告生成狀態</span><select v-model="reportInput" :disabled="loading"><option value="all">全部角色</option><option value="generated">已有成長報告</option><option value="waiting">尚未生成報告</option></select></label>
        <label class="hb-admin-field"><span>同步狀態</span><select v-model="statusInput" :disabled="loading"><option value="all">全部狀態</option><option v-for="(label, value) in statusLabels" :key="value" :value="value">{{ label }}</option></select></label>
        <label class="hb-admin-field"><span>永久回補</span><select v-model="historyInput" :disabled="loading"><option value="all">全部角色</option><option value="permanent">僅永久回補</option></select></label>
        <button type="submit" class="hb-admin-button hb-admin-primary" :disabled="loading">查詢</button>
      </form>
      <form class="hb-admin-panel hb-admin-filters" @submit.prevent="grantFullHistory(grantInput)">
        <label class="hb-admin-field"><span>指定永久回補</span><input v-model="grantInput" type="text" maxlength="100" placeholder="角色名稱或 OCID" :disabled="granting" /></label>
        <button type="submit" class="hb-admin-button hb-admin-primary" :disabled="granting || !grantInput.trim()">{{ granting ? '處理中…' : '開啟永久回補' }}</button>
      </form>
      <p v-if="grantMessage" class="hb-admin-data-note" role="status">{{ grantMessage }}</p>
      <section v-if="dashboard || loading" class="hb-admin-panel" :aria-busy="loading" aria-label="角色成長報告列表">
        <div class="hb-admin-results-heading">
          <h2>角色成長報告<span v-if="dashboard"> · {{ dashboard.total }} 位</span></h2>
          <p v-if="dashboard" class="hb-admin-muted">查詢時間：{{ formatDate(dashboard.checkedAt) }}</p>
          <p v-if="loading" class="hb-admin-muted" role="status">正在讀取成長報告資料…</p>
        </div>
        <div v-if="dashboard" class="hb-admin-table-scroll">
          <table v-if="dashboard.reports.length" class="hb-admin-table">
            <thead><tr><th scope="col">角色</th><th scope="col">報告最後更新</th><th scope="col">歷史資料</th><th scope="col">同步狀態</th></tr></thead>
            <tbody>
              <tr v-for="report in dashboard.reports" :key="report.ocid">
                <td>
                  <div class="hb-admin-identity">
                    <span class="hb-admin-avatar-frame" :class="loginFrameClass(report.recentLogin)" :title="loginFrameTitle(report.recentLogin)">
                      <span class="hb-admin-avatar" aria-hidden="true">
                        <img v-if="report.characterImage" :src="report.characterImage" alt="" />
                        <span v-else>?</span>
                      </span>
                    </span>
                    <div class="hb-admin-identity-text">
                      <div class="hb-admin-name-line">
                        <a v-if="report.characterName" class="hb-admin-character-link" :href="characterPageHref(report.characterName)">{{ report.characterName }}</a>
                        <strong v-else>角色資料尚未取得</strong>
                        <button v-if="report.characterName" class="hb-admin-copy" type="button" :aria-label="`複製 ${report.characterName}`" @click="copyCharacterName(report)">{{ copiedOcid === report.ocid ? '已複製' : '複製' }}</button>
                      </div>
                      <small class="hb-admin-character-meta">
                        <span v-if="report.worldName" class="hb-admin-world"><img v-if="serverIcon(report.worldName)" :src="serverIcon(report.worldName)" alt="" width="14" height="14" />{{ report.worldName }}</span>
                        <template v-if="report.jobName"><span v-if="report.worldName"> · </span>{{ report.jobName }}</template>
                        <template v-if="report.level"><span v-if="report.worldName || report.jobName"> · </span>Lv. {{ report.level }}</template>
                        <template v-if="!report.worldName && !report.jobName && !report.level">等待首次同步</template>
                      </small>
                      <span class="hb-admin-ocid" :title="report.ocid">{{ report.ocid }}</span>
                    </div>
                  </div>
                </td>
                <td><time v-if="report.reportUpdatedAt" :datetime="report.reportUpdatedAt">{{ formatDate(report.reportUpdatedAt) }}</time><span v-else class="hb-admin-muted">尚未生成報告</span><small>建立追蹤：{{ formatDate(report.createdAt) }}</small></td>
                <td><span v-if="report.latestSnapshotDate">{{ report.historyStartDate || report.latestSnapshotDate }} ～ {{ report.latestSnapshotDate }}</span><span v-else class="hb-admin-muted">尚無歷史資料</span><small>{{ report.snapshotCount }} 天資料 · 完整同步至 {{ report.lastSyncedDate || '尚未完成' }}</small><small v-if="report.fullHistory">永久回補 · 起點 {{ report.scanStartDate }}</small></td>
                <td><span class="hb-admin-status" :class="report.status">{{ statusLabels[report.status] }}</span><small>同步目標：{{ report.syncTargetDate }}</small><small v-if="report.lastQueriedAt">上次查詢：{{ formatDate(report.lastQueriedAt) }}</small><small v-else-if="report.status === 'paused'">上次查詢：建立追蹤後尚未再查詢</small><small v-if="report.status === 'retry' && report.nextRetryAt">下次重試：{{ formatDate(report.nextRetryAt) }}</small><small v-if="report.stopReason">{{ report.stopReason }}</small></td>
              </tr>
            </tbody>
          </table>
          <p v-else class="hb-admin-empty">{{ dashboard.summary.totalProfiles ? '沒有符合搜尋與篩選條件的角色。' : '目前尚無角色建立成長報告追蹤。' }}</p>
        </div>
      </section>
      <nav v-if="dashboard && dashboard.total > dashboard.limit" class="hb-admin-pagination" aria-label="成長報告列表分頁">
        <span>共 {{ dashboard.total }} 位 · 第 {{ currentPage }} / {{ totalPages }} 頁</span>
        <form class="hb-admin-page-form" @submit.prevent="goToPage">
          <button class="hb-admin-button" type="button" :disabled="loading || currentPage <= 1" @click="loadReports((currentPage - 2) * dashboard.limit)">上一頁</button>
          <label class="hb-admin-sr" for="growth-admin-page">輸入頁次</label>
          <input id="growth-admin-page" v-model="pageInput" class="hb-admin-page-input" type="number" inputmode="numeric" min="1" :max="totalPages" :disabled="loading" />
          <button class="hb-admin-button hb-admin-primary" type="submit" :disabled="loading">前往</button>
          <button class="hb-admin-button" type="button" :disabled="loading || currentPage >= totalPages" @click="loadReports(currentPage * dashboard.limit)">下一頁</button>
        </form>
      </nav>
    </template>
  </AdminShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import AdminShell from './AdminShell.vue';
import AdminLoginForm from './AdminLoginForm.vue';
import { useAdminSession } from '../composables/useAdminSession';
import { SERVER_ICONS } from '../maplestory/constants';

type SyncStatus = 'pending' | 'running' | 'retry' | 'completed' | 'failed' | 'paused';
interface GrowthDashboard {
  summary: { totalProfiles: number; generatedReports: number; syncingProfiles: number; failedProfiles: number; pausedProfiles: number };
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
  checkedAt: string;
  reports: {
    ocid: string;
    characterName: string;
    worldName: string;
    jobName: string;
    level: number | null;
    characterImage: string | null;
    createdAt: string;
    historyStartDate: string | null;
    latestSnapshotDate: string | null;
    lastSyncedDate: string | null;
    syncTargetDate: string;
    reportUpdatedAt: string | null;
    snapshotCount: number;
    status: SyncStatus;
    stopReason?: string | null;
    nextRetryAt: string | null;
    fullHistory: boolean;
    scanStartDate: string;
    pausedAt: string | null;
    lastQueriedAt: string | null;
    recentLogin: boolean | null;
  }[];
}

const { authenticated, logout, request } = useAdminSession();
const dashboard = ref<GrowthDashboard | null>(null);
const loading = ref(false);
const errorMessage = ref('');
const queryInput = ref('');
const reportInput = ref('all');
const statusInput = ref('all');
const historyInput = ref('all');
const filters = ref({ query: '', report: 'all', status: 'all', history: 'all' });
const grantInput = ref('');
const granting = ref(false);
const grantMessage = ref('');
const pageInput = ref('1');
const copiedOcid = ref('');
let copyTimer = 0;
const serverIcon = (worldName: string) => SERVER_ICONS[worldName] || '';
const characterPageHref = (name: string) => `/maplestory#${encodeURIComponent(name)}`;
const copyCharacterName = async (report: GrowthDashboard['reports'][number]) => {
  if (!report.characterName) return;
  try {
    await navigator.clipboard.writeText(report.characterName);
    copiedOcid.value = report.ocid;
    window.clearTimeout(copyTimer);
    copyTimer = window.setTimeout(() => {
      if (copiedOcid.value === report.ocid) copiedOcid.value = '';
    }, 1500);
  } catch {
    copiedOcid.value = '';
  }
};
const statusLabels: Record<SyncStatus, string> = { pending: '等待同步', running: '同步中', retry: '等待重試', completed: '同步完成', paused: '已暫停追蹤', failed: '已停止更新' };
const loginFrameClass = (recentLogin: boolean | null) => (
  recentLogin === true ? 'is-recent' : recentLogin === false ? 'is-inactive' : ''
);
const loginFrameTitle = (recentLogin: boolean | null) => (
  recentLogin === true ? '近7日有登入' : recentLogin === false ? '近7日未登入' : '尚未取得近7日登入狀態'
);
const dateFormatter = new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', dateStyle: 'medium', timeStyle: 'short', hourCycle: 'h23' });
const formatDate = (value: string) => dateFormatter.format(new Date(value));

const loadReports = async (offset = 0) => {
  if (!authenticated.value || loading.value) return;
  loading.value = true;
  errorMessage.value = '';
  try {
    const params = new URLSearchParams({ ...filters.value, limit: '50', offset: String(offset) });
    const response = await request(`/api/admin/growth?${params}`);
    const result = await response.json() as GrowthDashboard;
    if (authenticated.value) dashboard.value = result;
  } catch (error) {
    dashboard.value = null;
    errorMessage.value = error instanceof Error ? error.message : '無法讀取成長報告資料';
  } finally {
    loading.value = false;
  }
};

const grantFullHistory = async (value: string) => {
  const target = value.trim();
  if (!target || granting.value) return;
  granting.value = true;
  grantMessage.value = '';
  errorMessage.value = '';
  try {
    const body = /^[0-9a-f]{32}$|^[0-9a-f]{64}$/i.test(target) ? { ocid: target } : { characterName: target };
    const response = await request('/api/admin/growth/full-history', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const result = await response.json() as { characterName?: string; rewound?: boolean; created?: boolean };
    const name = result.characterName || target;
    grantMessage.value = result.created
      ? `已為 ${name} 建立永久回補，會從 API 上線日 2025/10/15 開始整理，更早的日期不會抓。`
      : result.rewound
        ? `已為 ${name} 開啟永久回補，這次會從 API 上線日 2025/10/15 重新整理，更早的日期不會抓。之後每天只補最新一天。`
        : `${name} 已經是永久回補，每日更新會從最新一天接著補。`;
    grantInput.value = '';
    await loadReports(dashboard.value?.offset || 0);
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '無法開啟永久回補';
  } finally {
    granting.value = false;
  }
};

const totalPages = computed(() => dashboard.value ? Math.max(1, Math.ceil(dashboard.value.total / dashboard.value.limit)) : 1);
const currentPage = computed(() => dashboard.value ? Math.floor(dashboard.value.offset / dashboard.value.limit) + 1 : 1);
const goToPage = () => {
  if (!dashboard.value || loading.value) return;
  const requested = Number.parseInt(pageInput.value, 10);
  const next = Number.isFinite(requested) ? Math.min(Math.max(requested, 1), totalPages.value) : currentPage.value;
  pageInput.value = String(next);
  if (next !== currentPage.value) void loadReports((next - 1) * dashboard.value.limit);
};
const applyFilters = () => {
  filters.value = { query: queryInput.value.trim(), report: reportInput.value, status: statusInput.value, history: historyInput.value };
  void loadReports();
};
watch(currentPage, (page) => { pageInput.value = String(page); });
watch(authenticated, (value) => {
  if (value) void loadReports();
  else dashboard.value = null;
});
onMounted(() => { if (authenticated.value) void loadReports(); });
</script>
