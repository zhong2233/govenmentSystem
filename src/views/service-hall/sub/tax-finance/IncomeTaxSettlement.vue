<template>
  <div class="income-tax-settlement">
    <section class="card user-card">
      <div class="user-main">
        <div class="user-name-row">
          <span class="user-name">{{ displayName }}</span>
          <span class="user-badge">税收汇算</span>
        </div>
        <div class="user-sub">
          <span>身份证：{{ maskedIdNumber }}</span>
        </div>
      </div>
    </section>

    <section class="card filter-card">
      <div class="card-header">
        <span class="card-title">所得税汇算</span>
      </div>
      <div class="tabs">
        <button
          type="button"
          class="tab-btn"
          :class="{ active: activeTab === 'personal' }"
          @click="activeTab = 'personal'"
        >
          个人汇算
        </button>
        <button
          type="button"
          class="tab-btn"
          :class="{ active: activeTab === 'enterprise' }"
          @click="activeTab = 'enterprise'"
        >
          企业汇算仿真
        </button>
      </div>
    </section>

    <p v-if="errorMsg" class="error-banner">{{ errorMsg }}</p>

    <template v-if="activeTab === 'personal'">
      <section class="card filter-card">
        <div class="filter-body">
          <div class="filter-row">
            <label class="filter-label">所得年度</label>
            <div class="filter-content filter-range">
              <select v-model.number="personalTaxYear" class="range-input">
                <option v-for="y in yearOptions" :key="y" :value="y">
                  {{ y }} 年
                </option>
              </select>
            </div>
          </div>
          <div class="filter-actions">
            <button
              type="button"
              class="primary-btn"
              :disabled="personalLoading"
              @click="onQueryPersonal"
            >
              {{ personalLoading ? '查询中…' : '查询汇算结果' }}
            </button>
          </div>
        </div>
      </section>

      <section v-if="personalSettlement" class="card summary-card">
        <div class="summary-item">
          <div class="summary-label">汇算状态</div>
          <div class="summary-value">
            <span class="status-tag" :class="statusTagClass(personalSettlement.filingStatus)">
              {{ pitFilingStatusLabel(personalSettlement.filingStatus) }}
            </span>
          </div>
        </div>
        <div class="summary-item">
          <div class="summary-label">应纳税额</div>
          <div class="summary-value">￥ {{ formatMoney(personalSettlement.taxPayable) }}</div>
        </div>
        <div class="summary-item">
          <div class="summary-label">已预缴税额</div>
          <div class="summary-value">￥ {{ formatMoney(personalSettlement.taxPrePaid) }}</div>
        </div>
        <div class="summary-item">
          <div class="summary-label">应退/应补税额</div>
          <div class="summary-value">
            <span
              v-if="personalTaxDiffNumber > 0"
              class="amount positive"
            >
              应补 ￥ {{ formatMoney(personalTaxDiffNumber) }}
            </span>
            <span
              v-else-if="personalTaxDiffNumber < 0"
              class="amount negative"
            >
              应退 ￥ {{ formatMoney(Math.abs(personalTaxDiffNumber)) }}
            </span>
            <span v-else class="amount">无需补退</span>
          </div>
        </div>
      </section>

      <section v-else class="card list-card">
        <div v-if="!personalLoading" class="empty">暂无个人汇算结果</div>
        <div v-else class="empty">正在查询…</div>
      </section>
    </template>

    <template v-else>
      <section class="card filter-card">
        <div class="filter-body">
          <div class="filter-row">
            <label class="filter-label">纳税年度</label>
            <div class="filter-content filter-range">
              <select v-model.number="enterpriseTaxYear" class="range-input">
                <option v-for="y in yearOptions" :key="y" :value="y">
                  {{ y }} 年
                </option>
              </select>
            </div>
          </div>

          <div class="filter-row">
            <label class="filter-label">应纳税所得额</label>
            <div class="filter-content">
              <input
                v-model.number="enterpriseTaxableIncome"
                class="range-input"
                type="number"
                step="0.01"
                placeholder="例如 100000"
              />
            </div>
          </div>

          <div class="filter-row">
            <label class="filter-label">税率</label>
            <div class="filter-content">
              <input
                v-model.number="enterpriseTaxRatePercent"
                class="range-input"
                type="number"
                step="0.01"
                placeholder="默认 25"
              />
            </div>
          </div>

          <div class="filter-row">
            <label class="filter-label">减免/抵扣</label>
            <div class="filter-content">
              <input
                v-model.number="enterpriseRelief"
                class="range-input"
                type="number"
                step="0.01"
                placeholder="可不填，默认 0"
              />
            </div>
          </div>

          <div class="filter-row">
            <label class="filter-label">已预缴税额</label>
            <div class="filter-content">
              <input
                v-model.number="enterprisePrepaidTax"
                class="range-input"
                type="number"
                step="0.01"
                placeholder="例如 20000"
              />
            </div>
          </div>

          <div class="filter-actions dual-row">
            <button type="button" class="secondary-btn" @click="resetEnterprise">
              重置
            </button>
            <button type="button" class="primary-btn" @click="onCalcEnterprise">
              计算汇算结果
            </button>
          </div>
        </div>
      </section>

      <div v-if="enterpriseHasCalculated" class="enterprise-result-wrap">
        <section class="card summary-card">
          <div class="summary-item">
            <div class="summary-label">应纳税额（仿真）</div>
            <div class="summary-value">￥ {{ formatMoney(enterpriseTaxDue) }}</div>
          </div>
          <div class="summary-item">
            <div class="summary-label">已预缴税额</div>
            <div class="summary-value">￥ {{ formatMoney(enterprisePrepaidTax) }}</div>
          </div>
          <div class="summary-item">
            <div class="summary-label">应退/应补税额（仿真）</div>
            <div class="summary-value">
              <span v-if="enterpriseTaxDiffNumber > 0" class="amount positive">
                应补 ￥ {{ formatMoney(enterpriseTaxDiffNumber) }}
              </span>
              <span v-else-if="enterpriseTaxDiffNumber < 0" class="amount negative">
                应退 ￥ {{ formatMoney(Math.abs(enterpriseTaxDiffNumber)) }}
              </span>
              <span v-else class="amount">无需补退</span>
            </div>
          </div>
          <div class="summary-item formula-card">
            <div class="summary-label">计算公式（仿真口径）</div>
            <div class="summary-value formula-text">
              应纳税额 = max(0,应纳税所得额) × 税率(%) - 减免/抵扣
            </div>
          </div>
        </section>
      </div>

      <section v-else class="card list-card">
        <div class="empty">请输入企业参数后点击“计算汇算结果”</div>
      </section>
    </template>

    <section class="tip-section">
      个人汇算结果依赖后端接口。企业汇算为前端仿真计算（便于会计核算录入与展示）。
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { HttpError } from '@/api/client'
import { fetchPitAnnualSettlement, pitFilingStatusLabel, type PitAnnualSettlementSummary } from '@/api/pit'
import { formatMoney } from '@/api/medical'
import { useAuth } from '@/composables/useAuth'

