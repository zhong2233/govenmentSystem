<template>
  <div class="tlc-page">
    <div v-if="pageLoading" class="tlc-loading">加载中…</div>

    <template v-else-if="certRecord">
      <section class="tlc-card tlc-result">
        <div class="tlc-card-head">
          <span class="tlc-card-title">人才等级认证</span>
          <span class="tlc-badge-ok">已认证</span>
        </div>
        <p class="tlc-result-lead">
          您已完成人才等级认证。本结果将用于后续与用人单位、营商招聘等业务的联动核验（仿真）。
        </p>
        <dl class="tlc-dl">
          <div class="tlc-dl-row">
            <dt>认证编号</dt>
            <dd>{{ certRecord.certificateNo }}</dd>
          </div>
          <div class="tlc-dl-row">
            <dt>认证时间</dt>
            <dd>{{ formatTime(certRecord.certifiedAt) }}</dd>
          </div>
          <div class="tlc-dl-row">
            <dt>最高学历</dt>
            <dd>{{ certRecord.highestEducationLabel }}</dd>
          </div>
          <div class="tlc-dl-row">
            <dt>学信网学籍认证材料</dt>
            <dd class="tlc-muted">
              已归档 · {{ certRecord.xuexinFileName }}
              <a
                v-if="xuexinMaterialHref"
                class="tlc-material-link"
                :href="xuexinMaterialHref"
                target="_blank"
                rel="noopener noreferrer"
              >下载 / 查看</a>
            </dd>
          </div>
        </dl>
        <p class="tlc-tip">同一账号仅允许认证一次，如需变更请联系人工服务（演示环境未开放）。</p>
      </section>
    </template>

    <template v-else>
      <section class="tlc-card">
        <div class="tlc-card-head">
          <span class="tlc-card-title">人才等级认证</span>
        </div>

        <div class="tlc-step">
          <h4 class="tlc-step-title">步骤 1：身份核验（身份证 + 人脸识别）</h4>
          <label class="tlc-field">
            <span class="tlc-label">身份证号</span>
            <input v-model="idNumber" class="tlc-input" type="text" maxlength="18" autocomplete="off" />
          </label>
          <div v-if="startError" class="tlc-banner-err" role="alert">{{ startError }}</div>
          <p class="tlc-tip">
            与保障性住房资格认证一致：校验为本人后进入人脸识别，比对需返回 PASS（复用养老资格人脸比对通道）。
          </p>
          <div class="tlc-actions">
            <button class="tlc-btn-primary" type="button" :disabled="faceVerified" @click="onStartVerify">
              {{ faceVerified ? '已完成人脸认证' : '开始人脸认证' }}
            </button>
          </div>
          <p v-if="faceMessage" class="tlc-hint">{{ faceMessage }}</p>
        </div>

        <div class="tlc-step">
          <h4 class="tlc-step-title">步骤 2：学历与学信网材料</h4>
          <label class="tlc-field">
            <span class="tlc-label">最高学历 <span class="tlc-req">*</span></span>
            <select v-model="highestEducation" class="tlc-input" :disabled="!faceVerified || submitLoading">
              <option value="" disabled>请选择</option>
              <option v-for="opt in educationOptions" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </option>
            </select>
          </label>
          <label class="tlc-field">
            <span class="tlc-label">学信网学籍在线验证报告（PDF）<span class="tlc-req">*</span></span>
            <input
              class="tlc-file"
              type="file"
              accept=".pdf,application/pdf"
              :disabled="!faceVerified || submitLoading"
              @change="onPdfChange"
            />
          </label>
          <p v-if="pdfFileName" class="tlc-file-name">已选择：{{ pdfFileName }}</p>
          <p class="tlc-tip">
            请上传学信网下载的 PDF 验证报告。提交后由后端归档（仿真环境将直接通过认证，便于与营商工商招聘联动演示）。
          </p>
          <div class="tlc-actions">
            <button
              class="tlc-btn-primary"
              type="button"
              :disabled="!canSubmit"
              @click="onSubmit"
            >
              {{ submitLoading ? '提交中…' : '提交认证' }}
            </button>
          </div>
          <p v-if="submitError" class="tlc-err">{{ submitError }}</p>
          <p v-if="submitSuccess" class="tlc-hint">{{ submitSuccess }}</p>
        </div>
      </section>
    </template>

    <Teleport to="body">
      <div v-if="showFaceModal" class="tlc-mask" @click.self="closeFaceModal">
        <div class="tlc-modal">
          <div class="tlc-modal-title">人才等级认证（人脸识别）</div>
          <div class="tlc-modal-desc">请对准摄像头拍摄人脸，并确认身份证号后发起比对。</div>
          <div class="tlc-modal-field">
            <label class="tlc-modal-label">身份证号</label>
            <input :value="idNumber" class="tlc-modal-input" readonly tabindex="-1" />
          </div>
          <div class="tlc-face-box">
            <div v-if="faceError" class="tlc-face-err">{{ faceError }}</div>
            <video
              v-if="!faceImage"
              ref="videoRef"
              class="tlc-face-preview"
              autoplay
              muted
              playsinline
            />
            <img v-else :src="faceImage" alt="人脸预览" class="tlc-face-preview" />
            <div class="tlc-face-actions">
              <button type="button" class="tlc-face-btn" :disabled="cameraLoading" @click="startCamera">
                {{ cameraLoading ? '摄像头中…' : '开启摄像头' }}
              </button>
              <button
                type="button"
                class="tlc-face-btn"
                :disabled="!videoReady || cameraLoading || !!faceImage"
                @click="captureFace"
              >
                拍照录入
              </button>
              <button v-if="faceImage" type="button" class="tlc-face-btn" @click="retakeFace">重拍</button>
            </div>
          </div>
          <div class="tlc-modal-actions">
            <button type="button" class="tlc-btn-ghost" @click="closeFaceModal">取消</button>
            <button
              type="button"
              class="tlc-btn-blue"
              :disabled="faceLoading || !faceImage || !idNumber.trim()"
              @click="onVerifyFace"
            >
              {{ faceLoading ? '认证中…' : '确认认证' }}
            </button>
          </div>
          <p v-if="faceModalHint" class="tlc-modal-hint">{{ faceModalHint }}</p>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { HIGHEST_EDUCATION_OPTIONS } from '@/constants/employmentTalent'
