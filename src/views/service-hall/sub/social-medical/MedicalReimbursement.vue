<template>
  <div class="reim-page">
    <section class="card filter-card">
      <div class="card-header">
        <span class="card-title">报销进度查询</span>
      </div>
      <div class="filter-body">
        <div class="filter-row">
          <label class="filter-label">报销单号</label>
          <div class="filter-content">
            <input
              v-model="filters.claimNo"
              class="input"
              placeholder="支持模糊查询"
              autocomplete="off"
            />
          </div>
        </div>
        <div class="filter-row">
          <label class="filter-label">状态</label>
          <div class="filter-content">
            <select v-model="filters.status" class="input select-input">
              <option value="">全部</option>
              <option value="SUBMITTED">已提交</option>
              <option value="ACCEPTED">已受理</option>
              <option value="REVIEWING">审核中</option>
              <option value="APPROVED">待拨付</option>
              <option value="PAID">已拨付</option>
              <option value="REJECTED">已驳回</option>
            </select>
          </div>
        </div>
        <div class="filter-row filter-row-stack">
          <label class="filter-label">就诊日期</label>
          <div class="filter-content range">
            <input v-model="filters.visitDateStart" class="input input-date" type="date" />
            <span class="range-split">至</span>
            <input v-model="filters.visitDateEnd" class="input input-date" type="date" />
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

    <section v-if="!loading || listRows.length" class="card list-card">
      <div class="card-header list-header">
        <span class="card-title">我的报销单</span>
        <span v-if="total >= 0" class="list-meta">共 {{ total }} 条</span>
      </div>
      <div v-if="!loading && !listRows.length" class="empty">暂无报销记录</div>
      <ul v-else class="claim-list">
        <li
          v-for="row in listRows"
          :key="row.claim.id"
          class="claim-item"
          :class="{ active: row.claim.id === selectedClaimId }"
          @click="selectClaim(row.claim.id)"
        >
          <div class="claim-item-top">
            <span class="claim-item-no">{{ row.claim.claimNo }}</span>
            <span class="status-badge" :class="statusBadgeClass(row.claim.status)">{{
              reimbursementClaimStatusLabel(row.claim.status)
            }}</span>
          </div>
          <div class="claim-item-sub">{{ row.claim.hospitalName || '—' }} · 就诊 {{ row.claim.visitDate || '—' }}</div>
        </li>
      </ul>
      <div v-if="total > pageSize" class="pager">
        <button type="button" class="pager-btn" :disabled="page <= 1 || loading" @click="goPage(page - 1)">
          上一页
        </button>
        <span class="pager-info">{{ page }} / {{ totalPages }}</span>
        <button
          type="button"
          class="pager-btn"
          :disabled="page >= totalPages || loading"
          @click="goPage(page + 1)"
        >
          下一页
        </button>
      </div>
    </section>

    <template v-if="displayClaim">
      <section class="card flow-card">
        <div class="card-header">
          <span class="card-title">办理环节</span>
        </div>
        <ol class="flow-steps">
          <li
            v-for="step in displaySteps"
            :key="step.id"
            class="step"
            :class="stepLiClass(step.stepStatus)"
          >
            <div class="dot"></div>
            <div class="content">
              <div class="title">{{ step.stepName || stepCodeFallback(step.stepCode) }}</div>
              <div class="desc">{{ getStepDesc(step) }}</div>
            </div>
          </li>
        </ol>
      </section>

      <section class="card status-card">
        <div class="status-header">
          <div class="left">
            <div class="claim-no">报销单号：{{ displayClaim.claimNo }}</div>
            <div class="hospital">就诊医院：{{ displayClaim.hospitalName || '—' }}</div>
          </div>
          <div class="right">
            <span class="status-badge" :class="statusBadgeClass(displayClaim.status)">{{
              reimbursementClaimStatusLabel(displayClaim.status)
            }}</span>
          </div>
        </div>
        <div class="status-body">
          <div class="row">
            <span class="label">就诊日期</span>
            <span class="value">{{ displayClaim.visitDate || '—' }}</span>
          </div>
          <div class="row">
            <span class="label">提交时间</span>
            <span class="value">{{ displayClaim.submitTime || '—' }}</span>
          </div>
          <div class="row">
            <span class="label">预计报销</span>
            <span class="value">￥ {{ formatMoney(displayClaim.estimatedAmount) }}</span>
          </div>
          <div class="row">
            <span class="label">核定金额</span>
            <span class="value">￥ {{ formatMoney(displayClaim.approvedAmount ?? undefined) }}</span>
          </div>
        </div>
      </section>
    </template>

    <section class="tip-section">
      实际进度以医保经办机构为准。如有疑问请致电 12333。
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HttpError } from '@/api/client'
import {
  fetchMedicalReimbursementDetail,
  fetchMedicalReimbursements,
  formatMoney,
  reimbursementClaimStatusLabel,
  type MedicalReimbursementListRow,
  type MedicalReimbursementStep,
  type MedicalReimbursementStepList,
} from '@/api/medical'
import { useAuth } from '@/composables/useAuth'

