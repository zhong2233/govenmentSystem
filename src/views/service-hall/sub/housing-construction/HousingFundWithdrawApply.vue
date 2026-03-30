<template>
  <div class="hc-page">
    <div class="hc-layout">
      <HousingFundSidebar />

      <main class="hc-content">
        <section class="card">
          <div class="card-header">
            <span class="card-title">公积金提取申请</span>
          </div>

          <div class="tabs" role="tablist" aria-label="提取申请功能切换">
            <button
              class="tab"
              :class="{ active: activeTab === 'apply' }"
              type="button"
              role="tab"
              :aria-selected="activeTab === 'apply'"
              @click="activeTab = 'apply'"
            >
              提交申请
            </button>
            <button
              class="tab"
              :class="{ active: activeTab === 'query' }"
              type="button"
              role="tab"
              :aria-selected="activeTab === 'query'"
              @click="switchToQuery()"
            >
              状态查询
            </button>
          </div>

          <div v-if="activeTab === 'apply'" class="tab-panel" role="tabpanel">
            <div class="form-grid">
              <label class="field">
                <span class="label">提取金额（元）</span>
                <input v-model="withdrawAmount" class="input" type="number" min="0" step="0.01" />
              </label>
              <label class="field">
                <span class="label">提取原因</span>
                <select v-model="withdrawReason" class="input">
                  <option value="">请选择</option>
                  <option value="RENT">租房提取</option>
                  <option value="HOUSE_PURCHASE">购房提取</option>
                  <option value="RETIREMENT">退休提取</option>
                </select>
              </label>
              <label class="field full">
                <span class="label">到账银行卡号</span>
                <input v-model="bankCardNo" class="input" type="text" maxlength="30" />
              </label>
            </div>

            <p v-if="applySuccessTip" class="success-banner">{{ applySuccessTip }}</p>
            <p v-if="withdrawError" class="error-banner">{{ withdrawError }}</p>

            <div class="actions">
              <button class="primary-btn" type="button" :disabled="withdrawLoading" @click="onSubmitWithdrawal">
                {{ withdrawLoading ? '提交中…' : '提交提取申请' }}
              </button>
            </div>
          </div>

          <div v-else class="tab-panel" role="tabpanel">
            <div class="query-actions">
              <button class="ghost-btn" type="button" :disabled="queryLoading" @click="loadWithdrawals">
                {{ queryLoading ? '查询中…' : '刷新' }}
              </button>
              <div class="query-meta">
                <span v-if="queryTotal !== null">共 {{ queryTotal }} 条</span>
              </div>
            </div>

            <p v-if="queryError" class="error-banner">{{ queryError }}</p>

            <div v-if="queryLoading && withdrawals.length === 0" class="empty">加载中…</div>
            <div v-else-if="withdrawals.length === 0" class="empty">暂无已提交的提取申请</div>
            <div v-else class="list">
              <div v-for="it in withdrawals" :key="it.id" class="list-item">
                <div class="li-main">
                  <div class="li-title">
                    <strong>{{ it.withdrawalNo }}</strong>
                    <span class="pill" :class="pillClass(it.status)">{{ statusLabel(it.status) }}</span>
                  </div>
                  <div class="li-sub">
                    <span>金额：￥{{ it.amount }}</span>
                    <span>原因：{{ reasonLabel(it.reason) }}</span>
                    <span v-if="it.createdAt">提交时间：{{ formatTime(it.createdAt) }}</span>
                  </div>
                </div>
              </div>
            </div>

            <div v-if="queryTotal !== null && queryTotal > pageSize" class="pager">
              <button class="ghost-btn" type="button" :disabled="queryLoading || page <= 1" @click="prevPage">
                上一页
              </button>
              <span class="pager-text">第 {{ page }} 页</span>
              <button
                class="ghost-btn"
                type="button"
                :disabled="queryLoading || !hasNextPage"
                @click="nextPage"
              >
                下一页
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  createHousingFundWithdrawal,
  fetchHousingFundWithdrawals,
  housingFundWithdrawalStatusLabel,
  type HousingFundWithdrawal,
} from '@/api/housingConstruction'
import HousingFundSidebar from './HousingFundSidebar.vue'

type TabKey = 'apply' | 'query'

const activeTab = ref<TabKey>('apply')

const withdrawAmount = ref('')
const withdrawReason = ref('')
const bankCardNo = ref('')
const withdrawLoading = ref(false)
const withdrawError = ref('')
const applySuccessTip = ref('')

const withdrawals = ref<HousingFundWithdrawal[]>([])
const queryLoading = ref(false)
const queryError = ref('')
const queryTotal = ref<number | null>(null)
const page = ref(1)
const pageSize = 10

async function onSubmitWithdrawal() {
  if (!withdrawAmount.value || Number(withdrawAmount.value) <= 0) {
    withdrawError.value = '请输入合法提取金额'
    return
  }
  if (!withdrawReason.value) {
    withdrawError.value = '请选择提取原因'
    return
  }
  if (!bankCardNo.value.trim()) {
    withdrawError.value = '请填写到账银行卡号'
    return
  }
  withdrawError.value = ''
  applySuccessTip.value = ''
  withdrawLoading.value = true
  try {
    const created = await createHousingFundWithdrawal({
      amount: String(Number(withdrawAmount.value).toFixed(2)),
      reason: withdrawReason.value,
      bankCardNo: bankCardNo.value.trim(),
    })
    withdrawAmount.value = ''
    withdrawReason.value = ''
    bankCardNo.value = ''
    applySuccessTip.value = `提交成功，申请编号：${created.withdrawalNo}。可在「状态查询」中查看进度。`
    await switchToQuery(true)
  } catch (e) {
    withdrawError.value = e instanceof Error ? e.message : '提交失败'
  } finally {
    withdrawLoading.value = false
  }
}