import type { HighestEducationCode } from '@/constants/employmentTalent'
import {
  fetchTalentLevelCertification,
  submitTalentLevelCertification,
  type TalentLevelCertificationRecord,
} from '@/api/employmentTalent'
import { getApiBaseUrl } from '@/api/client'
import { usePensionFaceVerification } from '@/composables/usePensionFaceVerification'

const educationOptions = HIGHEST_EDUCATION_OPTIONS

const pageLoading = ref(true)
const certRecord = ref<TalentLevelCertificationRecord | null>(null)

/** 后端返回的 PDF 地址可能是相对路径，补全为可点击链接 */
const xuexinMaterialHref = computed(() => {
  const url = certRecord.value?.xuexinVerifyFileUrl?.trim()
  if (!url) return ''
  if (/^https?:\/\//i.test(url)) return url
  const base = getApiBaseUrl().replace(/\/$/, '')
  const path = url.startsWith('/') ? url : `/${url}`
  return base ? `${base}${path}` : path
})

const highestEducation = ref<HighestEducationCode | ''>('')
const pdfFile = ref<File | null>(null)
const pdfFileName = ref('')

const submitLoading = ref(false)
const submitError = ref('')
const submitSuccess = ref('')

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
} = usePensionFaceVerification({
  faceFileName: 'talent-level-face.jpg',
  passHint: '人脸认证通过，请继续填写学历并上传学信网 PDF。',
})

void videoRef

