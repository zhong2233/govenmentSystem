<template>
  <div class="pit-query">
    <section class="card user-card">
      <div class="user-main">
        <div class="user-name-row">
          <span class="user-name">{{ displayName }}</span>
          <span class="user-badge">个税服务</span>
        </div>
        <div class="user-sub">
          <span>身份证：{{ maskedIdNumber }}</span>
        </div>
      </div>
    </section>

    <section class="card filter-card">
      <div class="card-header">
        <span class="card-title">办理事项</span>
      </div>
      <div class="tabs">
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
    </section>

    <p v-if="errorMsg" class="error-banner">{{ errorMsg }}</p>

    <!-- 申报记录 -->
    <template v-if="activeTab === 'declaration'">
      <section class="card filter-card">
        <div class="filter-body">
          <div class="filter-row">
            <label class="filter-label">所得年度</label>
            <div class="filter-content filter-range">
              <select v-model.number="taxYearFrom" class="range-input">
                <option v-for="y in yearOptions" :key="`from-${y}`" :value="y">{{ y }} 年</option>
              </select>
              <span class="range-sep">至</span>
              <select v-model.number="taxYearTo" class="range-input">
                <option v-for="y in yearOptions" :key="`to-${y}`" :value="y">{{ y }} 年</option>
              </select>
            </div>
          </div>
          <div class="filter-actions">
            <button type="button" class="primary-btn" :disabled="loading" @click="runDeclarationQuery">
              {{ loading ? '查询中…' : '查询申报记录' }}
            </button>
          </div>
        </div>
      </section>

      <section class="card list-card">
        <div class="card-header list-header-row">
          <span class="card-title">个人所得税申报记录</span>
          <span v-if="declTotal >= 0" class="list-total">共 {{ declTotal }} 条</span>
        </div>
        <div class="list-body">
          <div v-if="!declarationList.length && !loading" class="empty">暂无申报记录</div>
          <div
            v-for="row in declarationList"
            :key="row.id"
            class="list-item clickable"
            role="button"
            tabindex="0"
            @click="openDetail(row)"
            @keydown.enter.prevent="openDetail(row)"
          >
            <div class="list-left">
              <div class="list-main">{{ row.taxYear }} 年度 · {{ pitIncomeCategoryLabel(row.incomeCategory) }}</div>
              <div class="list-sub">
                受理号 {{ row.declarationNo }}
                <span v-if="row.submittedAt"> · {{ row.submittedAt }}</span>
              </div>
            </div>
            <div class="list-right">
              <div class="status-tag" :class="statusTagClass(row.filingStatus)">
                {{ pitFilingStatusLabel(row.filingStatus) }}
              </div>
              <div class="list-sub tiny hint">点击查看申报表摘要</div>
            </div>
          </div>
        </div>
        <div v-if="declTotal > declPageSize" class="pagination">
          <button
            type="button"
            class="page-btn"
            :disabled="declPage <= 1 || loading"
            @click="declPage--; runDeclarationQuery()"
          >
            上一页
          </button>
          <span class="page-info">{{ declPage }} / {{ declTotalPages }}</span>
          <button
            type="button"
            class="page-btn"
            :disabled="declPage >= declTotalPages || loading"
            @click="declPage++; runDeclarationQuery()"
          >
            下一页
          </button>
        </div>
      </section>
    </template>

    <!-- 完税证明 -->
    <template v-else>
      <section class="card filter-card">
        <div class="filter-body">
          <div class="filter-row">
            <label class="filter-label">税款所属期</label>
            <div class="filter-content filter-range">
              <input v-model="certRange.start" class="range-input" type="date" />
              <span class="range-sep">至</span>
              <input v-model="certRange.end" class="range-input" type="date" />
            </div>
          </div>
          <div class="filter-actions dual-row">
            <button type="button" class="secondary-btn" :disabled="summaryLoading" @click="runSummaryQuery">
              {{ summaryLoading ? '汇总中…' : '查询已缴税额' }}
            </button>
            <button type="button" class="primary-btn" :disabled="downloadLoading || !summaryLoaded" @click="onDownloadCertificate">
              {{ downloadLoading ? '生成中…' : '下载完税证明' }}
            </button>
          </div>
        </div>
      </section>

      <section class="card summary-card cert-summary">
        <div class="summary-item">
          <div class="summary-label">区间内已缴税额（合计）</div>
          <div class="summary-value accent">￥ {{ certTotalDisplay }}</div>
        </div>
        <div class="summary-item">
          <div class="summary-label">缴款笔数</div>
          <div class="summary-value">{{ summaryLoaded ? String(certItemCount) : '—' }}</div>
        </div>
      </section>
    </template>

    <section class="tip-section">
      申报记录、已缴税款以税务机关同步数据为准。完税证明为 PDF 文件，由服务端按缴款明细汇总生成。
    </section>

    <!-- 申报表摘要 -->
    <Teleport to="body">
      <div v-if="detailRecord" class="detail-mask" @click.self="detailRecord = null">
        <div class="detail-panel">
          <div class="detail-head">
            <span class="detail-title">申报表摘要</span>
            <button type="button" class="detail-close" aria-label="关闭" @click="detailRecord = null">×</button>
          </div>
          <p class="detail-meta">
            {{ detailRecord.taxYear }} 年度 · {{ pitIncomeCategoryLabel(detailRecord.incomeCategory) }}
          </p>
          <dl v-if="detailEntries.length" class="detail-dl">
            <template v-for="entry in detailEntries" :key="entry[0]">
              <dt>{{ detailKeyLabel(entry[0]) }}</dt>
              <dd>{{ formatDetailValue(entry[1]) }}</dd>
            </template>
          </dl>
          <p v-else class="detail-empty">暂无申报表详情</p>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HttpError } from '@/api/client'