const router = useRouter()
const route = useRoute()
const { getToken, logout } = useAuth()

const loading = ref(false)
const errorMsg = ref('')
const listRows = ref<MedicalReimbursementListRow[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)

const selectedClaimId = ref<number | null>(null)
const detailSteps = ref<MedicalReimbursementStep[] | null>(null)

const filters = ref({
  claimNo: '',
  status: '',
  visitDateStart: '',
  visitDateEnd: '',
})

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value) || 1))

const selectedRow = computed(() => listRows.value.find(r => r.claim.id === selectedClaimId.value))

const displayClaim = computed(() => selectedRow.value?.claim ?? null)

const displaySteps = computed((): (MedicalReimbursementStepList | MedicalReimbursementStep)[] => {
  if (detailSteps.value?.length) return detailSteps.value
  return selectedRow.value?.steps ?? []
})

function statusBadgeClass(status: string): string {
  if (status === 'PAID') return 'paid'
  if (status === 'REJECTED') return 'rejected'
  if (status === 'REVIEWING' || status === 'SUBMITTED' || status === 'ACCEPTED') return 'processing'
  if (status === 'APPROVED') return 'approved'
  return 'muted'
}

function stepLiClass(stepStatus: string): string {
  if (stepStatus === 'DONE') return 'done'
  if (stepStatus === 'CURRENT') return 'current'
  return 'pending'
}

function stepCodeFallback(code: string): string {
  const map: Record<string, string> = {
    SUBMIT: '提交申请',
    ACCEPT: '受理',
    REVIEW: '审核',
    CALCULATE: '核定金额',
    PAY: '拨付',
    DONE: '办结',
  }
  return map[code] ?? code
}

function getStepDesc(step: MedicalReimbursementStepList): string {
  const r = step.remark?.trim()
  if (r) return r
  const t = step.stepTime?.trim()
  if (t) return `完成时间：${t}`
  if (step.stepStatus === 'CURRENT') return '进行中'
  if (step.stepStatus === 'PENDING') return '未开始'
  return '—'
}

