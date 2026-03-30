<template>
  <div class="medical-query">
    <!-- 用户信息卡片 -->
    <section class="card user-card">
      <div class="user-main">
        <div class="user-name-row">
          <span class="user-name">{{ displayName }}</span>
          <span v-if="isActiveInsurance" class="user-status in-service">在保</span>
          <span v-else class="user-status muted">—</span>
          <span class="user-ins-type employee">{{ insuranceTypeDisplay }}</span>
        </div>
        <div class="user-sub">
          <span>身份证：{{ maskedIdNumber }}</span>
          <span>参保地：{{ residenceDisplay }}</span>
        </div>
      </div>
    </section>

    <!-- 查询条件 -->
    <section class="card filter-card">
      <div class="card-header">
        <span class="card-title">查询条件</span>
      </div>
      <div class="filter-body">
        <div class="filter-row">
          <label class="filter-label">时间范围</label>
          <div class="filter-content filter-range">
            <template v-if="activeTab === 'payment'">
              <input v-model="paymentRange.start" class="range-input" type="month" />
              <span class="range-sep">至</span>
              <input v-model="paymentRange.end" class="range-input" type="month" />
            </template>
            <template v-else-if="activeTab === 'visit'">
              <input v-model="visitRange.start" class="range-input" type="date" />
              <span class="range-sep">至</span>
              <input v-model="visitRange.end" class="range-input" type="date" />
            </template>
            <template v-else>
              <input v-model="accountRange.start" class="range-input" type="date" />
              <span class="range-sep">至</span>
              <input v-model="accountRange.end" class="range-input" type="date" />
            </template>
          </div>
        </div>
        <div class="filter-row">
          <label class="filter-label">查询类型</label>
          <div class="filter-content tabs">
            <button
              v-for="tab in tabs"
              :key="tab.key"
              type="button"
              class="tab-btn"
              :class="{ active: activeTab === tab.key }"
              @click="activeTab = tab.key"
            >
              {{ tab.label }}
            </button>
          </div>
        </div>
        <div class="filter-actions">
          <button type="button" class="primary-btn" :disabled="loading" @click="runQuery">
            {{ loading ? '查询中…' : '查询' }}
          </button>
        </div>
      </div>
    </section>

    <p v-if="errorMsg" class="error-banner">{{ errorMsg }}</p>

    <!-- 统计概览 -->
    <section class="card summary-card">
      <div class="summary-item">
        <div class="summary-label">本年度累计缴费</div>
        <div class="summary-value">￥ {{ formatMoney(summaryYearPayment) }}</div>
      </div>
      <div class="summary-item">
        <div class="summary-label">本年度就医次数</div>
        <div class="summary-value">{{ summaryYearVisitCount }} 次</div>
      </div>
      <div class="summary-item">
        <div class="summary-label">账户当前余额</div>
        <div class="summary-value">￥ {{ latestBalanceDisplay }}</div>
      </div>
    </section>

    <!-- 明细列表 -->
    <section class="card list-card">
      <div class="card-header list-header-row">
        <span class="card-title">{{ activeTabLabel }}</span>
        <span v-if="listTotal >= 0" class="list-total">共 {{ listTotal }} 条</span>
      </div>
      <div class="list-body">
        <!-- 缴费 -->
        <template v-if="activeTab === 'payment'">
          <div v-if="!paymentList.length && !loading" class="empty">暂无缴费记录</div>
          <div
            v-for="item in paymentList"
            :key="item.id"
            class="list-item"
          >
            <div class="list-left">
              <div class="list-main">{{ item.periodMonth }} 医保缴费</div>
              <div class="list-sub">
                基数 ￥{{ formatMoney(item.baseAmount) }} · 个人 ￥{{ formatMoney(item.personalAmount) }} · 单位 ￥{{
                  formatMoney(item.companyAmount)
                }}
              </div>
            </div>
            <div class="list-right">
              <div class="amount positive">￥ {{ formatMoney(item.totalAmount) }}</div>
              <div class="status-tag success">{{ payStatusLabel(item.payStatus) }}</div>
            </div>
          </div>
        </template>

        <!-- 就医 -->
        <template v-else-if="activeTab === 'visit'">
          <div v-if="!visitList.length && !loading" class="empty">暂无就医记录</div>
          <div v-for="item in visitList" :key="item.id" class="list-item">
            <div class="list-left">
              <div class="list-main">{{ item.hospitalName }}</div>
              <div class="list-sub">
                {{ item.visitDate }} · {{ visitTypeLabel(item.visitType) }} · 总费用 ￥{{
                  formatMoney(item.totalCost)
                }}
              </div>
            </div>
            <div class="list-right">
              <div class="amount">医保支付 ￥{{ formatMoney(item.insurancePay) }}</div>
              <div class="list-sub tiny">自付 ￥{{ formatMoney(item.selfPay) }}</div>
            </div>
          </div>
        </template>

        <!-- 账户明细 -->
        <template v-else>
          <div v-if="!accountList.length && !loading" class="empty">暂无账户明细</div>
          <div v-for="item in accountList" :key="item.id" class="list-item">
            <div class="list-left">
              <div class="list-main">{{ item.remark || bizTypeLabel(item.bizType) }}</div>
              <div class="list-sub">
                {{ item.bizTime }} · {{ bizTypeLabel(item.bizType) }} · 余额 ￥{{ formatMoney(item.balance) }}
              </div>
            </div>
            <div class="list-right">
              <div
                class="amount"
                :class="{ positive: item.bizType === 'IN', negative: item.bizType === 'OUT' }"
              >
                {{ item.bizType === 'IN' ? '+' : '-' }} ￥{{ formatMoney(Math.abs(item.amount)) }}
              </div>
            </div>
          </div>
        </template>
      </div>

      <div v-if="listTotal > pageSize" class="pagination">
        <button
          type="button"
          class="page-btn"
          :disabled="page <= 1 || loading"
          @click="page--; runQuery()"
        >
          上一页
        </button>
        <span class="page-info">{{ page }} / {{ totalPages }}</span>
        <button
          type="button"
          class="page-btn"
          :disabled="page >= totalPages || loading"
          @click="page++; runQuery()"
        >
          下一页
        </button>
      </div>
    </section>

    <section class="tip-section">
      数据以医保中心同步为准，可能存在 1–2 日延迟。如有疑问，请致电 12333 咨询。
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HttpError } from '@/api/client'
import {
  bizTypeLabel,
  fetchMedicalAccountDetails,
  fetchMedicalPayments,
  fetchMedicalVisits,
  formatMoney,
  payStatusLabel,
  type MedicalAccountDetail,
  type MedicalPayment,
  type MedicalVisit,
  visitTypeLabel,
} from '@/api/medical'
import { fetchProfile, insuranceTypeLabel, type ProfilePayload } from '@/api/profile'
import { useAuth } from '@/composables/useAuth'