import {
  fetchPitCertificatePdf,
  fetchPitDeclarations,
  fetchPitPaymentSummary,
  pitFilingStatusLabel,
  pitIncomeCategoryLabel,
  type PitDeclarationRecord,
} from '@/api/pit'
import { formatMoney } from '@/api/medical'
import { useAuth } from '@/composables/useAuth'

type TabKey = 'declaration' | 'certificate'

const tabs: { key: TabKey; label: string }[] = [
  { key: 'declaration', label: '申报记录查询' },
  { key: 'certificate', label: '完税证明下载' },
]

const router = useRouter()
const route = useRoute()
const { getUser, getToken, logout } = useAuth()

const activeTab = ref<TabKey>('declaration')
const loading = ref(false)
const summaryLoading = ref(false)
const downloadLoading = ref(false)
const errorMsg = ref('')

const currentYear = new Date().getFullYear()
const yearOptions = computed(() => {
  const out: number[] = []
  for (let y = currentYear; y >= currentYear - 6; y--) out.push(y)
  return out
})

const taxYearFrom = ref(currentYear - 2)
const taxYearTo = ref(currentYear)

const declarationList = ref<PitDeclarationRecord[]>([])
const declTotal = ref(0)
const declPage = ref(1)
const declPageSize = ref(10)

const declTotalPages = computed(() => {
  if (declTotal.value <= 0) return 1
  return Math.max(1, Math.ceil(declTotal.value / declPageSize.value))
})

function defaultCertRange() {
  const end = new Date()
  const start = new Date()
  start.setMonth(0)
  start.setDate(1)
  const pad = (n: number) => String(n).padStart(2, '0')
  const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  return { start: ymd(start), end: ymd(end) }
}

const certRange = ref(defaultCertRange())
const certTotalDisplay = ref('—')
const certItemCount = ref(0)
const summaryLoaded = ref(false)

const detailRecord = ref<PitDeclarationRecord | null>(null)

const detailEntries = computed(() => {
  const d = detailRecord.value?.returnDetail
  if (!d || typeof d !== 'object') return []
  return Object.entries(d)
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

function statusTagClass(status: string): string {
  if (status === 'SETTLED') return 'success'
  if (status === 'SUBMITTED' || status === 'AMENDED') return 'info'
  return 'pending'
}

const detailKeyLabels: Record<string, string> = {
  grossIncome: '收入额',
  standardDeduction: '减除费用',
  specialDeduction: '专项扣除',
  taxPayable: '应纳税额',
  taxPrePaid: '已预缴税额',
  taxRefundOrDue: '应退/应补税额',
}

function detailKeyLabel(k: string): string {
  return detailKeyLabels[k] ?? k
}

function formatDetailValue(v: unknown): string {
  if (v === null || v === undefined) return '—'
  if (typeof v === 'number') return formatMoney(v)
  if (typeof v === 'string' && /^\d+(\.\d+)?$/.test(v)) return formatMoney(v)
  return String(v)
}

function openDetail(row: PitDeclarationRecord) {
  detailRecord.value = row
}

async function runDeclarationQuery() {
  errorMsg.value = ''
  if (!getToken()) {
    errorMsg.value = '请先登录'
    return
  }
  if (taxYearFrom.value > taxYearTo.value) {
    errorMsg.value = '起始年度不能大于结束年度'
    return
  }
  loading.value = true
  try {
    const data = await fetchPitDeclarations({
      taxYearFrom: taxYearFrom.value,
      taxYearTo: taxYearTo.value,
      page: declPage.value,
      pageSize: declPageSize.value,
    })
    declarationList.value = data.list
    declTotal.value = data.total
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) {
      logout()
      router.replace({ name: 'Login', query: { redirect: route.fullPath } })
      return
    }
    errorMsg.value = e instanceof Error ? e.message : '查询失败'
    declarationList.value = []
    declTotal.value = 0
  } finally {
    loading.value = false
  }
}

async function runSummaryQuery() {
  errorMsg.value = ''
  if (!getToken()) {
    errorMsg.value = '请先登录'
    return
  }
  if (!certRange.value.start || !certRange.value.end) {
    errorMsg.value = '请选择税款所属期起止日期'
    return
  }
  if (certRange.value.start > certRange.value.end) {
    errorMsg.value = '起始日期不能晚于结束日期'
    return
  }
  summaryLoading.value = true
  summaryLoaded.value = false
  certTotalDisplay.value = '—'
  certItemCount.value = 0
  try {
    const data = await fetchPitPaymentSummary({
      startDate: certRange.value.start,
      endDate: certRange.value.end,
    })
    certTotalDisplay.value = formatMoney(data.totalPaid)
    certItemCount.value = data.itemCount
    summaryLoaded.value = true
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) {
      logout()
      router.replace({ name: 'Login', query: { redirect: route.fullPath } })
      return
    }
    errorMsg.value = e instanceof Error ? e.message : '汇总失败'
  } finally {
    summaryLoading.value = false
  }
}

