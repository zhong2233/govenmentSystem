<template>
  <div class="biz-page">
    <main class="biz-content">
      <section v-if="!submittedResult" class="card">
        <div class="card-header">
          <span class="card-title">企业设立登记（一网通办）</span>
        </div>

        <div class="step">
          <h4 class="step-title">步骤 1：身份核验（校验身份证 + 人脸识别）</h4>
          <label class="field">
            <span class="label">身份证号</span>
            <input v-model="idNumber" class="input" type="text" maxlength="18" autocomplete="off" />
          </label>
          <div v-if="startError" class="step-error-banner" role="alert">
            {{ startError }}
          </div>
          <p class="tip">
            先校验身份证号是否为当前登录人本人，校验通过后再进入人脸识别（套用养老资格认证人脸比对模块，需通过：PASS）。
          </p>
          <div class="actions step-actions">
            <button class="primary-btn" type="button" :disabled="faceVerified" @click="onStartVerify">
              {{ faceVerified ? '已完成认证' : '开始认证' }}
            </button>
          </div>
          <p v-if="faceMessage" class="hint">{{ faceMessage }}</p>
        </div>

        <div class="step step-form">
          <h4 class="step-title">步骤 2：填写企业设立信息</h4>
          <p class="tip">
            请如实填写拟设立企业信息。法定代表人身份证须与步骤 1 认证一致。提交后生成受理编号，审核结果可在后续「办件进度」中查询（接口联调后生效）。
          </p>

        <h4 class="subhead">基本信息</h4>
        <div class="form-grid">
          <label class="field full">
            <span class="label">拟设立企业名称 <span class="req">*</span></span>
            <input
              v-model="form.enterpriseName"
              class="input"
              type="text"
              maxlength="120"
              placeholder="例如：某某市科技有限公司"
            />
          </label>
          <label class="field">
            <span class="label">企业类型 <span class="req">*</span></span>
            <select v-model="form.enterpriseType" class="input">
              <option value="">请选择</option>
              <option value="LLC">有限责任公司</option>
              <option value="LLC_SINGLE">有限责任公司（自然人独资）</option>
              <option value="JOINT_STOCK">股份有限公司</option>
              <option value="PARTNERSHIP">合伙企业</option>
              <option value="SOLE_PROP">个人独资企业</option>
            </select>
          </label>
          <label class="field">
            <span class="label">注册资本（万元）<span class="req">*</span></span>
            <input
              v-model="form.registeredCapitalWan"
              class="input"
              type="number"
              min="0"
              step="0.01"
              placeholder="0.00"
            />
          </label>
          <label class="field full">
            <span class="label">住所（注册地址）<span class="req">*</span></span>
            <input
              v-model="form.registeredAddress"
              class="input"
              type="text"
              maxlength="200"
              placeholder="省市区街道门牌号"
            />
          </label>
          <label class="field full">
            <span class="label">经营范围 <span class="req">*</span></span>
            <textarea
              v-model="form.businessScope"
              class="input textarea"
              rows="4"
              maxlength="2000"
              placeholder="参照《国民经济行业分类》规范表述，可含一般项目与许可项目"
            />
          </label>
        </div>

        <h4 class="subhead">法定代表人</h4>
        <div class="form-grid">
          <label class="field">
            <span class="label">姓名 <span class="req">*</span></span>
            <input
              v-model="form.legalRepresentativeName"
              class="input"
              type="text"
              maxlength="40"
            />
          </label>
          <label class="field">
            <span class="label">身份证号码 <span class="req">*</span></span>
            <input
              v-model="form.legalRepresentativeIdNumber"
              class="input"
              type="text"
              maxlength="18"
              placeholder="完成步骤 1 后自动带出"
              :readonly="faceVerified"
            />
          </label>
        </div>
        <p v-if="faceVerified" class="id-bound-tip">已与步骤 1 身份核验绑定，如需修改请先关闭页面重新办理。</p>

        <h4 class="subhead">联系信息</h4>
        <div class="form-grid">
          <label class="field">
            <span class="label">联系电话 <span class="req">*</span></span>
            <input
              v-model="form.contactPhone"
              class="input"
              type="tel"
              maxlength="20"
              placeholder="11 位手机号"
            />
          </label>
          <label class="field">
            <span class="label">电子邮箱</span>
            <input
              v-model="form.contactEmail"
              class="input"
              type="email"
              maxlength="80"
              placeholder="选填"
            />
          </label>
        </div>

        <p v-if="formError" class="error-banner">{{ formError }}</p>
        <div class="actions">
          <button
            class="primary-btn"
            type="button"
            :disabled="submitting || !faceVerified"
            @click="onSubmit"
          >
            {{ submitting ? '提交中…' : '提交登记申请' }}
          </button>
        </div>
        </div>
      </section>

      <section v-else class="card success-card">
        <div class="success-icon">✓</div>
        <h3 class="success-title">申请已提交</h3>
        <p class="success-meta">
          受理编号：<strong>{{ submittedResult.applicationNo }}</strong>
        </p>
        <p class="success-meta muted">
          提交时间：{{ formatTime(submittedResult.submittedAt) }} · 状态：{{
            statusLabel(submittedResult.status)
          }}
        </p>
        <p class="tip">
          请妥善保存受理编号。工作人员将在法定时限内完成审查，您也可返回办事大厅办理其他业务。
        </p>
        <div class="actions row">
          <button class="ghost-btn" type="button" @click="goHall">返回办事大厅</button>
          <button class="primary-btn inline" type="button" @click="resetForm">再报一笔</button>
        </div>
      </section>
    </main>

    <!-- Teleport：与保障性住房资格认证相同，避免被页面 overflow / 层级裁剪 -->
    <Teleport to="body">
      <div v-if="showFaceModal" class="ahq-modal-mask" @click.self="closeFaceModal">
        <div class="ahq-modal">
          <div class="ahq-modal-title">企业设立登记（人脸识别）</div>
          <div class="ahq-modal-desc">请对准摄像头拍摄人脸，并确认身份证号后发起比对。</div>
          <div class="ahq-modal-field">
            <label class="ahq-modal-label">身份证号</label>
            <input :value="idNumber" class="ahq-modal-input" placeholder="请输入身份证号" readonly tabindex="-1" />
          </div>
          <div class="ahq-face-box">
            <div v-if="faceError" class="ahq-error-banner">
              {{ faceError }}
            </div>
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
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  submitEnterpriseRegistration,
  type EnterpriseRegistrationResult,
} from '@/api/business'
import { usePensionFaceVerification } from '@/composables/usePensionFaceVerification'

