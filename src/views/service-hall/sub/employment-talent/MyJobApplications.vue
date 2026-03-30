<template>
  <div class="mja-page">
    <header class="mja-head">
      <h1 class="mja-h1">我的申请</h1>
      <p class="mja-lead">查看通过「招聘市场」提交的岗位申请进度（仿真流程，与企业管理侧操作可后续联调对齐）。</p>
      <button type="button" class="mja-refresh" :disabled="loading" @click="load">
        {{ loading ? '刷新中…' : '刷新' }}
      </button>
    </header>

    <p v-if="error" class="mja-err">{{ error }}</p>
    <div v-else-if="!loading && !list.length" class="mja-empty">
      <p>暂无申请记录。</p>
      <router-link class="mja-link" to="/service-hall/employment-talent/item2">前往招聘市场</router-link>
    </div>

    <ul v-else class="mja-list">
      <li v-for="item in list" :key="item.applicationNo" class="mja-card">
        <div class="mja-card-head">
          <div>
            <h2 class="mja-title">{{ item.jobTitle }}</h2>
            <p class="mja-sub">{{ item.enterpriseName }} · {{ item.city }} · {{ item.salaryRange }}</p>
          </div>
          <span class="mja-badge" :class="'mja-badge--' + item.status">{{ statusText(item.status) }}</span>
        </div>
        <p class="mja-no">申请编号 {{ item.applicationNo }}</p>
        <p class="mja-time">申请时间 {{ formatTime(item.appliedAt) }}</p>
        <p v-if="item.interviewAt" class="mja-interview">约定面试：{{ formatTime(item.interviewAt) }}</p>

        <div class="mja-steps">
          <div
            v-for="(label, i) in stepLabels"
            :key="label"
            class="mja-step"
            :data-state="stepState(i, item)"
          >
            <span class="mja-dot" />
            <span class="mja-step-label">{{ label }}</span>
          </div>
        </div>
        <p v-if="item.status === 'REJECTED'" class="mja-outcome mja-outcome--bad">用人单位已结束本次流程（未通过筛选或未录用）。</p>
        <p v-else-if="item.status === 'CLOSED'" class="mja-outcome mja-outcome--ok">流程已办结。</p>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  fetchMyJobMarketApplications,
  type MyMarketJobApplication,
  type MyMarketJobApplicationStatus,
} from '@/api/jobMarket'

const stepLabels = ['提交申请', '企业筛选', '面试安排', '结果通知']

const loading = ref(false)
const error = ref('')
const list = ref<MyMarketJobApplication[]>([])

function statusText(s: MyMarketJobApplicationStatus): string {
  const map: Record<MyMarketJobApplicationStatus, string> = {
    SUBMITTED: '待筛选',
    UNDER_REVIEW: '筛选中',
    INTERVIEW_PENDING: '待约面试',
    INTERVIEW_SCHEDULED: '已约面试',
    REJECTED: '未通过',
    CLOSED: '已办结',
  }
  return map[s] ?? s
}

/** 当前进行到哪一步（0～3 为四步；4 表示已全部结束） */
function activeStepIndex(status: MyMarketJobApplicationStatus): number {
  switch (status) {
    case 'SUBMITTED':
    case 'UNDER_REVIEW':
      return 1
    case 'INTERVIEW_PENDING':
      return 2
    case 'INTERVIEW_SCHEDULED':
      return 3
    case 'REJECTED':
    case 'CLOSED':
      return 4
    default:
      return 1
  }
}

function stepState(stepIndex: number, item: MyMarketJobApplication): 'done' | 'current' | 'pending' {
  const active = activeStepIndex(item.status)
  if (active >= 4) return 'done'
  if (stepIndex < active) return 'done'
  if (stepIndex === active) return 'current'
  return 'pending'
}

function formatTime(iso: string) {
  try {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return iso
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    const h = String(d.getHours()).padStart(2, '0')
    const min = String(d.getMinutes()).padStart(2, '0')
    return `${y}-${m}-${day} ${h}:${min}`
  } catch {
    return iso
  }
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    list.value = await fetchMyJobMarketApplications()
  } catch (e) {
    error.value = e instanceof Error ? e.message : '加载失败'
    list.value = []
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  void load()
})
</script>