const canSubmit = computed(() => {
  return (
    faceVerified.value &&
    !!highestEducation.value &&
    !!pdfFile.value &&
    !submitLoading.value
  )
})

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

function onPdfChange(ev: Event) {
  submitError.value = ''
  const input = ev.target as HTMLInputElement
  const f = input.files?.[0]
  if (!f) {
    pdfFile.value = null
    pdfFileName.value = ''
    return
  }
  const okType = f.type === 'application/pdf' || /\.pdf$/i.test(f.name)
  if (!okType) {
    submitError.value = '请上传 PDF 格式的学信网验证报告'
    pdfFile.value = null
    pdfFileName.value = ''
    input.value = ''
    return
  }
  const max = 10 * 1024 * 1024
  if (f.size > max) {
    submitError.value = '文件大小不能超过 10MB'
    pdfFile.value = null
    pdfFileName.value = ''
    input.value = ''
    return
  }
  pdfFile.value = f
  pdfFileName.value = f.name
}

async function loadStatus() {
  pageLoading.value = true
  try {
    certRecord.value = await fetchTalentLevelCertification()
  } catch {
    certRecord.value = null
  } finally {
    pageLoading.value = false
  }
}

async function onSubmit() {
  submitError.value = ''
  submitSuccess.value = ''
  if (!faceVerified.value) {
    submitError.value = '请先完成人脸认证'
    return
  }
  if (!highestEducation.value) {
    submitError.value = '请选择最高学历'
    return
  }
  const f = pdfFile.value
  if (!f) {
    submitError.value = '请上传学信网 PDF 验证报告'
    return
  }
  submitLoading.value = true
  try {
    const record = await submitTalentLevelCertification({
      highestEducation: highestEducation.value,
      xuexinPdf: f,
    })
    certRecord.value = record
    submitSuccess.value = ''
  } catch (e) {
    submitError.value = e instanceof Error ? e.message : '提交失败'
  } finally {
    submitLoading.value = false
  }
}

onMounted(() => {
  void loadStatus()
})
</script>

<style scoped>
.tlc-page {
  height: 100%;
  min-height: 100%;
  background: #f5f6f7;
  padding: 12px 16px 24px;
  box-sizing: border-box;
  overflow: auto;
}

.tlc-loading {
  text-align: center;
  color: #64748b;
  padding: 32px 0;
  font-size: 14px;
}

.tlc-card {
  background: #fff;
  border-radius: 12px;
  padding: 16px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  max-width: 640px;
  margin: 0 auto;
}

.tlc-card-head {
  display: flex;
  align-items: center;
  gap: 10px;
  border-bottom: 1px solid #eee;
  padding-bottom: 12px;
  margin-bottom: 14px;
}

.tlc-card-title {
  font-size: 17px;
  font-weight: 600;
  color: #1e293b;
}

.tlc-badge-ok {
  font-size: 12px;
  font-weight: 600;
  color: #047857;
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  padding: 2px 10px;
  border-radius: 999px;
}

.tlc-result-lead {
  margin: 0 0 14px;
  font-size: 13px;
  color: #64748b;
  line-height: 1.6;
}

.tlc-dl {
  margin: 0;
}

.tlc-dl-row {
  display: grid;
  grid-template-columns: 140px 1fr;
  gap: 8px;
  padding: 10px 0;
  border-bottom: 1px solid #f1f5f9;
  font-size: 14px;
}

.tlc-dl-row:last-child {
  border-bottom: none;
}

.tlc-dl dt {
  margin: 0;
  color: #64748b;
  font-weight: 500;
}

.tlc-dl dd {
  margin: 0;
  color: #0f172a;
  word-break: break-all;
}

.tlc-muted {
  color: #475569 !important;
}

.tlc-material-link {
  margin-left: 8px;
  font-size: 13px;
  color: #2563eb;
  text-decoration: none;
}

.tlc-material-link:hover {
  text-decoration: underline;
}

