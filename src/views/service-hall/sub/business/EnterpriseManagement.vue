<template>
  <div class="em-page">
    <div class="em-layout">
      <aside class="em-sider">
        <button
          type="button"
          class="em-menu-item"
          :class="{ active: activePanel === 'info' }"
          @click="activePanel = 'info'"
        >
          <span class="em-menu-icon">📋</span>
          <span class="em-menu-label">信息查询</span>
        </button>
        <button
          type="button"
          class="em-menu-item"
          :class="{ active: activePanel === 'jobs' }"
          @click="activePanel = 'jobs'"
        >
          <span class="em-menu-icon">💼</span>
          <span class="em-menu-label">招聘岗位查看</span>
        </button>
        <button
          type="button"
          class="em-menu-item"
          :class="{ active: activePanel === 'cancel' }"
          @click="onSelectCancelPanel"
        >
          <span class="em-menu-icon">🗑️</span>
          <span class="em-menu-label">企业注销申请</span>
        </button>
      </aside>

      <main class="em-content">
        <section v-if="activePanel === 'info'" class="card">
          <div class="card-header">
            <span class="card-title">企业信息查询</span>
          </div>
          <p class="tip">展示当前账号关联企业（含本地登记与演示数据）。接口联调后将改为服务端拉取。</p>
          <div v-if="listLoading" class="empty">加载中…</div>
          <p v-else-if="listError" class="error-banner">{{ listError }}</p>
          <template v-else>
            <div v-if="!enterprises.length" class="empty">暂无企业记录，请前往「企业注册」提交设立登记。</div>
            <template v-else>
              <label class="field">
                <span class="label">选择企业</span>
                <select v-model.number="selectedEnterpriseId" class="input">
                  <option v-for="e in enterprises" :key="e.id" :value="e.id">
                    {{ displayName(e) }}（{{ e.applicationNo }}）
                  </option>
                </select>
              </label>
              <div v-if="selectedEnterprise" class="kv-list">
                <div class="kv">
                  <span>企业名称</span>
                  <strong>{{ selectedEnterprise.payload?.enterpriseName ?? '—' }}</strong>
                </div>
                <div class="kv">
                  <span>统一社会信用代码</span>
                  <strong>{{ selectedEnterprise.unifiedSocialCreditCode ?? '—' }}</strong>
                </div>
                <div class="kv">
                  <span>企业类型</span>
                  <strong>{{ typeLabel(selectedEnterprise.payload?.enterpriseType) }}</strong>
                </div>
                <div class="kv">
                  <span>注册资本（万元）</span>
                  <strong>{{ selectedEnterprise.payload?.registeredCapitalWan ?? '—' }}</strong>
                </div>
                <div class="kv full">
                  <span>住所</span>
                  <strong>{{ selectedEnterprise.payload?.registeredAddress ?? '—' }}</strong>
                </div>
                <div class="kv full">
                  <span>经营范围</span>
                  <strong class="wrap">{{ selectedEnterprise.payload?.businessScope ?? '—' }}</strong>
                </div>
                <div class="kv">
                  <span>法定代表人</span>
                  <strong>{{ selectedEnterprise.payload?.legalRepresentativeName ?? '—' }}</strong>
                </div>
                <div class="kv">
                  <span>联系电话</span>
                  <strong>{{ selectedEnterprise.payload?.contactPhone ?? '—' }}</strong>
                </div>
                <div class="kv">
                  <span>受理编号</span>
                  <strong>{{ selectedEnterprise.applicationNo }}</strong>
                </div>
                <div class="kv">
                  <span>状态</span>
                  <strong :class="{ danger: selectedEnterprise.status === 'CANCELLED' }">{{
                    statusLabel(selectedEnterprise.status)
                  }}</strong>
                </div>
                <div v-if="selectedEnterprise.cancelledAt" class="kv">
                  <span>注销时间</span>
                  <strong>{{ formatTime(selectedEnterprise.cancelledAt) }}</strong>
                </div>
              </div>
            </template>
          </template>
        </section>

        <section v-else-if="activePanel === 'jobs'" class="card">
          <template v-if="jobsSubView === 'list'">
            <div class="card-header">
              <span class="card-title">招聘岗位查看</span>
            </div>
            <p class="tip">以下为虚拟岗位数据；点击岗位可查看详情与投递人才。接口就绪后对接人力资源模块。</p>
            <div v-if="listLoading" class="empty">加载中…</div>
            <p v-else-if="listError" class="error-banner">{{ listError }}</p>
            <template v-else>
              <div v-if="!enterprises.length" class="empty">暂无企业，无法展示岗位。</div>
              <template v-else>
                <label class="field">
                  <span class="label">企业</span>
                  <select v-model.number="selectedEnterpriseId" class="input">
                    <option v-for="e in enterprises" :key="e.id" :value="e.id">
                      {{ displayName(e) }}
                    </option>
                  </select>
                </label>
                <div v-if="jobsLoading" class="empty">岗位加载中…</div>
                <p v-else-if="jobsError" class="error-banner">{{ jobsError }}</p>
                <div v-else-if="!jobList.length" class="empty">暂无在招岗位</div>
                <div v-else class="job-list">
                  <button
                    v-for="j in jobList"
                    :key="j.id"
                    type="button"
                    class="job-item job-item-click"
                    @click="openJobDetail(j.id)"
                  >
                    <div class="job-title-row">
                      <span class="job-title">{{ j.title }}</span>
                      <span class="job-chev">查看详情 ›</span>
                    </div>
                    <div class="job-meta">
                      {{ j.city }} · {{ j.salaryRange }} · 招 {{ j.headcount }} 人 · 发布
                      {{ formatTime(j.publishedAt) }}
                    </div>
                  </button>
                </div>
              </template>
            </template>
          </template>

          <template v-else>
            <div class="card-header card-header-row">
              <button type="button" class="back-link" @click="backToJobList">← 返回岗位列表</button>
              <span class="card-title">岗位详情</span>
            </div>
            <div v-if="detailLoading" class="empty">加载中…</div>
            <p v-else-if="detailError" class="error-banner">{{ detailError }}</p>
            <template v-else-if="jobDetail">
              <div class="job-detail-block">
                <h3 class="jd-title">{{ jobDetail.title }}</h3>
                <p class="jd-meta">
                  {{ jobDetail.city }} · {{ jobDetail.salaryRange }} · 招 {{ jobDetail.headcount }} 人 ·
                  {{ formatTime(jobDetail.publishedAt) }} 发布
                </p>
                <p class="jd-desc">{{ jobDetail.description }}</p>
                <div class="jd-req">
                  <div class="jd-req-title">任职要求</div>
                  <ul>
                    <li v-for="(line, idx) in jobDetail.requirements" :key="idx">{{ line }}</li>
                  </ul>
                </div>
              </div>

              <h4 class="section-title">投递人才</h4>
              <p class="tip tight">可同意申请并约定线下面试时间（当前为前端模拟流程）。</p>
              <div v-if="applicantsLoading" class="empty">人才列表加载中…</div>
              <p v-else-if="applicantsError" class="error-banner">{{ applicantsError }}</p>
              <div v-else-if="!applicants.length" class="empty">暂无投递记录</div>
              <div v-else class="applicant-list">
                <div v-for="a in applicants" :key="a.id" class="applicant-card">
                  <div class="applicant-top">
                    <strong class="applicant-name">{{ a.name }}</strong>
                    <span class="applicant-badge" :class="'st-' + a.status">{{
                      applicantStatusLabel(a.status)
                    }}</span>
                  </div>
                  <div class="applicant-meta">
                    {{ a.phone }} · {{ a.education }} · 投递于 {{ formatTime(a.appliedAt) }}
                  </div>
                  <template v-if="a.status === 'PENDING'">
                    <div class="applicant-actions">
                      <label class="inline-field">
                        <span class="label">面试时间</span>
                        <input
                          v-model="interviewPick[a.id]"
                          class="input input-dt"
                          type="datetime-local"
                        />
                      </label>
                      <button
                        class="btn-approve"
                        type="button"
                        :disabled="approvingId === a.id"
                        @click="onApproveInterview(a.id)"
                      >
                        {{ approvingId === a.id ? '提交中…' : '同意申请' }}
                      </button>
                    </div>
                    <p v-if="approveHint[a.id]" class="inline-hint">{{ approveHint[a.id] }}</p>
                  </template>
                  <div v-else-if="a.status === 'APPROVED'" class="interview-done">
                    已同意 · 面试时间：<strong>{{ formatInterviewDisplay(a.interviewAt) }}</strong>
                  </div>
                </div>
              </div>
            </template>
          </template>
        </section>

        <section v-else class="card">
          <div class="card-header">
            <span class="card-title">企业注销申请</span>
          </div>
          <p class="tip">
            须由法定代表人本人完成人脸识别，核验通过后方可提交注销（当前为前端虚拟流程）。
          </p>
          <div v-if="listLoading" class="empty">加载中…</div>
          <p v-else-if="listError" class="error-banner">{{ listError }}</p>
          <template v-else>
            <div v-if="!cancellableEnterprises.length" class="empty">
              当前没有可注销的企业（均已注销或暂无记录）。
            </div>
            <template v-else>
              <label class="field">
                <span class="label">选择待注销企业</span>
                <select v-model.number="cancelTargetId" class="input" @change="onCancelEnterpriseChange">
                  <option v-for="e in cancellableEnterprises" :key="e.id" :value="e.id">
                    {{ displayName(e) }}（{{ e.applicationNo }}）
                  </option>
                </select>
              </label>

              <div class="step">
                <h4 class="step-h">步骤 1：身份核验（身份证 + 人脸识别）</h4>
                <label class="field">
                  <span class="label">身份证号</span>
                  <input v-model="idNumber" class="input" type="text" maxlength="18" autocomplete="off" />
                </label>
                <div v-if="startError" class="step-error-banner" role="alert">{{ startError }}</div>
                <p class="tip small">
                  须与当前登录账号一致，通过后与保障性住房资格认证相同链路调用养老人脸比对接口。
                </p>
                <div class="actions">
                  <button class="primary-btn" type="button" :disabled="faceVerified" @click="onStartVerify">
                    {{ faceVerified ? '已完成认证' : '开始认证' }}
                  </button>
                </div>
                <p v-if="faceMessage" class="hint">{{ faceMessage }}</p>
              </div>

              <p v-if="cancelError" class="error-banner">{{ cancelError }}</p>
              <p v-if="cancelSuccess" class="hint">{{ cancelSuccess }}</p>
              <div class="actions">
                <button
                  class="primary-btn danger"
                  type="button"
                  :disabled="cancelLoading || !faceVerified || !cancelTargetId"
                  @click="onSubmitCancel"
                >
                  {{ cancelLoading ? '提交中…' : '确认注销企业' }}
                </button>
              </div>
            </template>
          </template>
        </section>
      </main>
    </div>

    <Teleport to="body">
      <div v-if="showFaceModal" class="ahq-modal-mask" @click.self="closeFaceModal">
        <div class="ahq-modal">
          <div class="ahq-modal-title">企业注销（人脸识别）</div>
          <div class="ahq-modal-desc">请对准摄像头拍摄人脸，并确认身份证号后发起比对。</div>
          <div class="ahq-modal-field">
            <label class="ahq-modal-label">身份证号</label>
            <input :value="idNumber" class="ahq-modal-input" readonly tabindex="-1" />
          </div>
          <div class="ahq-face-box">
            <div v-if="faceError" class="ahq-error-banner">{{ faceError }}</div>
            <video
              v-if="!faceImage"
              ref="videoRef"
              class="ahq-face-preview"
              autoplay
              muted
              playsinline
            />
            <img v-else :src="faceImage" alt="人脸预览" class="ahq-face-preview" />
            <div class="ahq-face-actions">
              <button type="button" class="ahq-face-btn" :disabled="cameraLoading" @click="startCamera">
                {{ cameraLoading ? '摄像头中…' : '开启摄像头' }}
              </button>
              <button
                type="button"
                class="ahq-face-btn"
                :disabled="!videoReady || cameraLoading || !!faceImage"
                @click="captureFace"
              >
                拍照录入
              </button>
              <button v-if="faceImage" type="button" class="ahq-face-btn" @click="retakeFace">重拍</button>
            </div>
          </div>
          <div class="ahq-modal-actions">
            <button type="button" class="ahq-btn ahq-btn-ghost" @click="closeFaceModal">取消</button>
            <button
              type="button"
              class="ahq-btn ahq-btn-primary"
              :disabled="faceLoading || !faceImage || !idNumber.trim()"
              @click="onVerifyFace"
            >
              {{ faceLoading ? '认证中…' : '确认认证' }}
            </button>
          </div>
          <p v-if="faceModalHint" class="ahq-modal-hint">{{ faceModalHint }}</p>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  approveJobApplicantInterview,
  fetchEnterpriseJobPostings,
  fetchJobApplicants,
  fetchJobPostingDetail,
  fetchMyEnterprises,
  submitEnterpriseCancellation,
  type JobApplicant,
  type JobPosting,
  type JobPostingDetail,
  type JobApplicantStatus,
  type StoredEnterpriseRecord,
} from '@/api/business'
import { usePensionFaceVerification } from '@/composables/usePensionFaceVerification'