type TabKey = 'personal' | 'enterprise'

const router = useRouter()
const route = useRoute()
const { getUser, getToken, logout } = useAuth()

const activeTab = ref<TabKey>('personal')
const errorMsg = ref('')

function parseMoneyNumber(v: string | number | null | undefined): number {
  if (v === null || v === undefined || v === '') return 0
  const n = typeof v === 'string' ? parseFloat(v) : v
  if (Number.isNaN(n)) return 0
  return n
}

function statusTagClass(status: string): string {
  if (status === 'SETTLED') return 'success'
  if (status === 'SUBMITTED' || status === 'AMENDED') return 'info'
  if (status === 'PROCESSING') return 'pending'
  return 'pending'
}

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

const currentYear = new Date().getFullYear()
const yearOptions = computed(() => {
  const out: number[] = []
  for (let y = currentYear; y >= currentYear - 6; y--) out.push(y)
  return out
})

// ---------------- Personal ----------------
const personalLoading = ref(false)
const personalTaxYear = ref<number>(currentYear)
const personalSettlement = ref<PitAnnualSettlementSummary | null>(null)

const personalTaxDiffNumber = computed(() => {
  const v = personalSettlement.value?.taxRefundOrDue
  return parseMoneyNumber(v)
})

async function onQueryPersonal() {
  errorMsg.value = ''
  if (!getToken()) {
    errorMsg.value = '请先登录'
    return
  }
  if (!personalTaxYear.value) {
    errorMsg.value = '请选择所得年度'
    return
  }
  personalLoading.value = true
  try {
    personalSettlement.value = await fetchPitAnnualSettlement(personalTaxYear.value)
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) {
      logout()
      router.replace({ name: 'Login', query: { redirect: route.fullPath } })
      return
    }
    errorMsg.value = e instanceof Error ? e.message : '查询失败'
    personalSettlement.value = null
  } finally {
    personalLoading.value = false
  }
}