const router = useRouter()

const form = reactive({
  enterpriseName: '',
  enterpriseType: '',
  registeredCapitalWan: '',
  businessScope: '',
  registeredAddress: '',
  legalRepresentativeName: '',
  legalRepresentativeIdNumber: '',
  contactPhone: '',
  contactEmail: '',
})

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
  normalizeIdNumber,
  onStartVerify,
  closeFaceModal,
  onVerifyFace,
  startCamera,
  captureFace,
  retakeFace,
  resetFaceVerification,
} = usePensionFaceVerification({
  faceFileName: 'enterprise-reg-face.jpg',
  passHint: '人脸认证通过，可继续填写企业设立信息。',
  onPass: (normalizedId) => {
    form.legalRepresentativeIdNumber = normalizedId
  },
})

const submitting = ref(false)
const formError = ref('')
const submittedResult = ref<EnterpriseRegistrationResult | null>(null)

void videoRef

function validate(): string {
  if (!faceVerified.value) return '请先完成步骤 1 身份核验（人脸识别）'
  if (!form.enterpriseName.trim()) return '请填写拟设立企业名称'
  if (!form.enterpriseType) return '请选择企业类型'
  const cap = Number(form.registeredCapitalWan)
  if (form.registeredCapitalWan === '' || Number.isNaN(cap) || cap < 0) return '请填写合法的注册资本'
  if (!form.registeredAddress.trim()) return '请填写住所（注册地址）'
  if (!form.businessScope.trim()) return '请填写经营范围'
  if (!form.legalRepresentativeName.trim()) return '请填写法定代表人姓名'
  const id = form.legalRepresentativeIdNumber.trim()
  if (!id) return '请填写法定代表人身份证号码'
  if (!/^\d{17}[\dXx]$/.test(id) && !/^\d{15}$/.test(id)) return '身份证号码须为 15 位或 18 位合法格式'
  if (normalizeIdNumber(id) !== normalizeIdNumber(idNumber.value)) {
    return '法定代表人身份证须与步骤 1 认证身份证号一致'
  }
  const phone = form.contactPhone.trim()
  if (!phone) return '请填写联系电话'
  if (!/^1\d{10}$/.test(phone) && !/^0\d{2,3}-?\d{7,8}$/.test(phone)) {
    return '联系电话格式不正确（支持手机号或带区号固话）'
  }
  const em = form.contactEmail.trim()
  if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return '电子邮箱格式不正确'
  return ''
}