type Panel = 'info' | 'jobs' | 'cancel'

const activePanel = ref<Panel>('info')
const enterprises = ref<StoredEnterpriseRecord[]>([])
const listLoading = ref(false)
const listError = ref('')
const selectedEnterpriseId = ref<number | null>(null)
const cancelTargetId = ref<number | null>(null)

const jobList = ref<JobPosting[]>([])
const jobsLoading = ref(false)
const jobsError = ref('')

const jobsSubView = ref<'list' | 'detail'>('list')
const detailJobId = ref<number | null>(null)
const jobDetail = ref<JobPostingDetail | null>(null)
const detailLoading = ref(false)
const detailError = ref('')
const applicants = ref<JobApplicant[]>([])
const applicantsLoading = ref(false)
const applicantsError = ref('')
const interviewPick = ref<Record<number, string>>({})
const approvingId = ref<number | null>(null)
const approveHint = ref<Record<number, string>>({})

const cancelLoading = ref(false)
const cancelError = ref('')
const cancelSuccess = ref('')

const {
  idNumber,
  faceVerified,
  showFaceModal,
  startError,
  faceLoading,
  faceMessage,
  faceError,
  faceModalHint,
  faceImage,
  cameraLoading,
  videoReady,
  videoRef,
  onStartVerify,
  closeFaceModal,
  onVerifyFace,
  startCamera,
  captureFace,
  retakeFace,
  resetFaceVerification,
} = usePensionFaceVerification({
  faceFileName: 'enterprise-mgmt-cancel-face.jpg',
  passHint: '人脸认证通过，可提交企业注销申请。',
})