<style scoped>
.mja-page {
  min-height: 100%;
  background: #f0f2f5;
  padding: 16px 16px 32px;
  box-sizing: border-box;
}

.mja-head {
  max-width: 720px;
  margin: 0 auto 16px;
  position: relative;
  padding-right: 88px;
}

.mja-h1 {
  margin: 0 0 8px;
  font-size: 22px;
  font-weight: 700;
  color: #1e293b;
}

.mja-lead {
  margin: 0;
  font-size: 13px;
  color: #64748b;
  line-height: 1.6;
}

.mja-refresh {
  position: absolute;
  right: 0;
  top: 0;
  border: 1px solid #e2e8f0;
  background: #fff;
  color: #334155;
  border-radius: 8px;
  padding: 6px 12px;
  font-size: 13px;
  cursor: pointer;
}

.mja-refresh:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.mja-err {
  max-width: 720px;
  margin: 0 auto 12px;
  padding: 10px 12px;
  background: #fef2f2;
  color: #b91c1c;
  border-radius: 8px;
  font-size: 13px;
}

.mja-empty {
  max-width: 720px;
  margin: 40px auto;
  text-align: center;
  color: #94a3b8;
  font-size: 14px;
}

.mja-empty p {
  margin: 0 0 10px;
}

.mja-link {
  color: #2563eb;
  font-weight: 600;
  text-decoration: none;
}

.mja-link:hover {
  text-decoration: underline;
}

.mja-list {
  list-style: none;
  margin: 0 auto;
  padding: 0;
  max-width: 720px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.mja-card {
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 10px;
  padding: 16px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
}

.mja-card-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 10px;
}

.mja-title {
  margin: 0 0 4px;
  font-size: 16px;
  font-weight: 600;
  color: #0f172a;
}

.mja-sub {
  margin: 0;
  font-size: 13px;
  color: #64748b;
}

.mja-badge {
  flex-shrink: 0;
  font-size: 12px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 999px;
  background: #f1f5f9;
  color: #475569;
}

.mja-badge--SUBMITTED,
.mja-badge--UNDER_REVIEW {
  background: #eff6ff;
  color: #1d4ed8;
}

.mja-badge--INTERVIEW_PENDING,
.mja-badge--INTERVIEW_SCHEDULED {
  background: #ecfdf5;
  color: #047857;
}

.mja-badge--REJECTED {
  background: #fef2f2;
  color: #b91c1c;
}

.mja-badge--CLOSED {
  background: #f8fafc;
  color: #64748b;
}

.mja-no,
.mja-time,
.mja-interview {
  margin: 4px 0;
  font-size: 12px;
  color: #64748b;
}

.mja-interview {
  color: #047857;
  font-weight: 500;
}

.mja-steps {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 0;
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px dashed #e2e8f0;
}

.mja-step {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 25%;
  font-size: 12px;
  color: #94a3b8;
}

.mja-step[data-state='done'] {
  color: #059669;
}

.mja-step[data-state='done'] .mja-dot {
  background: #10b981;
  border-color: #10b981;
}

.mja-step[data-state='current'] {
  color: #2563eb;
  font-weight: 600;
}

.mja-step[data-state='current'] .mja-dot {
  background: #3b82f6;
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.25);
}

.mja-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 2px solid #cbd5e1;
  background: #fff;
  flex-shrink: 0;
}

.mja-step-label {
  line-height: 1.3;
}

.mja-outcome {
  margin: 12px 0 0;
  font-size: 13px;
  line-height: 1.5;
}

.mja-outcome--bad {
  color: #b91c1c;
}

.mja-outcome--ok {
  color: #047857;
}

@media (max-width: 560px) {
  .mja-step {
    min-width: 50%;
  }
  .mja-head {
    padding-right: 0;
    padding-top: 40px;
  }
  .mja-refresh {
    top: 0;
    right: 0;
  }
}
</style>