const hasNextPage = computed(() => {
  if (queryTotal.value === null) return false
  return page.value * pageSize < queryTotal.value
})

function reasonLabel(reason: string): string {
  const m: Record<string, string> = {
    RENT: '租房提取',
    HOUSE_PURCHASE: '购房提取',
    RETIREMENT: '退休提取',
  }
  return m[reason] ?? reason
}

function statusLabel(status: string): string {
  return housingFundWithdrawalStatusLabel(status)
}

function formatTime(v: string): string {
  const d = new Date(v)
  if (Number.isNaN(d.getTime())) return v
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(
    d.getMinutes(),
  )}`
}

function pillClass(status: string): string {
  if (status === 'REJECTED') return 'danger'
  if (status === 'APPROVED' || status === 'PAID') return 'success'
  if (status === 'CANCELLED') return 'muted'
  return 'info'
}

async function loadWithdrawals() {
  queryLoading.value = true
  queryError.value = ''
  try {
    const res = await fetchHousingFundWithdrawals({ page: page.value, pageSize })
    withdrawals.value = Array.isArray(res.list) ? res.list : []
    queryTotal.value = typeof res.total === 'number' ? res.total : 0
  } catch (e) {
    queryError.value = e instanceof Error ? e.message : '查询失败'
  } finally {
    queryLoading.value = false
  }
}

async function switchToQuery(forceReload = false) {
  activeTab.value = 'query'
  if (forceReload || withdrawals.value.length === 0) {
    page.value = 1
    await loadWithdrawals()
  }
}

async function prevPage() {
  if (page.value <= 1) return
  page.value -= 1
  await loadWithdrawals()
}

async function nextPage() {
  if (!hasNextPage.value) return
  page.value += 1
  await loadWithdrawals()
}

onMounted(() => {
  // 默认停留在提交页；用户切到“状态查询”再加载
})
</script>

<style scoped>
.hc-page { height: 100%; min-height: 100%; background: #f5f6f7; padding: 12px 16px 16px; box-sizing: border-box; overflow: hidden; }
.hc-layout { height: 100%; display: flex; gap: 12px; min-height: 0; position: relative; }
.hc-content { flex: 1; min-width: 0; min-height: 0; overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch; position: relative; z-index: 1; }
.card { background: #fff; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,.06); padding: 14px; box-sizing: border-box; }
.card-header { border-bottom: 1px solid #eee; padding-bottom: 10px; margin-bottom: 12px; }
.card-title { font-size: 16px; font-weight: 600; color: #333; }
.tabs { display: flex; gap: 8px; margin-bottom: 12px; }
.tab { flex: 0 0 auto; padding: 8px 12px; border-radius: 999px; border: 1px solid #e5e7eb; background: #f8fafc; color: #334155; font-size: 13px; cursor: pointer; }
.tab.active { background: #e8f4ff; border-color: #93c5fd; color: #1d4ed8; font-weight: 700; }
.tab-panel { min-height: 10px; }
.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 12px; }
.field { display: flex; flex-direction: column; gap: 4px; }
.field.full { grid-column: 1 / -1; }
.label { font-size: 12px; color: #666; }
.input { border: 1px solid #e5e5e5; border-radius: 8px; padding: 8px 10px; font-size: 14px; }
.actions { margin-top: 12px; }
.primary-btn { width: 100%; padding: 10px; border: none; border-radius: 10px; background: #2563eb; color: #fff; font-size: 14px; cursor: pointer; }
.error-banner { margin-top: 8px; background: rgba(220,38,38,.08); color: #b91c1c; padding: 8px 10px; border-radius: 8px; font-size: 13px; }
.success-banner { margin-top: 8px; background: rgba(22,163,74,.10); color: #166534; padding: 8px 10px; border-radius: 8px; font-size: 13px; }
.empty { text-align: center; color: #999; padding: 20px 0; }
.query-actions { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 10px; }
.query-meta { font-size: 12px; color: #64748b; }
.ghost-btn { padding: 8px 10px; border-radius: 10px; border: 1px solid #e5e7eb; background: #fff; color: #0f172a; font-size: 13px; cursor: pointer; }
.ghost-btn:disabled, .primary-btn:disabled { opacity: .6; cursor: not-allowed; }
.list { display: grid; gap: 10px; }
.list-item { border: 1px solid #eef2f7; background: #f8fafc; border-radius: 12px; padding: 10px 12px; }
.li-title { display: flex; justify-content: space-between; align-items: center; gap: 10px; font-size: 14px; color: #0f172a; }
.li-sub { margin-top: 6px; display: flex; flex-wrap: wrap; gap: 10px 14px; font-size: 12px; color: #475569; }
.pill { font-size: 12px; padding: 4px 8px; border-radius: 999px; border: 1px solid #cbd5e1; color: #334155; background: #fff; flex: 0 0 auto; }
.pill.info { border-color: #93c5fd; background: #eff6ff; color: #1d4ed8; }
.pill.success { border-color: #86efac; background: #f0fdf4; color: #166534; }
.pill.danger { border-color: #fca5a5; background: #fef2f2; color: #b91c1c; }
.pill.muted { border-color: #e2e8f0; background: #f1f5f9; color: #64748b; }
.pager { display: flex; justify-content: center; align-items: center; gap: 10px; margin-top: 12px; }
.pager-text { font-size: 12px; color: #64748b; }

@media (max-width: 720px) {
  .hc-layout { flex-direction: column; }
  .form-grid { grid-template-columns: 1fr; }
}
</style>