async function loadList() {
  if (!getToken()) {
    errorMsg.value = '请先登录'
    listRows.value = []
    total.value = 0
    return
  }
  loading.value = true
  errorMsg.value = ''
  try {
    const data = await fetchMedicalReimbursements({
      claimNo: filters.value.claimNo.trim() || undefined,
      status: filters.value.status || undefined,
      visitDateStart: filters.value.visitDateStart || undefined,
      visitDateEnd: filters.value.visitDateEnd || undefined,
      page: page.value,
      pageSize: pageSize.value,
      includeSteps: true,
    })
    listRows.value = data.list
    total.value = data.total
    if (!data.list.length) {
      selectedClaimId.value = null
      detailSteps.value = null
    } else if (
      selectedClaimId.value == null ||
      !data.list.some(r => r.claim.id === selectedClaimId.value)
    ) {
      const first = data.list[0]
      if (first) {
        selectedClaimId.value = first.claim.id
        void refreshDetailIfNeeded()
      }
    }
  } catch (e) {
    listRows.value = []
    total.value = 0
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

async function refreshDetailIfNeeded() {
  const id = selectedClaimId.value
  if (id == null) {
    detailSteps.value = null
    return
  }
  const row = listRows.value.find(r => r.claim.id === id)
  if (row?.steps?.length) {
    detailSteps.value = null
    return
  }
  try {
    const d = await fetchMedicalReimbursementDetail(id)
    detailSteps.value = d.steps
  } catch {
    detailSteps.value = null
  }
}

async function selectClaim(id: number) {
  selectedClaimId.value = id
  detailSteps.value = null
  await refreshDetailIfNeeded()
}

function runQuery() {
  page.value = 1
  void loadList()
}

function goPage(p: number) {
  page.value = p
  void loadList()
}

onMounted(() => {
  void loadList()
})
</script>

<style scoped>
.reim-page {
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

.filter-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.filter-row {
  display: flex;
  align-items: center;
}
.filter-row-stack {
  align-items: flex-start;
}
.filter-row-stack .filter-label {
  padding-top: 6px;
}
.filter-label {
  width: 70px;
  font-size: 13px;
  color: #666;
  flex-shrink: 0;
}
.filter-content {
  flex: 1;
  min-width: 0;
}
.range {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.input {
  width: 100%;
  height: 34px;
  padding: 0 10px;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 13px;
  box-sizing: border-box;
}
.select-input {
  cursor: pointer;
  background: #fff;
}
.input-date {
  flex: 1;
  min-width: 120px;
}
.range-split {
  color: #999;
  font-size: 12px;
}
.filter-actions {
  display: flex;
  justify-content: flex-end;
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

.list-header {
  justify-content: space-between;
}
.list-meta {
  font-size: 12px;
  color: #888;
}
.empty {
  padding: 16px;
  text-align: center;
  font-size: 13px;
  color: #999;
}
.claim-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.claim-item {
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid #eef2f7;
  background: #fafbfc;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}
.claim-item:hover,
.claim-item.active {
  border-color: #93c5fd;
  background: #f0f7ff;
}
.claim-item-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.claim-item-no {
  font-size: 13px;
  font-weight: 600;
  color: #333;
}
.claim-item-sub {
  font-size: 12px;
  color: #666;
  margin-top: 4px;
}

.pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin-top: 10px;
}
.pager-btn {
  border: 1px solid #ddd;
  background: #fff;
  border-radius: 8px;
  padding: 4px 12px;
  font-size: 12px;
  cursor: pointer;
}
.pager-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.pager-info {
  font-size: 12px;
  color: #666;
}

.flow-steps {
  list-style: none;
  margin: 0;
  padding: 6px 0 0 0;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px 16px;
}
.step {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  background: #f8fafc;
  border: 1px solid #eef2f7;
  border-radius: 10px;
  padding: 10px;
}
.dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  margin-top: 4px;
  background: #cbd5e1;
  flex-shrink: 0;
}
.step .title {
  font-size: 13px;
  font-weight: 600;
  color: #333;
}
.step .desc {
  font-size: 12px;
  color: #666;
  margin-top: 2px;
  word-break: break-word;
}
.step.done .dot {
  background: #16a34a;
}
.step.current .dot {
  background: #f59e0b;
}
.step.pending .dot {
  background: #cbd5e1;
}

.status-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}
.claim-no,
.hospital {
  font-size: 13px;
  color: #333;
}
.status-badge {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 999px;
  flex-shrink: 0;
}
.status-badge.processing {
  background: rgba(245, 158, 11, 0.12);
  color: #b45309;
}
.status-badge.approved {
  background: rgba(59, 130, 246, 0.12);
  color: #1d4ed8;
}
.status-badge.paid {
  background: rgba(22, 163, 74, 0.12);
  color: #15803d;
}
.status-badge.rejected {
  background: rgba(220, 38, 38, 0.12);
  color: #b91c1c;
}
.status-badge.muted {
  background: #f1f5f9;
  color: #64748b;
}
.status-body .row {
  display: flex;
  justify-content: space-between;
  padding: 6px 0;
  border-bottom: 1px solid #f1f1f1;
}
.status-body .label {
  font-size: 12px;
  color: #666;
}
.status-body .value {
  font-size: 13px;
  color: #333;
}

.tip-section {
  margin-top: 2px;
  font-size: 11px;
  color: #999;
  text-align: center;
}

@media (max-width: 520px) {
  .flow-steps {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
