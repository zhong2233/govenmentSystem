<template>
  <div class="vat-invoice-claim">
    <section class="card user-card">
      <div class="user-main">
        <div class="user-name-row">
          <span class="user-name">{{ displayName }}</span>
          <span class="user-badge">增值税发票开具</span>
        </div>
        <div class="user-sub">
          <span>身份证：{{ maskedIdNumber }}</span>
        </div>
      </div>
    </section>

    <section class="card filter-card">
      <div class="card-header">
        <span class="card-title">增值税缴纳记录（选择后开票）</span>
      </div>

      <div class="form-grid">
        <div class="form-row">
          <label class="filter-label">缴纳日期</label>
          <div class="filter-content filter-range">
            <input v-model="payRange.start" class="range-input" type="date" />
            <span class="range-sep">至</span>
            <input v-model="payRange.end" class="range-input" type="date" />
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="secondary-btn" :disabled="payLoading" @click="resetPayments">
            重置
          </button>
          <button type="button" class="primary-btn" :disabled="payLoading" @click="loadPayments">
            {{ payLoading ? '查询中…' : '查询可开票记录' }}
          </button>
        </div>
      </div>

      <div class="section-divider" />

      <div class="payments-list">
        <div class="list-header">
          <span class="section-title">记录列表</span>
          <span class="list-total">共 {{ paymentsTotal }} 条</span>
        </div>

        <div v-if="!payments.length && !payLoading" class="empty">暂无记录</div>
        <div v-if="payLoading" class="empty">加载中…</div>

        <div
          v-for="p in payments"
          :key="p.id"
          class="payment-item"
          :class="{ active: selectedPayment?.id === p.id }"
          role="button"
          tabindex="0"
          @click="selectPayment(p)"
          @keydown.enter.prevent="selectPayment(p)"
        >
          <div class="payment-left">
            <div class="payment-main">
              缴纳日期 {{ p.paymentDate }} · 所属期 {{ p.taxPeriodStart }}~{{ p.taxPeriodEnd }}
            </div>
            <div class="payment-sub">
              不含税 ￥{{ formatMoney(p.amountExclTax) }} · 税率 {{ ratePercent(p.taxRate) }}% · 税额 ￥{{
                formatMoney(p.taxAmount)
              }}
            </div>
          </div>
          <div class="payment-right">
            <div class="amount">￥ {{ formatMoney(p.amountInclTax) }}</div>
            <div class="status-tag success">{{ p.status }}</div>
          </div>
        </div>

        <div v-if="paymentsTotal > pageSize" class="pagination">
          <button
            type="button"
            class="page-btn"
            :disabled="page <= 1 || payLoading"
            @click="page--; loadPayments()"
          >
            上一页
          </button>
          <span class="page-info">{{ page }} / {{ totalPages }}</span>
          <button
            type="button"
            class="page-btn"
            :disabled="page >= totalPages || payLoading"
            @click="page++; loadPayments()"
          >
            下一页
          </button>
        </div>
      </div>
    </section>

    <p v-if="errorMsg" class="error-banner">{{ errorMsg }}</p>

    <section class="card filter-card">
      <div class="card-header">
        <span class="card-title">开具电子发票</span>
      </div>

      <div v-if="!selectedPayment" class="empty">
        请先在上方选择一条“已缴增值税记录”，再填写购买方信息并开具发票。
      </div>

      <template v-else>
        <div class="form-grid">
          <div class="form-row">
            <label class="filter-label">发票类型</label>
            <div class="filter-content">
              <select v-model="invoiceType" class="range-input">
                <option value="VAT_ORDINARY">增值税普通发票</option>
                <option value="VAT_SPECIAL">增值税专用发票</option>
              </select>
            </div>
          </div>

          <div class="form-row">
            <label class="filter-label">开票日期</label>
            <div class="filter-content">
              <input v-model="issueDate" class="range-input" type="date" />
            </div>
          </div>

          <div class="form-row">
            <label class="filter-label">不含税金额</label>
            <div class="filter-content">
              <input class="range-input" type="text" :value="`￥ ${formatMoney(selectedPayment.amountExclTax)}`" disabled />
            </div>
          </div>

          <div class="form-row">
            <label class="filter-label">税率(%)</label>
            <div class="filter-content">
              <input class="range-input" type="text" :value="`${ratePercent(selectedPayment.taxRate)}%`" disabled />
            </div>
          </div>

          <div class="form-row">
            <label class="filter-label">税额</label>
            <div class="filter-content">
              <input class="range-input" type="text" :value="`￥ ${formatMoney(selectedPayment.taxAmount)}`" disabled />
            </div>
          </div>

          <div class="form-row">
            <label class="filter-label">价税合计</label>
            <div class="filter-content">
              <input class="range-input" type="text" :value="`￥ ${formatMoney(selectedPayment.amountInclTax)}`" disabled />
            </div>
          </div>
        </div>

        <div class="section-divider" />

        <div class="section-title">购买方信息（抬头）</div>

        <div class="form-grid">
          <div class="form-row">
            <label class="filter-label">购买方名称</label>
            <div class="filter-content">
              <input v-model="buyerName" class="range-input" type="text" />
            </div>
          </div>
          <div class="form-row">
            <label class="filter-label">购买方税号</label>
            <div class="filter-content">
              <input v-model="buyerTaxNo" class="range-input" type="text" placeholder="纳税人识别号（选填）" />
            </div>
          </div>
          <div class="form-row">
            <label class="filter-label">购买方地址电话</label>
            <div class="filter-content">
              <input v-model="buyerAddressPhone" class="range-input" type="text" />
            </div>
          </div>
        </div>

        <div class="form-actions">
          <button type="button" class="secondary-btn" :disabled="issuing" @click="resetIssueForm">重置</button>
          <button type="button" class="primary-btn" :disabled="issuing" @click="issueInvoice">
            {{ issuing ? '开具中…' : '开具电子发票' }}
          </button>
        </div>
      </template>
    </section>

    <section v-if="issuedInvoice" class="invoice-preview-card card">
      <div class="card-header list-header-row">
        <span class="card-title">电子发票预览</span>
        <span class="list-total">开具结果</span>
      </div>

      <div class="invoice-preview">
        <div class="invoice-header">
          <div class="invoice-title">{{ invoiceTypeDisplay }}</div>
          <div class="invoice-meta">
            <div>开票日期：{{ issuedInvoice.issueDate }}</div>
            <div>电子发票代码：{{ issuedInvoice.electronicCode }}</div>
            <div>电子发票号码：{{ issuedInvoice.electronicNo }}</div>
            <div>校验码：{{ issuedInvoice.verifyCode }}</div>
          </div>
        </div>

        <div class="invoice-grid">
          <div class="invoice-box">
            <div class="invoice-box-title">销售方</div>
            <div class="invoice-box-body">
              <div class="kv"><span class="k">名称</span><span class="v">{{ sellerName }}</span></div>
              <div class="kv"><span class="k">税号</span><span class="v">{{ sellerTaxNo }}</span></div>
              <div class="kv">
                <span class="k">地址电话</span><span class="v">{{ sellerAddressPhone }}</span>
              </div>
              <div class="kv">
                <span class="k">开户行及账号</span><span class="v">{{ sellerBankAccount }}</span>
              </div>
            </div>
          </div>

          <div class="invoice-box">
            <div class="invoice-box-title">购买方</div>
            <div class="invoice-box-body">
              <div class="kv"><span class="k">名称</span><span class="v">{{ buyerName }}</span></div>
              <div class="kv"><span class="k">税号</span><span class="v">{{ buyerTaxNo || '—' }}</span></div>
              <div class="kv">
                <span class="k">地址电话</span><span class="v">{{ buyerAddressPhone || '—' }}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="invoice-table">
          <div class="table-title">计税信息</div>
          <table class="table">
            <thead>
              <tr>
                <th>项目</th>
                <th style="text-align: right">金额</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>不含税金额</td>
                <td style="text-align: right">￥{{ formatMoney(issuedInvoice.amountExclTax) }}</td>
              </tr>
              <tr>
                <td>税率</td>
                <td style="text-align: right">{{ ratePercent(selectedPayment?.taxRate || '0') }}%</td>
              </tr>
              <tr>
                <td>税额</td>
                <td style="text-align: right">￥{{ formatMoney(issuedInvoice.taxAmount) }}</td>
              </tr>
              <tr class="total-row">
                <td>价税合计</td>
                <td style="text-align: right">￥{{ formatMoney(issuedInvoice.amountInclTax) }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="invoice-foot">
          <div class="foot-left">备注：电子发票由后端开具生成；如需验真请以税务侧为准。</div>
          <div class="foot-right">发票ID：{{ issuedInvoice.invoiceId }}</div>
        </div>
      </div>

      <div class="form-actions download-actions">
        <button type="button" class="secondary-btn" :disabled="pdfLoading" @click="downloadInvoicePdf">
          {{ pdfLoading ? '下载中…' : '下载PDF' }}
        </button>
        <button type="button" class="secondary-btn" @click="downloadInvoiceJson">下载JSON</button>
      </div>
    </section>

    <section class="tip-section">
      开具流程：查询已缴增值税记录 → 选择一条记录 → 填写购买方信息 → 开具电子发票并下载。
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HttpError } from '@/api/client'
import { formatMoney } from '@/api/medical'
import { fetchVatInvoicePdf, fetchVatPayments, issueVatInvoice, type VatIssuedInvoiceSummary, type VatPaymentRecord } from '@/api/vat'
import { useAuth } from '@/composables/useAuth'

