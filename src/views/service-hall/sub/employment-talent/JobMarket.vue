<template>
  <div class="jm-page">
    <header class="jm-head">
      <h1 class="jm-h1">招聘市场</h1>
      <p class="jm-lead">汇聚平台企业发布的岗位，支持搜索与薪资筛选。申请面试前须完成「人才等级认证」。</p>
    </header>

    <div class="jm-toolbar">
      <label class="jm-field">
        <span class="jm-label">岗位 / 企业</span>
        <input
          v-model="keyword"
          class="jm-input"
          type="search"
          maxlength="80"
          placeholder="搜索岗位名称、企业或城市"
          @keyup.enter="reload"
        />
      </label>
      <label class="jm-field jm-field-salary">
        <span class="jm-label">月薪（千元）</span>
        <select v-model="salaryBand" class="jm-select">
          <option v-for="b in salaryBands" :key="b.value" :value="b.value">{{ b.label }}</option>
        </select>
      </label>
      <button type="button" class="jm-btn" :disabled="loading" @click="reload">
        {{ loading ? '加载中…' : '查询' }}
      </button>
    </div>

    <p v-if="loadError" class="jm-err">{{ loadError }}</p>

    <div v-else-if="!loading && !rows.length" class="jm-empty">暂无符合条件的岗位</div>

    <ul v-else class="jm-list">
      <li v-for="row in rows" :key="`${row.enterpriseId}-${row.id}`" class="jm-card">
        <div class="jm-card-top">
          <div class="jm-card-main">
            <h2 class="jm-title">{{ row.title }}</h2>
            <p class="jm-meta">
              <span class="jm-ent">{{ row.enterpriseName }}</span>
              <span class="jm-sep">·</span>
              <span>{{ row.city }}</span>
              <span class="jm-sep">·</span>
              <span>招 {{ row.headcount }} 人</span>
            </p>
            <p class="jm-salary">{{ row.salaryRange }}</p>
            <p class="jm-time">发布于 {{ formatDate(row.publishedAt) }}</p>
          </div>
          <div class="jm-card-actions">
            <button type="button" class="jm-btn-ghost" @click="toggleDetail(row)">
              {{ expandedKey === cardKey(row) ? '收起详情' : '查看详情' }}
            </button>
            <button
              type="button"
              class="jm-btn-primary"
              :disabled="applyLoadingKey === cardKey(row)"
              @click="onApply(row)"
            >
              {{ applyLoadingKey === cardKey(row) ? '提交中…' : '申请面试' }}
            </button>
          </div>
        </div>
        <div v-if="expandedKey === cardKey(row)" class="jm-detail">
          <div v-if="detailLoadingKey === cardKey(row)" class="jm-detail-loading">加载岗位说明…</div>
          <template v-else-if="detailError">
            <p class="jm-err">{{ detailError }}</p>
          </template>
          <template v-else-if="detailCache[cardKey(row)]">
            <p class="jm-detail-desc">{{ detailCache[cardKey(row)]!.description }}</p>
            <ul v-if="detailCache[cardKey(row)]!.requirements.length" class="jm-req">
              <li v-for="(line, i) in detailCache[cardKey(row)]!.requirements" :key="i">{{ line }}</li>
            </ul>
          </template>
        </div>
      </li>
    </ul>

    <Teleport to="body">
      <div v-if="showCertModal" class="jm-mask" @click.self="showCertModal = false">
        <div class="jm-modal">
          <div class="jm-modal-title">需先完成人才等级认证</div>
          <p class="jm-modal-text">
            申请面试前须通过本平台「人才等级认证」（人脸核验 + 学历与学信网材料）。请先前往认证后再申请。
          </p>
          <div class="jm-modal-actions">
            <button type="button" class="jm-btn-ghost" @click="showCertModal = false">关闭</button>
            <button type="button" class="jm-btn-primary" @click="goCert">去认证</button>
          </div>
        </div>
      </div>
    </Teleport>

    <Teleport to="body">
      <div v-if="applyToast" class="jm-toast">{{ applyToast }}</div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import type { JobMarketPosting } from '@/api/business'