async function sleepDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

async function onDownloadCertificate() {
  errorMsg.value = ''
  if (!getToken()) {
    errorMsg.value = '请先登录'
    return
  }
  if (!summaryLoaded.value) {
    errorMsg.value = '请先查询已缴税额'
    return
  }
  downloadLoading.value = true
  try {
    const { blob, fileName } = await fetchPitCertificatePdf(certRange.value.start, certRange.value.end)
    await sleepDownload(blob, fileName)
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) {
      logout()
      router.replace({ name: 'Login', query: { redirect: route.fullPath } })
      return
    }
    errorMsg.value = e instanceof Error ? e.message : '下载失败'
  } finally {
    downloadLoading.value = false
  }
}

watch(activeTab, (k) => {
  errorMsg.value = ''
  if (k === 'declaration') {
    declPage.value = 1
    void runDeclarationQuery()
  }
})

onMounted(() => {
  if (getToken()) void runDeclarationQuery()
})
</script>

<style scoped>
.pit-query {
  padding: 12px 16px 16px;
  background: #f5f6f7;
  min-height: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow-y: auto;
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

.user-badge {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(180, 83, 9, 0.12);
  color: #b45309;
}

.user-sub {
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
  width: 78px;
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
  padding: 8px 6px;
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

.filter-actions.dual-row {
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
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

.secondary-btn {
  border: 1px solid #1989fa;
  border-radius: 999px;
  padding: 6px 16px;
  font-size: 13px;
  background: #fff;
  color: #1989fa;
  cursor: pointer;
}

.primary-btn:disabled,
.secondary-btn:disabled {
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
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.cert-summary .summary-value.accent {
  color: #b45309;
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
  max-height: 360px;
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

.list-item.clickable {
  cursor: pointer;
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

.list-sub.hint {
  color: #1989fa;
}

.list-right {
  text-align: right;
  min-width: 90px;
  flex-shrink: 0;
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

.status-tag.info {
  background: rgba(25, 137, 250, 0.12);
  color: #1989fa;
}

.status-tag.pending {
  background: rgba(234, 179, 8, 0.15);
  color: #ca8a04;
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

.detail-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  z-index: 1000;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: 16px;
  box-sizing: border-box;
}

.detail-panel {
  width: 100%;
  max-width: 520px;
  max-height: 70vh;
  overflow-y: auto;
  background: #fff;
  border-radius: 12px 12px 0 0;
  padding: 14px 16px 20px;
  box-shadow: 0 -4px 20px rgba(0, 0, 0, 0.12);
}

.detail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}

.detail-title {
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.detail-close {
  border: none;
  background: transparent;
  font-size: 24px;
  line-height: 1;
  color: #888;
  cursor: pointer;
  padding: 0 4px;
}

.detail-meta {
  font-size: 13px;
  color: #666;
  margin: 0 0 10px;
}

.detail-dl {
  margin: 0;
  display: grid;
  grid-template-columns: 100px 1fr;
  gap: 6px 10px;
  font-size: 13px;
}

.detail-dl dt {
  margin: 0;
  color: #888;
}

.detail-dl dd {
  margin: 0;
  color: #333;
  word-break: break-all;
}

.detail-empty {
  font-size: 13px;
  color: #999;
  text-align: center;
  padding: 16px 0;
}
</style>