void videoRef

const TYPE_LABEL: Record<string, string> = {
  LLC: '有限责任公司',
  LLC_SINGLE: '有限责任公司（自然人独资）',
  JOINT_STOCK: '股份有限公司',
  PARTNERSHIP: '合伙企业',
  SOLE_PROP: '个人独资企业',
}

const selectedEnterprise = computed(() => {
  const id = selectedEnterpriseId.value
  if (id == null) return null
  return enterprises.value.find((e) => e.id === id) ?? null
})

const cancellableEnterprises = computed(() =>
  enterprises.value.filter((e) => e.status !== 'CANCELLED'),
)

function displayName(e: StoredEnterpriseRecord) {
  return e.payload?.enterpriseName?.trim() || `企业 #${e.id}`
}

function typeLabel(code?: string) {
  if (!code) return '—'
  return TYPE_LABEL[code] ?? code
}

function statusLabel(s: string) {
  const map: Record<string, string> = {
    SUBMITTED: '已受理',
    REVIEWING: '审核中',
    APPROVED: '已登记',
    CANCELLED: '已注销',
  }
  return map[s] ?? s
}

function formatTime(iso: string) {
  try {
    const d = new Date(iso)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  } catch {
    return iso
  }
}

function toDatetimeLocalValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** 接口通常要求「本地」ISO-8601（无 Z），如 2026-04-01T14:00:00；勿用 toISOString() 转成 UTC */
function formatInterviewAtForApi(datetimeLocal: string): string {
  const s = datetimeLocal.trim()
  const m = s.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/)
  if (m) {
    const sec = (m[4] ?? '00').padStart(2, '0').slice(0, 2)
    return `${m[1]}T${m[2]}:${m[3]}:${sec}`
  }
  const d = new Date(s)
  if (Number.isNaN(d.getTime())) {
    throw new Error('面试时间无效，请使用日期选择器重新选择')
  }
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