type InvoiceType = 'VAT_ORDINARY' | 'VAT_SPECIAL'

const router = useRouter()
const route = useRoute()
const { getUser, getToken, logout } = useAuth()

function pad2(n: number) {
  return String(n).padStart(2, '0')
}

function ymd(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

function defaultDateRange() {
  const end = new Date()
  const start = new Date()
  start.setMonth(start.getMonth() - 3)
  return { start: ymd(start), end: ymd(end) }
}

function parseMoneyNumber(v: string | number | null | undefined): number {
  if (v === null || v === undefined || v === '') return 0
  const n = typeof v === 'string' ? parseFloat(v) : v
  if (Number.isNaN(n)) return 0
  return n
}

function ratePercent(rate: string | number): string {
  const n = parseMoneyNumber(rate)
  return (n * 100).toFixed(2).replace(/\.00$/, '')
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

const errorMsg = ref('')

// 缴纳记录查询
const payRange = ref(defaultDateRange())
const payLoading = ref(false)
const payments = ref<VatPaymentRecord[]>([])
const paymentsTotal = ref(0)
const page = ref(1)
const pageSize = ref(10)

const totalPages = computed(() => {
  if (paymentsTotal.value <= 0) return 1
  return Math.max(1, Math.ceil(paymentsTotal.value / pageSize.value))
})

const selectedPayment = ref<VatPaymentRecord | null>(null)

async function loadPayments() {
  errorMsg.value = ''
  if (!getToken()) {
    errorMsg.value = '请先登录'
    return
  }
  payLoading.value = true
  try {
    const data = await fetchVatPayments({
      startDate: payRange.value.start,
      endDate: payRange.value.end,
      status: 'PAID',
      page: page.value,
      pageSize: pageSize.value,
    })
    payments.value = data.list
    paymentsTotal.value = data.total
    if (selectedPayment.value) {
      const still = data.list.find((x) => x.id === selectedPayment.value?.id)
      if (!still) {
        selectedPayment.value = null
        issuedInvoice.value = null
      }
    }
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) {
      logout()
      router.replace({ name: 'Login', query: { redirect: route.fullPath } })
      return
    }
    errorMsg.value = e instanceof Error ? e.message : '查询失败'
    payments.value = []
    paymentsTotal.value = 0
  } finally {
    payLoading.value = false
  }
}

function resetPayments() {
  payRange.value = defaultDateRange()
  page.value = 1
  payments.value = []
  paymentsTotal.value = 0
  selectedPayment.value = null
  issuedInvoice.value = null
  errorMsg.value = ''
}

function selectPayment(p: VatPaymentRecord) {
  selectedPayment.value = p
  issuedInvoice.value = null
  errorMsg.value = ''
}

// 开票
const invoiceType = ref<InvoiceType>('VAT_ORDINARY')
const issueDate = ref<string>(ymd(new Date()))

const sellerName = ref('政务电子票据服务平台')
const sellerTaxNo = ref('000000000000000000')
const sellerAddressPhone = ref('XX市XX区政务服务中心 12345')
const sellerBankAccount = ref('国库集中支付（示例）')

const buyerName = ref(displayName.value)
const buyerTaxNo = ref('')
const buyerAddressPhone = ref('')

const issuing = ref(false)
const issuedInvoice = ref<VatIssuedInvoiceSummary | null>(null)
const pdfLoading = ref(false)

const invoiceTypeDisplay = computed(() => {
  return invoiceType.value === 'VAT_SPECIAL' ? '增值税专用发票' : '增值税普通发票'
})

function resetIssueForm() {
  invoiceType.value = 'VAT_ORDINARY'
  issueDate.value = ymd(new Date())
  buyerName.value = displayName.value
  buyerTaxNo.value = ''
  buyerAddressPhone.value = ''
  issuedInvoice.value = null
  errorMsg.value = ''
}

async function issueInvoice() {
  errorMsg.value = ''
  if (!getToken()) {
    errorMsg.value = '请先登录'
    return
  }
  if (!selectedPayment.value) {
    errorMsg.value = '请先选择一条缴纳记录'
    return
  }
  if (!buyerName.value.trim()) {
    errorMsg.value = '请填写购买方名称'
    return
  }
  issuing.value = true
  try {
    const data = await issueVatInvoice({
      paymentId: selectedPayment.value.id,
      invoiceType: invoiceType.value,
      buyerName: buyerName.value.trim(),
      buyerTaxNo: buyerTaxNo.value.trim() || undefined,
      buyerAddressPhone: buyerAddressPhone.value.trim() || undefined,
    })
    // 以接口回包为准；issueDate 可由后端决定
    issuedInvoice.value = {
      ...data,
      issueDate: data.issueDate || issueDate.value,
    }
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) {
      logout()
      router.replace({ name: 'Login', query: { redirect: route.fullPath } })
      return
    }
    errorMsg.value = e instanceof Error ? e.message : '开具失败'
    issuedInvoice.value = null
  } finally {
    issuing.value = false
  }
}