async function onSubmit() {
  formError.value = ''
  const err = validate()
  if (err) {
    formError.value = err
    return
  }
  submitting.value = true
  try {
    const res = await submitEnterpriseRegistration({
      enterpriseName: form.enterpriseName.trim(),
      enterpriseType: form.enterpriseType,
      registeredCapitalWan: String(Number(form.registeredCapitalWan).toFixed(2)),
      businessScope: form.businessScope.trim(),
      registeredAddress: form.registeredAddress.trim(),
      legalRepresentativeName: form.legalRepresentativeName.trim(),
      legalRepresentativeIdNumber: form.legalRepresentativeIdNumber.trim().toUpperCase(),
      contactPhone: form.contactPhone.trim(),
      contactEmail: form.contactEmail.trim() || undefined,
    })
    submittedResult.value = res
  } catch (e) {
    formError.value = e instanceof Error ? e.message : '提交失败'
  } finally {
    submitting.value = false
  }
}

function formatTime(iso: string) {
  try {
    const d = new Date(iso)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  } catch {
    return iso
  }
}

function statusLabel(s: string) {
  const map: Record<string, string> = {
    SUBMITTED: '已受理',
    REVIEWING: '审核中',
    APPROVED: '已通过',
    REJECTED: '未通过',
  }
  return map[s] || s
}

function goHall() {
  router.push('/service-hall')
}

function resetForm() {
  submittedResult.value = null
  resetFaceVerification()
  form.enterpriseName = ''
  form.enterpriseType = ''
  form.registeredCapitalWan = ''
  form.businessScope = ''
  form.registeredAddress = ''
  form.legalRepresentativeName = ''
  form.legalRepresentativeIdNumber = ''
  form.contactPhone = ''
  form.contactEmail = ''
  formError.value = ''
}
</script>

<style scoped>
.biz-page {
  min-height: 100%;
  background: #f5f6f7;
  padding: 12px 16px 28px;
  box-sizing: border-box;
  overflow-x: hidden;
}
.biz-content {
  max-width: 720px;
  margin: 0 auto;
}
.card {
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  padding: 14px;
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
  color: #666;
  line-height: 1.5;
}
.step {
  padding: 8px 0 12px;
  border-bottom: 1px dashed #e5e7eb;
  margin-bottom: 10px;
}
.step-form {
  border-bottom: none;
  margin-bottom: 0;
  padding-bottom: 0;
}
.step-title {
  margin: 0 0 8px;
  font-size: 14px;
  color: #334155;
}
.step-actions .primary-btn {
  width: 100%;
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
.hint {
  margin-top: 8px;
  color: #0f766e;
  background: rgba(20, 184, 166, 0.08);
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 13px;
}
.id-bound-tip {
  margin: 6px 0 0;
  font-size: 12px;
  color: #64748b;
  line-height: 1.5;
}
.subhead {
  margin: 16px 0 10px;
  font-size: 13px;
  font-weight: 600;
  color: #444;
}
.step-form .subhead:first-of-type {
  margin-top: 0;
}
.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px 12px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.field.full {
  grid-column: 1 / -1;
}
.label {
  font-size: 12px;
  color: #666;
}
.req {
  color: #dc2626;
}
.input {
  border: 1px solid #e5e5e5;
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 14px;
}
.textarea {
  resize: vertical;
  min-height: 88px;
  font-family: inherit;
}
.actions {
  margin-top: 16px;
}
.actions.row {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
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
.primary-btn.inline {
  width: auto;
  flex: 1;
  min-width: 120px;
}
.ghost-btn {
  flex: 1;
  min-width: 120px;
  padding: 10px;
  border: 1px solid #d1d5db;
  border-radius: 10px;
  background: #fff;
  color: #374151;
  font-size: 14px;
  cursor: pointer;
}
.error-banner {
  margin-top: 8px;
  background: rgba(220, 38, 38, 0.08);
  color: #b91c1c;
  padding: 8px 10px;
  border-radius: 8px;
  font-size: 13px;
}
.success-card {
  text-align: center;
  padding: 28px 16px;
}
.success-icon {
  width: 56px;
  height: 56px;
  margin: 0 auto 12px;
  border-radius: 50%;
  background: rgba(34, 197, 94, 0.15);
  color: #15803d;
  font-size: 28px;
  line-height: 56px;
  font-weight: 700;
}
.success-title {
  margin: 0 0 12px;
  font-size: 18px;
  color: #111;
}
.success-meta {
  margin: 6px 0;
  font-size: 14px;
  color: #333;
}
.success-meta.muted {
  color: #666;
  font-size: 13px;
}
.success-meta strong {
  color: #2563eb;
  letter-spacing: 0.02em;
}

/* Teleport 人脸识别弹窗：与 AffordableHousingQualification 相同类名与样式 */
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
  .form-grid {
    grid-template-columns: 1fr;
  }
}
</style>