function defaultInterviewSlot(): string {
  const d = new Date()
  d.setDate(d.getDate() + 3)
  d.setHours(10, 0, 0, 0)
  return toDatetimeLocalValue(d)
}

function formatInterviewDisplay(iso?: string | null) {
  if (!iso) return '—'
  return formatTime(iso)
}

function applicantStatusLabel(s: JobApplicantStatus) {
  const map: Record<JobApplicantStatus, string> = {
    PENDING: '待处理',
    APPROVED: '已同意',
    REJECTED: '已拒绝',
  }
  return map[s] ?? s
}

async function openJobDetail(jobId: number) {
  detailJobId.value = jobId
  jobsSubView.value = 'detail'
  jobDetail.value = null
  applicants.value = []
  interviewPick.value = {}
  approveHint.value = {}
  detailError.value = ''
  const eid = selectedEnterpriseId.value
  if (eid == null) return
  detailLoading.value = true
  try {
    jobDetail.value = await fetchJobPostingDetail(eid, jobId)
    await loadApplicants()
  } catch (e) {
    detailError.value = e instanceof Error ? e.message : '加载失败'
  } finally {
    detailLoading.value = false
  }
}

async function loadApplicants() {
  const eid = selectedEnterpriseId.value
  const jid = detailJobId.value
  if (eid == null || jid == null) return
  applicantsLoading.value = true
  applicantsError.value = ''
  try {
    applicants.value = await fetchJobApplicants(eid, jid)
    const pick: Record<number, string> = { ...interviewPick.value }
    applicants.value.forEach((a) => {
      if (a.status === 'PENDING' && pick[a.id] === undefined) {
        pick[a.id] = defaultInterviewSlot()
      }
    })
    interviewPick.value = pick
  } catch (e) {
    applicantsError.value = e instanceof Error ? e.message : '加载失败'
    applicants.value = []
  } finally {
    applicantsLoading.value = false
  }
}