function downloadBlob(blob: Blob, fileName: string) {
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

async function downloadInvoicePdf() {
  if (!issuedInvoice.value) return
  pdfLoading.value = true
  errorMsg.value = ''
  try {
    const { blob, fileName } = await fetchVatInvoicePdf(issuedInvoice.value.invoiceId)
    downloadBlob(blob, fileName)
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) {
      logout()
      router.replace({ name: 'Login', query: { redirect: route.fullPath } })
      return
    }
    errorMsg.value = e instanceof Error ? e.message : '下载失败'
  } finally {
    pdfLoading.value = false
  }
}

function downloadInvoiceJson() {
  if (!issuedInvoice.value || !selectedPayment.value) return
  const payload = {
    invoice: issuedInvoice.value,
    payment: selectedPayment.value,
    buyer: {
      buyerName: buyerName.value,
      buyerTaxNo: buyerTaxNo.value,
      buyerAddressPhone: buyerAddressPhone.value,
    },
  }
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  downloadBlob(blob, `vat-invoice_${issuedInvoice.value.invoiceId}.json`)
}

onMounted(() => {
  if (getToken()) {
    void loadPayments()
  }
})
</script>

<style scoped>
.vat-invoice-claim {
  padding: 12px 16px 16px;
  background: #f5f6f7;
  height: 100%;
  min-height: 0;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow-y: auto;
  padding-bottom: calc(70px + env(safe-area-inset-bottom));
  -webkit-overflow-scrolling: touch;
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

.list-header-row {
  justify-content: space-between;
}

.card-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
}