import { fetchJobPostingDetail, type JobPostingDetail } from '@/api/business'
import { fetchJobMarketPostings, submitJobMarketInterviewApplication } from '@/api/jobMarket'

const router = useRouter()

const salaryBands = [
  { value: '', label: '不限' },
  { value: '0-10', label: '10K 及以下' },
  { value: '10-20', label: '10K – 20K' },
  { value: '20-30', label: '20K – 30K' },
  { value: '30-999', label: '30K 以上' },
] as const

const keyword = ref('')
const salaryBand = ref('')
const loading = ref(false)
const loadError = ref('')
const rows = ref<JobMarketPosting[]>([])

const expandedKey = ref<string | null>(null)
const detailLoadingKey = ref<string | null>(null)
const detailError = ref('')
const detailCache = ref<Record<string, JobPostingDetail>>({})

const applyLoadingKey = ref<string | null>(null)
const showCertModal = ref(false)
const applyToast = ref('')

function cardKey(row: JobMarketPosting) {
  return `${row.enterpriseId}-${row.id}`
}

function parseBand(v: string): { min?: number; max?: number } {
  if (!v) return {}
  const [a, b] = v.split('-').map((x) => Number(x))
  if (!Number.isFinite(a) || !Number.isFinite(b)) return {}
  return { min: a, max: b }
}

async function reload() {
  loading.value = true
  loadError.value = ''
  try {
    const { min, max } = parseBand(salaryBand.value)
    rows.value = await fetchJobMarketPostings({
      keyword: keyword.value,
      salaryMinK: min,
      salaryMaxK: max,
    })
  } catch (e) {
    loadError.value = e instanceof Error ? e.message : '加载失败'
    rows.value = []
  } finally {
    loading.value = false
  }
}

function formatDate(iso: string) {
  try {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return iso
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  } catch {
    return iso
  }
}

async function toggleDetail(row: JobMarketPosting) {
  const k = cardKey(row)
  detailError.value = ''
  if (expandedKey.value === k) {
    expandedKey.value = null
    return
  }
  expandedKey.value = k
  if (detailCache.value[k]) return
  detailLoadingKey.value = k
  try {
    const d = await fetchJobPostingDetail(row.enterpriseId, row.id)
    detailCache.value = { ...detailCache.value, [k]: d }
  } catch (e) {
    detailError.value = e instanceof Error ? e.message : '加载详情失败'
  } finally {
    detailLoadingKey.value = null
  }
}

function goCert() {
  showCertModal.value = false
  void router.push('/service-hall/employment-talent/item1')
}

async function onApply(row: JobMarketPosting) {
  const k = cardKey(row)
  applyLoadingKey.value = k
  applyToast.value = ''
  try {
    await submitJobMarketInterviewApplication({
      enterpriseId: row.enterpriseId,
      jobPostingId: row.id,
      enterpriseName: row.enterpriseName,
      jobTitle: row.title,
      salaryRange: row.salaryRange,
      city: row.city,
    })
    applyToast.value = '申请已提交，可在「我的申请」查看进度'
    window.setTimeout(() => {
      applyToast.value = ''
    }, 2800)
  } catch (e) {
    const msg = e instanceof Error ? e.message : '申请失败'
    if (msg === 'NEED_TALENT_CERT') {
      showCertModal.value = true
    } else {
      applyToast.value = msg
      window.setTimeout(() => {
        applyToast.value = ''
      }, 3200)
    }
  } finally {
    applyLoadingKey.value = null
  }
}

watch(salaryBand, () => {
  void reload()
})

onMounted(() => {
  void reload()
})
</script>

<style scoped>
.jm-page {
  min-height: 100%;
  background: #f0f2f5;
  padding: 16px 16px 32px;
  box-sizing: border-box;
}

.jm-head {
  max-width: 900px;
  margin: 0 auto 16px;
}