function backToJobList() {
  jobsSubView.value = 'list'
  detailJobId.value = null
  jobDetail.value = null
  applicants.value = []
  detailError.value = ''
  applicantsError.value = ''
}

async function onApproveInterview(applicantId: number) {
  const eid = selectedEnterpriseId.value
  const jid = detailJobId.value
  if (eid == null || jid == null) return
  const raw = interviewPick.value[applicantId]?.trim()
  if (!raw) {
    approveHint.value = { ...approveHint.value, [applicantId]: '请先选择面试时间' }
    return
  }
  approveHint.value = { ...approveHint.value, [applicantId]: '' }
  approvingId.value = applicantId
  try {
    const interviewAt = formatInterviewAtForApi(raw)
    await approveJobApplicantInterview({
      enterpriseId: eid,
      jobPostingId: jid,
      applicantId,
      interviewAt,
    })
    await loadApplicants()
  } catch (e) {
    approveHint.value = {
      ...approveHint.value,
      [applicantId]: e instanceof Error ? e.message : '操作失败',
    }
  } finally {
    approvingId.value = null
  }
}

async function loadEnterprises() {
  listLoading.value = true
  listError.value = ''
  try {
    enterprises.value = await fetchMyEnterprises()
    const first = enterprises.value[0]
    if (first && selectedEnterpriseId.value == null) {
      selectedEnterpriseId.value = first.id
    }
    const firstCancel = cancellableEnterprises.value[0]
    if (firstCancel && cancelTargetId.value == null) {
      cancelTargetId.value = firstCancel.id
    }
  } catch (e) {
    listError.value = e instanceof Error ? e.message : '加载失败'
    enterprises.value = []
  } finally {
    listLoading.value = false
    if (activePanel.value === 'jobs' && enterprises.value.length) void loadJobs()
  }
}