.tlc-step {
  padding: 8px 0 14px;
  border-bottom: 1px dashed #e5e7eb;
  margin-bottom: 12px;
}

.tlc-step:last-of-type {
  border-bottom: none;
  margin-bottom: 0;
}

.tlc-step-title {
  margin: 0 0 10px;
  font-size: 14px;
  color: #334155;
  font-weight: 600;
}

.tlc-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.tlc-label {
  font-size: 12px;
  color: #64748b;
}

.tlc-req {
  color: #dc2626;
}

.tlc-input {
  border: 1px solid #e5e5e5;
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 14px;
  color: #0f172a;
  background: #fff;
}

.tlc-input:disabled {
  background: #f8fafc;
  color: #94a3b8;
}

.tlc-file {
  font-size: 13px;
  color: #334155;
}

.tlc-file-name {
  margin: 6px 0 0;
  font-size: 13px;
  color: #0f766e;
}

.tlc-actions {
  margin-top: 12px;
}

.tlc-btn-primary {
  width: 100%;
  padding: 11px;
  border: none;
  border-radius: 10px;
  background: #2563eb;
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
}

.tlc-btn-primary:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.tlc-tip {
  margin: 10px 0 0;
  color: #64748b;
  font-size: 12px;
  line-height: 1.65;
}

.tlc-hint {
  margin-top: 10px;
  color: #0f766e;
  background: rgba(20, 184, 166, 0.08);
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 13px;
}

.tlc-err {
  margin-top: 10px;
  color: #b91c1c;
  background: rgba(220, 38, 38, 0.08);
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 13px;
}

.tlc-banner-err {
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

/* Modal */
.tlc-mask {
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

.tlc-modal {
  width: min(420px, 100%);
  max-height: min(90vh, 640px);
  overflow: auto;
  background: #fff;
  border-radius: 14px;
  box-shadow: 0 18px 60px rgba(0, 0, 0, 0.25);
  padding: 16px;
}

.tlc-modal-title {
  font-size: 16px;
  font-weight: 800;
  color: #0f172a;
}

.tlc-modal-desc {
  margin-top: 6px;
  font-size: 13px;
  color: #64748b;
  line-height: 1.5;
}

.tlc-modal-field {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.tlc-modal-label {
  font-size: 13px;
  color: #64748b;
}

.tlc-modal-input {
  height: 38px;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 0 10px;
  font-size: 14px;
  width: 100%;
  box-sizing: border-box;
  background: #f8fafc;
  color: #0f172a;
}

.tlc-face-box {
  margin-top: 10px;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  padding: 10px;
  background: #fafafa;
}

.tlc-face-err {
  margin-bottom: 8px;
  padding: 8px 10px;
  border-radius: 10px;
  background: rgba(238, 10, 36, 0.08);
  color: #e11d48;
  font-size: 13px;
}

.tlc-face-preview {
  width: 100%;
  aspect-ratio: 4 / 3;
  object-fit: cover;
  border-radius: 8px;
  background: #e5e7eb;
}

.tlc-face-actions {
  margin-top: 8px;
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.tlc-face-btn {
  border: 1px solid #d1d5db;
  border-radius: 8px;
  background: #fff;
  color: #334155;
  padding: 6px 10px;
  font-size: 12px;
  cursor: pointer;
}

.tlc-face-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.tlc-modal-actions {
  margin-top: 14px;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.tlc-btn-ghost {
  border: none;
  border-radius: 10px;
  padding: 8px 14px;
  font-size: 13px;
  cursor: pointer;
  background: #f1f5f9;
  color: #334155;
}

.tlc-btn-blue {
  border: none;
  border-radius: 10px;
  padding: 8px 14px;
  font-size: 13px;
  cursor: pointer;
  background: #1989fa;
  color: #fff;
}

.tlc-btn-blue:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.tlc-modal-hint {
  margin-top: 10px;
  font-size: 13px;
  color: #b45309;
  line-height: 1.45;
}
</style>