.jm-h1 {
  margin: 0 0 8px;
  font-size: 22px;
  font-weight: 700;
  color: #1e293b;
}

.jm-lead {
  margin: 0;
  font-size: 13px;
  color: #64748b;
  line-height: 1.6;
}

.jm-toolbar {
  max-width: 900px;
  margin: 0 auto 16px;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: flex-end;
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 10px;
  padding: 14px 16px;
}

.jm-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
  min-width: 200px;
}

.jm-field-salary {
  flex: 0 0 160px;
  min-width: 140px;
}

.jm-label {
  font-size: 12px;
  color: #64748b;
}

.jm-input,
.jm-select {
  height: 38px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 0 10px;
  font-size: 14px;
  color: #0f172a;
  background: #fff;
}

.jm-btn {
  height: 38px;
  padding: 0 20px;
  border: none;
  border-radius: 8px;
  background: #2563eb;
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;
}

.jm-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.jm-err {
  max-width: 900px;
  margin: 0 auto 12px;
  padding: 10px 12px;
  background: #fef2f2;
  color: #b91c1c;
  border-radius: 8px;
  font-size: 13px;
}

.jm-empty {
  max-width: 900px;
  margin: 24px auto;
  text-align: center;
  color: #94a3b8;
  font-size: 14px;
}

.jm-list {
  list-style: none;
  margin: 0 auto;
  padding: 0;
  max-width: 900px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.jm-card {
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 10px;
  padding: 16px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
}

.jm-card-top {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: space-between;
  align-items: flex-start;
}

.jm-card-main {
  min-width: 0;
  flex: 1;
}

.jm-title {
  margin: 0 0 6px;
  font-size: 17px;
  font-weight: 600;
  color: #0f172a;
}

.jm-meta {
  margin: 0 0 6px;
  font-size: 13px;
  color: #64748b;
}

.jm-ent {
  font-weight: 500;
  color: #334155;
}

.jm-sep {
  margin: 0 4px;
  color: #cbd5e1;
}

.jm-salary {
  margin: 0 0 4px;
  font-size: 15px;
  font-weight: 600;
  color: #059669;
}

.jm-time {
  margin: 0;
  font-size: 12px;
  color: #94a3b8;
}

.jm-card-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex-shrink: 0;
}

.jm-btn-ghost {
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #334155;
  border-radius: 8px;
  padding: 8px 14px;
  font-size: 13px;
  cursor: pointer;
}

.jm-btn-primary {
  border: none;
  background: #2563eb;
  color: #fff;
  border-radius: 8px;
  padding: 8px 14px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.jm-btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.jm-detail {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px dashed #e2e8f0;
}

.jm-detail-loading {
  font-size: 13px;
  color: #64748b;
}

.jm-detail-desc {
  margin: 0 0 10px;
  font-size: 14px;
  line-height: 1.65;
  color: #334155;
}

.jm-req {
  margin: 0;
  padding-left: 18px;
  color: #475569;
  font-size: 13px;
  line-height: 1.6;
}

.jm-req li {
  margin-bottom: 4px;
}

.jm-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  z-index: 100000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.jm-modal {
  background: #fff;
  border-radius: 12px;
  padding: 20px;
  max-width: 400px;
  width: 100%;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.2);
}

.jm-modal-title {
  font-size: 17px;
  font-weight: 700;
  color: #0f172a;
  margin-bottom: 10px;
}

.jm-modal-text {
  margin: 0 0 18px;
  font-size: 14px;
  color: #64748b;
  line-height: 1.55;
}

.jm-modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.jm-toast {
  position: fixed;
  left: 50%;
  bottom: 80px;
  transform: translateX(-50%);
  z-index: 100001;
  background: rgba(15, 23, 42, 0.92);
  color: #fff;
  padding: 10px 16px;
  border-radius: 10px;
  font-size: 13px;
  max-width: min(360px, 92vw);
  text-align: center;
  line-height: 1.45;
}
</style>