async function loadJobs() {
  const id = selectedEnterpriseId.value
  if (id == null) {
    jobList.value = []
    return
  }
  jobsLoading.value = true
  jobsError.value = ''
  try {
    jobList.value = await fetchEnterpriseJobPostings(id)
  } catch (e) {
    jobsError.value = e instanceof Error ? e.message : '加载岗位失败'
    jobList.value = []
  } finally {
    jobsLoading.value = false
  }
}

function onSelectCancelPanel() {
  activePanel.value = 'cancel'
  resetFaceVerification()
  cancelError.value = ''
  cancelSuccess.value = ''
  const fc = cancellableEnterprises.value[0]
  if (fc && cancelTargetId.value == null) {
    cancelTargetId.value = fc.id
  }
}

function onCancelEnterpriseChange() {
  resetFaceVerification()
  cancelError.value = ''
  cancelSuccess.value = ''
}

watch(selectedEnterpriseId, () => {
  if (activePanel.value !== 'jobs') return
  backToJobList()
  void loadJobs()
})

watch(activePanel, (p) => {
  if (p === 'jobs') void loadJobs()
  if (p !== 'jobs') backToJobList()
})

watch(cancelTargetId, () => {
  resetFaceVerification()
  cancelError.value = ''
  cancelSuccess.value = ''
})

async function onSubmitCancel() {
  if (!faceVerified.value) {
    cancelError.value = '请先完成人脸识别'
    return
  }
  const id = cancelTargetId.value
  if (id == null) {
    cancelError.value = '请选择企业'
    return
  }
  cancelError.value = ''
  cancelSuccess.value = ''
  cancelLoading.value = true
  try {
    await submitEnterpriseCancellation(id)
    cancelSuccess.value = '企业注销已受理（虚拟数据已更新）。'
    resetFaceVerification()
    await loadEnterprises()
    if (selectedEnterpriseId.value && !enterprises.value.some((e) => e.id === selectedEnterpriseId.value)) {
      selectedEnterpriseId.value = enterprises.value[0]?.id ?? null
    }
    if (!cancellableEnterprises.value.some((e) => e.id === cancelTargetId.value)) {
      cancelTargetId.value = cancellableEnterprises.value[0]?.id ?? null
    }
  } catch (e) {
    cancelError.value = e instanceof Error ? e.message : '注销失败'
  } finally {
    cancelLoading.value = false
  }
}

onMounted(() => {
  void loadEnterprises()
})
</script>

<style scoped>
.em-page {
  min-height: 100%;
  background: #f5f6f7;
  padding: 12px 16px 24px;
  box-sizing: border-box;
  overflow-x: hidden;
}
.em-layout {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  min-height: 0;
}
.em-sider {
  flex: 0 0 220px;
  position: sticky;
  top: 0;
  align-self: flex-start;
  max-height: calc(100vh - 120px);
  overflow-y: auto;
  overflow-x: hidden;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  -webkit-app-region: no-drag;
}
.em-menu-item {
  border: 1px solid #eef2f7;
  background: #f8fafc;
  border-radius: 10px;
  padding: 10px 12px;
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  color: #333;
  text-align: left;
  width: 100%;
  box-sizing: border-box;
}
.em-menu-item.active {
  background: #e8f4ff;
  border-color: #b9dcff;
}
.em-menu-icon {
  font-size: 18px;
}
.em-menu-label {
  font-size: 14px;
  font-weight: 600;
}
.em-content {
  flex: 1;
  min-width: 0;
  min-height: 0;
  max-height: calc(100vh - 120px);
  overflow-y: auto;
  overflow-x: hidden;
  -webkit-overflow-scrolling: touch;
  scrollbar-gutter: stable;
}
.card {
  background: #fff;
  border-radius: 12px;
  padding: 14px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}
