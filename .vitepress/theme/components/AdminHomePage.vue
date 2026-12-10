<template>
  <AdminShell title="管理後台" subtitle="統一進入問卷管理與楓之谷成長報告管理。">
    <template #actions><button v-if="authenticated" class="hb-admin-button" type="button" @click="logout">登出</button></template>
    <AdminLoginForm v-if="!authenticated" />
    <template v-else>
      <div class="hb-admin-modules">
        <a class="hb-admin-panel hb-admin-module" href="/admin/survey">
          <span class="hb-admin-module-icon" aria-hidden="true">☷</span>
          <h2>問卷管理後台</h2>
          <p>查看滿意度統計、填答內容與自由文字回覆，匯出 CSV，並管理測試或垃圾回覆。</p>
          <span class="hb-admin-module-action">進入問卷管理 <span aria-hidden="true">→</span></span>
        </a>
        <a class="hb-admin-panel hb-admin-module" href="/admin/growth">
          <span class="hb-admin-module-icon" aria-hidden="true">↗</span>
          <h2>楓之谷成長報告管理後台</h2>
          <p>查看已建立成長追蹤的角色、報告最後更新時間、歷史資料範圍、同步狀態與停止原因，並可指定角色永久回補。</p>
          <span class="hb-admin-module-action">進入成長報告管理 <span aria-hidden="true">→</span></span>
        </a>
      </div>
      <p class="hb-admin-data-note">超過一個月沒有查詢的角色會顯示為已暫停追蹤，並寫明原因；角色失效則顯示已停止更新。永久回補角色不會因為沒查詢而暫停。</p>
    </template>
  </AdminShell>
</template>

<script setup lang="ts">
import AdminShell from './AdminShell.vue';
import AdminLoginForm from './AdminLoginForm.vue';
import { useAdminSession } from '../composables/useAdminSession';

const { authenticated, logout } = useAdminSession();
</script>
