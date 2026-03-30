<template>
  <div class="hc-page">
    <div class="hc-layout">
      <HousingFundSidebar />

      <main class="hc-content">
        <section class="card">
          <div class="card-header">
            <span class="card-title">公积金贷款查询（独立页面）</span>
          </div>
          <p v-if="error" class="error-banner">{{ error }}</p>
          <div v-if="loading" class="empty">加载中…</div>
          <div v-else-if="!rows.length" class="empty">暂无贷款记录</div>
          <div v-for="row in rows" :key="row.id" class="list-item">
            <div>
              <div class="list-main">{{ row.loanNo }}</div>
              <div class="list-sub">金额：￥ {{ row.amount }} · 期限：{{ row.years }} 年 · 利率：{{ row.annualRate }}</div>
            </div>
            <div class="status-tag">{{ housingFundLoanStatusLabel(row.status) }}</div>
          </div>
          <div class="actions">
            <button class="primary-btn" :disabled="loading" type="button" @click="load">刷新贷款记录</button>
          </div>
        </section>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { fetchHousingFundLoans, housingFundLoanStatusLabel, type HousingFundLoan } from '@/api/housingConstruction'
import HousingFundSidebar from './HousingFundSidebar.vue'

const rows = ref<HousingFundLoan[]>([])
const loading = ref(false)
const error = ref('')

async function load() {
  loading.value = true
  error.value = ''
  try {
    const p = await fetchHousingFundLoans({ page: 1, pageSize: 50 })
    rows.value = p.list
  } catch (e) {
    error.value = e instanceof Error ? e.message : '加载贷款记录失败'
    rows.value = []
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  void load()
})
</script>

<style scoped>
.hc-page { height: 100%; min-height: 100%; background: #f5f6f7; padding: 12px 16px 16px; box-sizing: border-box; overflow: hidden; }
.hc-layout { height: 100%; display: flex; gap: 12px; min-height: 0; position: relative; }
.hc-content { flex: 1; min-width: 0; min-height: 0; overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch; position: relative; z-index: 1; }
.card { background: #fff; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,.06); padding: 14px; }
.card-header { border-bottom: 1px solid #eee; padding-bottom: 10px; margin-bottom: 12px; }
.card-title { font-size: 16px; font-weight: 600; color: #333; }
.empty { text-align: center; color: #999; padding: 20px 0; }
.list-item { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 10px 0; border-bottom: 1px solid #f2f2f2; }
.list-main { font-size: 14px; color: #333; }
.list-sub { font-size: 12px; color: #888; margin-top: 2px; }
.status-tag { font-size: 12px; color: #1d4ed8; background: rgba(59,130,246,.12); border-radius: 999px; padding: 4px 10px; }
.actions { margin-top: 12px; }
.primary-btn { width: 100%; padding: 10px; border: none; border-radius: 10px; background: #2563eb; color: #fff; font-size: 14px; cursor: pointer; }
.error-banner { margin-top: 8px; background: rgba(220,38,38,.08); color: #b91c1c; padding: 8px 10px; border-radius: 8px; font-size: 13px; }
@media (max-width: 720px) {
  .hc-layout { flex-direction: column; }
}
</style>