type TabKey = 'payment' | 'visit' | 'account'

const tabs: { key: TabKey; label: string }[] = [
  { key: 'payment', label: '缴费记录' },
  { key: 'visit', label: '就医记录' },
  { key: 'account', label: '账户明细' },
]

const router = useRouter()
const route = useRoute()
const { getUser, getToken, logout } = useAuth()

const activeTab = ref<TabKey>('payment')
const loading = ref(false)
const errorMsg = ref('')

const profilePayload = ref<ProfilePayload | null>(null)

const paymentList = ref<MedicalPayment[]>([])
const visitList = ref<MedicalVisit[]>([])
const accountList = ref<MedicalAccountDetail[]>([])
const listTotal = ref(0)
const page = ref(1)
const pageSize = ref(10)

const summaryYearPayment = ref(0)
const summaryYearVisitCount = ref(0)
const latestBalance = ref<string | null>(null)

function pad2(n: number) {
  return String(n).padStart(2, '0')
}

function ym(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`
}

function ymd(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

function defaultPaymentRange() {
  const end = new Date()
  const start = new Date()
  start.setFullYear(start.getFullYear() - 1)
  return { start: ym(start), end: ym(end) }
}

function defaultVisitRange() {
  const end = new Date()
  const start = new Date()
  start.setFullYear(start.getFullYear() - 1)
  return { start: ymd(start), end: ymd(end) }
}

const paymentRange = ref(defaultPaymentRange())
const visitRange = ref(defaultVisitRange())
const accountRange = ref(defaultVisitRange())

const activeTabLabel = computed(() => {
  const found = tabs.find((t) => t.key === activeTab.value)
  return found ? found.label : ''
})

const totalPages = computed(() => {
  if (listTotal.value <= 0) return 1
  return Math.max(1, Math.ceil(listTotal.value / pageSize.value))
})

const latestBalanceDisplay = computed(() => {
  if (latestBalance.value !== null && latestBalance.value !== undefined && latestBalance.value !== '') {
    return formatMoney(latestBalance.value)
  }
  return '—'
})

const displayName = computed(() => {
  const u = getUser()
  if (!u?.idNumber) return '未登录'
  return u.name?.trim() || '用户'
})

const maskedIdNumber = computed(() => {
  const id = getUser()?.idNumber || ''
  if (!id) return '—'
  if (id.length <= 8) return id
  return `${'*'.repeat(Math.max(0, id.length - 4))}${id.slice(-4)}`
})

const residenceDisplay = computed(() => {
  const p = profilePayload.value?.profile?.residencePlace?.trim()
  return p || '—'
})

const firstInsurance = computed(() => {
  const list = profilePayload.value?.insuranceAccounts
  if (!list?.length) return null
  return list[0]
})

const insuranceTypeDisplay = computed(() => {
  const acc = firstInsurance.value
  if (!acc) return '—'
  return insuranceTypeLabel(acc.insuranceType)
})

const isActiveInsurance = computed(() => firstInsurance.value?.status === 'ACTIVE')

async function loadProfile() {
  if (!getToken()) return
  try {
    profilePayload.value = await fetchProfile()
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) {
      logout()
      router.replace({ name: 'Login', query: { redirect: route.fullPath } })
    }
  }
}

/** 本年度自然年：缴费金额合计（最多拉取 1000 条） */
async function loadSummary() {
  const y = new Date().getFullYear()
  const now = new Date()
  const endMonth = ym(now)
  try {
    const payRes = await fetchMedicalPayments({
      startMonth: `${y}-01`,
      endMonth: endMonth,
      page: 1,
      pageSize: 1000,
    })
    summaryYearPayment.value = payRes.list.reduce((s, x) => s + Number(x.totalAmount), 0)

    const visitRes = await fetchMedicalVisits({
      startDate: `${y}-01-01`,
      endDate: ymd(now),
      page: 1,
      pageSize: 1,
    })
    summaryYearVisitCount.value = visitRes.total

    const accRes = await fetchMedicalAccountDetails({ page: 1, pageSize: 1 })
    latestBalance.value = accRes.latestBalance ?? null
  } catch {
    /* 摘要失败不阻塞列表 */
  }
}

async function runQuery() {
  if (!getToken()) {
    errorMsg.value = '请先登录'
    return
  }
  loading.value = true
  errorMsg.value = ''
  try {
    if (activeTab.value === 'payment') {
      const data = await fetchMedicalPayments({
        startMonth: paymentRange.value.start,
        endMonth: paymentRange.value.end,
        page: page.value,
        pageSize: pageSize.value,
      })
      paymentList.value = data.list
      listTotal.value = data.total
    } else if (activeTab.value === 'visit') {
      const data = await fetchMedicalVisits({
        startDate: visitRange.value.start,
        endDate: visitRange.value.end,
        page: page.value,
        pageSize: pageSize.value,
      })
      visitList.value = data.list
      listTotal.value = data.total
    } else {
      const data = await fetchMedicalAccountDetails({
        startTime: `${accountRange.value.start} 00:00:00`,
        endTime: `${accountRange.value.end} 23:59:59`,
        page: page.value,
        pageSize: pageSize.value,
      })
      accountList.value = data.list
      listTotal.value = data.total
      if (data.latestBalance !== undefined && data.latestBalance !== null) {
        latestBalance.value = String(data.latestBalance)
      }
    }
    void loadSummary()
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) {
      logout()
      router.replace({ name: 'Login', query: { redirect: route.fullPath } })
      return
    }
    errorMsg.value = e instanceof Error ? e.message : '加载失败'
  } finally {
    loading.value = false
  }
}

watch(activeTab, () => {
  page.value = 1
  void runQuery()
})

onMounted(async () => {
  await loadProfile()
  await runQuery()
})
</script>

<style scoped>
.medical-query {
  padding: 12px 16px 16px;
  background: #f5f6f7;
  min-height: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.card {
  background: #ffffff;
  border-radius: 10px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  padding: 12px 14px;
}

.user-card {
  margin-top: 4px;
}

.user-main {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.user-name-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.user-name {
  font-size: 18px;
  font-weight: 600;
  color: #333;
}

.user-status {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 999px;
}

.user-status.in-service {
  background: rgba(25, 137, 250, 0.12);
  color: #1989fa;
}

.user-status.muted {
  color: #999;
  background: #f3f4f6;
}

.user-ins-type {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.15);
  color: #0284c7;
}

.user-sub {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 13px;
  color: #666;
}

.card-header {
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}

.list-header-row {
  justify-content: space-between;
}

.list-total {
  font-size: 12px;
  color: #888;
}

.card-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
}

.filter-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.filter-row {
  display: flex;
  align-items: flex-start;
}

.filter-label {
  width: 70px;
  font-size: 13px;
  color: #666;
  padding-top: 4px;
}

.filter-content {
  flex: 1;
}

.filter-range {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.range-input {
  padding: 4px 8px;
  border-radius: 6px;
  border: 1px solid #ddd;
  font-size: 13px;
  color: #333;
  background: #fff;
}

.range-sep {
  font-size: 12px;
  color: #888;
}

.tabs {
  display: flex;
  gap: 8px;
}

.tab-btn {
  flex: 1;
  border-radius: 999px;
  border: 1px solid #d0e6ff;
  background: #f3f8ff;
  padding: 4px 6px;
  font-size: 13px;
  color: #1989fa;
  cursor: pointer;
}

.tab-btn.active {
  background: #1989fa;
  color: #ffffff;
  border-color: #1989fa;
}

.filter-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 4px;
}

.primary-btn {
  border: none;
  border-radius: 999px;
  padding: 6px 18px;
  font-size: 13px;
  background: #1989fa;
  color: #ffffff;
  cursor: pointer;
}

.primary-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.error-banner {
  margin: 0;
  padding: 8px 12px;
  border-radius: 8px;
  background: #fef2f2;
  color: #b91c1c;
  font-size: 13px;
}

.summary-card {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.summary-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.summary-label {
  font-size: 12px;
  color: #666;
}

.summary-value {
  font-size: 14px;
  font-weight: 600;
  color: #333;
}

.list-card {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.list-body {
  margin-top: 4px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 320px;
  overflow-y: auto;
}

.empty {
  text-align: center;
  color: #999;
  font-size: 13px;
  padding: 24px 0;
}

.list-item {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid #f1f1f1;
}

.list-left {
  flex: 1;
  min-width: 0;
}

.list-main {
  font-size: 14px;
  color: #333;
  margin-bottom: 2px;
}

.list-sub {
  font-size: 12px;
  color: #888;
}

.list-sub.tiny {
  font-size: 11px;
  margin-top: 2px;
}

.list-right {
  text-align: right;
  min-width: 90px;
  flex-shrink: 0;
}

.amount {
  font-size: 14px;
  font-weight: 600;
  color: #333;
}

.amount.positive {
  color: #16a34a;
}

.amount.negative {
  color: #dc2626;
}

.status-tag {
  margin-top: 2px;
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 999px;
  display: inline-block;
}

.status-tag.success {
  background: rgba(34, 197, 94, 0.12);
  color: #16a34a;
}

.pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid #f1f1f1;
}

.page-btn {
  padding: 4px 12px;
  border-radius: 8px;
  border: 1px solid #ddd;
  background: #fff;
  font-size: 12px;
  cursor: pointer;
}

.page-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.page-info {
  font-size: 12px;
  color: #666;
}

.tip-section {
  margin-top: 4px;
  font-size: 11px;
  color: #999;
  text-align: center;
}
</style>