.list-total {
  font-size: 12px;
  color: #888;
}

.filter-label {
  width: 110px;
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

.range-sep {
  font-size: 12px;
  color: #888;
}

.payments-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.list-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.payment-item {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid #f1f1f1;
  border-radius: 10px;
  cursor: pointer;
  background: #fff;
}

.payment-item.active {
  border-color: rgba(25, 137, 250, 0.5);
  box-shadow: 0 2px 10px rgba(25, 137, 250, 0.12);
}

.payment-left {
  flex: 1;
  min-width: 0;
}

.payment-main {
  font-size: 13px;
  color: #333;
  margin-bottom: 4px;
}

.payment-sub {
  font-size: 12px;
  color: #888;
}

.payment-right {
  text-align: right;
  min-width: 92px;
  flex-shrink: 0;
}

.amount {
  font-size: 14px;
  font-weight: 700;
  color: #111;
}

.status-tag {
  margin-top: 4px;
  font-size: 11px;
  padding: 2px 8px;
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
  margin-top: 8px;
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

.form-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
}

.form-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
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

.section-divider {
  height: 1px;
  background: #f1f1f1;
  margin: 12px 0;
}

.section-title {
  font-size: 13px;
  font-weight: 600;
  color: #333;
  margin-bottom: 8px;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 12px;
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

.invoice-preview {
  padding: 8px 0 0;
}

.invoice-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}

.invoice-title {
  font-size: 16px;
  font-weight: 700;
  color: #111;
}

.invoice-meta {
  font-size: 12px;
  color: #444;
  text-align: right;
  line-height: 1.6;
}

.invoice-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-bottom: 12px;
}

.invoice-box {
  border: 1px solid #f1f1f1;
  border-radius: 10px;
  padding: 12px;
}

.invoice-box-title {
  font-size: 13px;
  font-weight: 700;
  color: #333;
  margin-bottom: 6px;
}

.invoice-box-body {
  font-size: 12px;
  color: #333;
}

.kv {
  display: flex;
  gap: 8px;
  margin: 4px 0;
  line-height: 1.4;
}

.k {
  color: #666;
  width: 80px;
  flex-shrink: 0;
}

.v {
  word-break: break-all;
  flex: 1;
}

.invoice-table {
  border: 1px solid #f1f1f1;
  border-radius: 10px;
  padding: 12px;
}

.table-title {
  font-size: 13px;
  font-weight: 700;
  color: #333;
  margin-bottom: 8px;
}

.table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}

.table th,
.table td {
  border: 1px solid #eee;
  padding: 8px;
}

.table thead th {
  background: #fafafa;
}

.total-row td {
  font-weight: 800;
}

.invoice-foot {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  margin-top: 12px;
  font-size: 12px;
  color: #666;
}

.download-actions {
  margin-top: 14px;
}

.tip-section {
  margin-top: 4px;
  font-size: 11px;
  color: #999;
  text-align: center;
}
</style>