.card-header {
  border-bottom: 1px solid #eee;
  padding-bottom: 10px;
  margin-bottom: 12px;
}
.card-title {
  font-size: 16px;
  font-weight: 600;
  color: #333;
}
.tip {
  margin: 0 0 12px;
  font-size: 12px;
  color: #64748b;
  line-height: 1.6;
}
.tip.small {
  margin-top: 8px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 12px;
}
.label {
  font-size: 12px;
  color: #666;
}
.input {
  border: 1px solid #e5e5e5;
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 14px;
}
.kv-list {
  display: grid;
  gap: 8px;
}
.kv {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 14px;
  color: #444;
}
.kv.full {
  flex-direction: column;
  align-items: flex-start;
}
.kv span {
  color: #64748b;
  flex-shrink: 0;
}
.kv strong {
  text-align: right;
  font-weight: 600;
  color: #111;
}
.kv.full strong {
  text-align: left;
}
.kv strong.wrap {
  white-space: pre-wrap;
  line-height: 1.5;
}
.kv strong.danger {
  color: #b91c1c;
}
.job-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.job-item {
  border: 1px solid #eef2f7;
  border-radius: 10px;
  padding: 10px 12px;
  background: #fafbfc;
}
.job-item-click {
  width: 100%;
  text-align: left;
  cursor: pointer;
  font: inherit;
  color: inherit;
  transition: border-color 0.15s, background 0.15s;
}
.job-item-click:hover {
  border-color: #93c5fd;
  background: #f0f7ff;
}
.job-title-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
}
.job-title {
  font-size: 14px;
  font-weight: 600;
  color: #111;
}
.job-chev {
  font-size: 12px;
  color: #2563eb;
  flex-shrink: 0;
}
.job-meta {
  margin-top: 4px;
  font-size: 12px;
  color: #64748b;
}
.card-header-row {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}
.back-link {
  border: none;
  background: none;
  padding: 0;
  font-size: 13px;
  color: #2563eb;
  cursor: pointer;
  font-weight: 600;
}
.back-link:hover {
  text-decoration: underline;
}
.job-detail-block {
  margin-bottom: 16px;
}
.jd-title {
  margin: 0 0 6px;
  font-size: 17px;
  color: #111;
}
.jd-meta {
  margin: 0 0 10px;
  font-size: 12px;
  color: #64748b;
}
.jd-desc {
  margin: 0 0 12px;
  font-size: 14px;
  line-height: 1.65;
  color: #374151;
}
.jd-req-title {
  font-size: 13px;
  font-weight: 600;
  color: #334155;
  margin-bottom: 6px;
}
.jd-req ul {
  margin: 0;
  padding-left: 18px;
  color: #475569;
  font-size: 13px;
  line-height: 1.6;
}
.section-title {
  margin: 0 0 6px;
  font-size: 15px;
  color: #111;
}
.tip.tight {
  margin-bottom: 10px;
}
.applicant-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.applicant-card {
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  padding: 12px;
  background: #fafbfc;
}
.applicant-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.applicant-name {
  font-size: 15px;
  color: #111;
}
.applicant-badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 999px;
  font-weight: 600;
}
.applicant-badge.st-PENDING {
  background: #fef3c7;
  color: #b45309;
}
.applicant-badge.st-APPROVED {
  background: #d1fae5;
  color: #047857;
}
.applicant-badge.st-REJECTED {
  background: #fee2e2;
  color: #b91c1c;
}
.applicant-meta {
  margin-top: 6px;
  font-size: 12px;
  color: #64748b;
}
.applicant-actions {
  margin-top: 10px;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: flex-end;
}
.inline-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 200px;
}
.input-dt {
  max-width: 280px;
}
.btn-approve {
  padding: 8px 14px;
  border: none;
  border-radius: 8px;
  background: #059669;
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
.btn-approve:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}
.inline-hint {
  margin-top: 6px;
  font-size: 12px;
  color: #b91c1c;
}
.interview-done {
  margin-top: 10px;
  font-size: 13px;
  color: #047857;
}
.step {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed #e5e7eb;
}
.step-h {
  margin: 0 0 8px;
  font-size: 14px;
  color: #334155;
}
.actions {
  margin-top: 10px;
}
.primary-btn {
  width: 100%;
  padding: 10px;
  border: none;
  border-radius: 10px;
  background: #2563eb;
  color: #fff;
  font-size: 14px;
  cursor: pointer;
}
.primary-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}
.primary-btn.danger {
  background: #b91c1c;
}
.primary-btn.danger:disabled {
  opacity: 0.65;
}
.hint {
  margin-top: 8px;
  color: #0f766e;
  background: rgba(20, 184, 166, 0.08);
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 13px;
}
.step-error-banner {
  margin-top: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid rgba(220, 38, 38, 0.35);
  background: rgba(254, 242, 242, 0.95);
  color: #b91c1c;
  font-size: 13px;
  line-height: 1.5;
  font-weight: 600;
}
.error-banner {
  margin-top: 8px;
  background: rgba(220, 38, 38, 0.08);
  color: #b91c1c;
  padding: 8px 10px;
  border-radius: 8px;
  font-size: 13px;
}
.empty {
  text-align: center;
  color: #999;
  padding: 20px 0;
}