// ---------------- Enterprise (仿真) ----------------
const enterpriseTaxYear = ref<number>(currentYear)
const enterpriseTaxableIncome = ref<number>(100000)
const enterpriseTaxRatePercent = ref<number>(25)
const enterpriseRelief = ref<number>(0)
const enterprisePrepaidTax = ref<number>(20000)

const enterpriseHasCalculated = ref(false)

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

const enterpriseTaxDue = computed(() => {
  const taxable = Math.max(0, enterpriseTaxableIncome.value)
  const rate = enterpriseTaxRatePercent.value / 100
  const raw = taxable * rate - enterpriseRelief.value
  // 仿真展示不允许出现负税额（否则会让“应退”含义在展示上混乱）
  return round2(Math.max(0, raw))
})

const enterpriseTaxDiffNumber = computed(() => {
  return round2(enterpriseTaxDue.value - enterprisePrepaidTax.value)
})

function resetEnterprise() {
  enterpriseTaxYear.value = currentYear
  enterpriseTaxableIncome.value = 100000
  enterpriseTaxRatePercent.value = 25
  enterpriseRelief.value = 0
  enterprisePrepaidTax.value = 20000
  enterpriseHasCalculated.value = false
  errorMsg.value = ''
}

function onCalcEnterprise() {
  errorMsg.value = ''
  // 允许用户把数清成 0 或空输入（number 输入会变成 NaN），这里做兜底
  if (!Number.isFinite(enterpriseTaxableIncome.value)) enterpriseTaxableIncome.value = 0
  if (!Number.isFinite(enterpriseTaxRatePercent.value)) enterpriseTaxRatePercent.value = 0
  if (!Number.isFinite(enterpriseRelief.value)) enterpriseRelief.value = 0
  if (!Number.isFinite(enterprisePrepaidTax.value)) enterprisePrepaidTax.value = 0
  enterpriseHasCalculated.value = true
}
</script>

<style scoped>
.income-tax-settlement {
  padding: 12px 16px 16px;
  background: #f5f6f7;
  height: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow-y: auto;
  /* 预留底部 TabBar 高度，避免最小窗口下最后的结果被遮挡 */
  padding-bottom: calc(70px + env(safe-area-inset-bottom));
  min-height: 0;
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
  background: rgba(25, 137, 250, 0.12);
  color: #1989fa;
}

.user-sub {
  font-size: 13px;
  color: #666;
}

.filter-card {
  margin-top: 0;
}

.card-header {
  display: flex;
  align-items: center;
  margin-bottom: 8px;
}

.card-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
}

.tabs {
  display: flex;
  gap: 10px;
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

.error-banner {
  margin: 0;
  padding: 8px 12px;
  border-radius: 8px;
  background: #fef2f2;
  color: #b91c1c;
  font-size: 13px;
}

.filter-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.filter-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.filter-label {
  width: 100px;
  font-size: 13px;
  color: #666;
  padding-top: 4px;
  flex-shrink: 0;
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
  width: 100%;
  padding: 6px 10px;
  border-radius: 6px;
  border: 1px solid #ddd;
  font-size: 13px;
  color: #333;
  background: #fff;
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

.summary-card {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.enterprise-result-wrap {
  /* 改为整页滚动后，这里不再限制高度，避免嵌套滚动造成可视区域更小 */
  max-height: none;
  overflow: visible;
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
  line-height: 1.35;
}

.formula-card {
  grid-column: span 2;
}

.formula-text {
  font-weight: 500;
  color: #555;
  font-size: 12px;
}

.amount.positive {
  color: #16a34a;
}

.amount.negative {
  color: #dc2626;
}

.amount {
  font-size: 14px;
  font-weight: 600;
}

.status-tag {
  margin-top: 2px;
  font-size: 11px;
  padding: 2px 8px;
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

.list-card {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.empty {
  text-align: center;
  color: #999;
  font-size: 13px;
  padding: 24px 0;
}

.tip-section {
  margin-top: 4px;
  font-size: 11px;
  color: #999;
  text-align: center;
}
</style>