.ahq-modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100000;
  padding: 16px;
  box-sizing: border-box;
}
.ahq-modal {
  width: min(420px, 100%);
  max-height: min(90vh, 640px);
  overflow: auto;
  background: #fff;
  border-radius: 14px;
  box-shadow: 0 18px 60px rgba(0, 0, 0, 0.25);
  padding: 16px 16px 14px;
  -webkit-app-region: no-drag;
}
.ahq-modal-title {
  font-size: 16px;
  font-weight: 800;
  color: #333;
}
.ahq-modal-desc {
  margin-top: 6px;
  font-size: 13px;
  color: #666;
  line-height: 1.5;
}
.ahq-modal-field {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ahq-modal-label {
  font-size: 13px;
  color: #666;
}
.ahq-modal-input {
  height: 36px;
  border: 1px solid #ddd;
  border-radius: 10px;
  padding: 0 10px;
  font-size: 14px;
  box-sizing: border-box;
  width: 100%;
  background: #f9fafb;
  color: #333;
}
.ahq-modal-actions {
  margin-top: 14px;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.ahq-btn {
  border: none;
  border-radius: 10px;
  padding: 8px 14px;
  font-size: 13px;
  cursor: pointer;
}
.ahq-btn-ghost {
  background: #f3f4f6;
  color: #333;
}
.ahq-btn-primary {
  background: #1989fa;
  color: #fff;
}
.ahq-modal-hint {
  margin-top: 10px;
  font-size: 13px;
  color: #b45309;
  line-height: 1.45;
}
.ahq-error-banner {
  margin-bottom: 8px;
  padding: 8px 10px;
  border-radius: 10px;
  background: rgba(238, 10, 36, 0.08);
  color: #ee0a24;
  font-size: 13px;
}
.ahq-face-box {
  margin-top: 10px;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  padding: 10px;
  background: #fafafa;
}
.ahq-face-preview {
  width: 100%;
  aspect-ratio: 4 / 3;
  object-fit: cover;
  border-radius: 8px;
  background: #e5e7eb;
}
.ahq-face-actions {
  margin-top: 8px;
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.ahq-face-btn {
  border: 1px solid #d1d5db;
  border-radius: 8px;
  background: #fff;
  color: #333;
  padding: 6px 10px;
  font-size: 12px;
  cursor: pointer;
}
.ahq-face-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

@media (max-width: 720px) {
  .em-layout {
    flex-direction: column;
  }
  .em-sider {
    flex: none;
    width: 100%;
    flex-direction: row;
    flex-wrap: wrap;
    position: static;
    max-height: none;
    overflow: visible;
  }
  .em-menu-item {
    flex: 1;
    min-width: 100px;
    justify-content: center;
  }
  .em-content {
    max-height: none;
    overflow: visible;
  }
}
</style>
