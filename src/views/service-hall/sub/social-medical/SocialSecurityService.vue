<template>
  <div class="ss-page">
    <div class="ss-layout">
      <!-- 左侧侧边栏 -->
      <aside class="ss-sider">
        <button
          v-for="item in menus"
          :key="item.key"
          type="button"
          class="menu-item"
          :class="{ active: activeKey === item.key }"
          @click="activeKey = item.key"
        >
          <span class="menu-icon">{{ item.icon }}</span>
          <span class="menu-label">{{ item.label }}</span>
        </button>
      </aside>

      <!-- 右侧内容区 -->
      <main class="ss-content">
        <section v-if="activeKey === 'pay'" class="card">
          <div class="card-header">
            <span class="card-title">社保缴纳</span>
            <span class="card-sub">请选择缴纳类型</span>
          </div>

          <div class="option-grid">
            <div class="option-card">
              <div class="opt-title">城乡居民社保</div>
              <div class="opt-desc">面向城乡居民参保缴费（占位）</div>
              <button class="opt-btn" type="button">进入</button>
            </div>

            <div class="option-card">
              <div class="opt-title">灵活就业人员社保</div>
              <div class="opt-desc">面向灵活就业人员参保缴费（占位）</div>
              <button class="opt-btn" type="button">进入</button>
            </div>
          </div>

          <div class="tip">
            当前为界面布局示例，后续接入后端接口后完善缴费流程。
          </div>
        </section>

        <section v-else-if="activeKey === 'card'" class="card">
          <div class="card-header">
            <span class="card-title">电子社保卡申办</span>
            <span class="card-sub">在线申领电子社保卡</span>
          </div>

          <div class="entity-card-panel">
            <div class="entity-card-panel-title">实体社保卡号</div>
            <p class="entity-card-panel-desc">
              与个人中心「政务档案」中的实体社保卡号同步；申领电子社保卡前须填写完整卡号。
            </p>
            <div class="entity-card-panel-row">
              <input
                v-model="entityCardNo"
                class="entity-card-input"
                type="text"
                maxlength="64"
                inputmode="numeric"
                autocomplete="off"
                placeholder="请输入实体社保卡完整卡号"
                :disabled="entityCardSaving"
              />
              <button
                type="button"
                class="entity-card-save-btn"
                :disabled="entityCardSaving || !entityCardNo.trim()"
                @click="saveEntityCardNo"
              >
                {{ entityCardSaving ? '保存中…' : '保存到档案' }}
              </button>
            </div>
            <p
              v-if="entityCardSaveMsg"
              class="entity-card-save-msg"
              :class="{ err: entityCardSaveIsError }"
            >
              {{ entityCardSaveMsg }}
            </p>
          </div>

          <div v-if="cardApplied" class="e-card-wrap">
            <img class="e-card-img" :src="eCardSrc" alt="电子社保卡" />
            <div class="applied-text">你已申领过电子社保卡</div>
          </div>

          <div v-else-if="eCardEligible === true" class="option-grid one">
            <div class="option-card">
              <div class="opt-title">申办电子社保卡</div>
              <div class="opt-desc">点击下方按钮进行申领（申办前将先做资格校验）。</div>
              <button
                class="opt-btn"
                type="button"
                :disabled="eligibilityLoading || eCardEligible !== true"
                @click="openApply"
              >
                {{ eligibilityLoading ? '校验中…' : '立即申办' }}
              </button>
            </div>
          </div>

          <div class="tip" :class="{ 'tip-error': !!eligibilityReason }">
            {{
              eligibilityReason ||
              '提示：申领前请确保个人信息中“实体社保卡”已填写。'
            }}
            <button
              v-if="needFillEntityCard"
              type="button"
              class="profile-fix-btn"
              @click="goToProfile"
            >
              前往补全
            </button>
          </div>
        </section>

        <section v-else class="card">
          <div class="card-header">
            <span class="card-title">养老待遇资格认证</span>
            <span class="card-sub">在线认证（人脸比对）</span>
          </div>

          <div
            v-if="pensionLatest && pensionLatest.verifyResult === 'PASS'"
            class="pension-result"
          >
            <div
              class="result-badge"
              :class="{ fail: pensionLatest.verifyResult !== 'PASS' }"
            >
              {{ pensionLatest.verifyResult === 'PASS' ? '已通过资格认证' : `认证结果：${pensionLatest.verifyResult}` }}
            </div>
            <div class="result-row">
              <span class="result-label">认证时间</span>
              <span class="result-value">{{ pensionLatest.verifyTime }}</span>
            </div>
            <div class="result-row">
              <span class="result-label">下一次认证时间</span>
              <span class="result-value">{{ pensionLatest.nextVerifyTime }}</span>
            </div>
          </div>

          <div v-else class="pension-form">
            <div
              v-if="pensionLatest && pensionLatest.verifyResult !== 'PASS'"
              class="pension-retry-hint"
            >
              <div class="retry-title">上次认证失败，您可以重新认证</div>
              <div class="retry-row">
                认证时间：<span class="retry-value">{{ pensionLatest.verifyTime }}</span>
              </div>
              <div class="retry-row">
                结果：<span class="retry-value">{{ pensionLatest.verifyResult }}</span>
              </div>
            </div>

            <div class="pension-face-hint">
              <span class="face-badge">人脸识别</span>
              <span class="face-desc">养老待遇资格认证仅支持人脸比对。请确保光线充足、正对摄像头。</span>
            </div>

            <div class="form-row">
              <span class="form-label">身份证号</span>
              <div class="form-value">
                <input
                  v-model="pensionIdNumber"
                  class="modal-input"
                  placeholder="请输入身份证号"
                />
              </div>
            </div>

            <div class="form-actions">
              <button type="button" class="opt-btn" :disabled="pensionVerifyLoading" @click="openPensionApply">
                {{ pensionVerifyLoading ? '准备中…' : '开始认证' }}
              </button>
            </div>
          </div>

          <div class="tip">
            说明：认证结果以接口返回为准，页面会展示最近一次认证记录。
          </div>
        </section>
      </main>
    </div>

    <!-- 申办弹窗 -->
    <div v-if="showApplyModal" class="modal-mask" @click.self="closeApply">
      <div class="modal">
        <div class="modal-title">电子社保卡申办</div>
        <div class="modal-desc">
          请确保个人信息中实体社保卡已填写。
        </div>
        <div class="modal-field">
          <label class="modal-label">身份证号</label>
          <input
            v-model="applyIdNumber"
            class="modal-input"
            placeholder="请输入身份证号"
          />
        </div>
        <div class="modal-actions">
          <button type="button" class="btn ghost" @click="closeApply">取消</button>
          <button
            type="button"
            class="btn primary"
            :disabled="applyLoading"
            @click="confirmApply"
          >
            {{ applyLoading ? '提交中…' : '确认申办' }}
          </button>
        </div>
        <div v-if="applyError" class="tip tip-error" style="margin-top: 10px">
          {{ applyError }}
        </div>
      </div>
    </div>

    <!-- 资格认证弹窗（人脸比对） -->
    <div v-if="showPensionModal" class="modal-mask" @click.self="closePensionApply">
      <div class="modal">
        <div class="modal-title">养老待遇资格认证（人脸识别）</div>
        <div class="modal-desc">请对准摄像头拍摄人脸，并确认身份证号后发起比对。</div>
        <div class="modal-field">
          <label class="modal-label">身份证号</label>
          <input
            v-model="pensionIdNumber"
            class="modal-input"
            placeholder="请输入身份证号"
          />
        </div>
        <div class="pension-face-box">
          <div v-if="pensionFaceError" class="error-banner">
            {{ pensionFaceError }}
          </div>
          <video
            v-if="!pensionFaceImage"
            ref="pensionVideoRef"
            class="pension-face-preview"
            autoplay
            muted
            playsinline
          />
          <img
            v-else
            :src="pensionFaceImage"
            alt="人脸预览"
            class="pension-face-preview"
          />
          <div class="pension-face-actions">
            <button
              type="button"
              class="pension-face-btn"
              :disabled="pensionCameraLoading"
              @click="startPensionCamera"
            >
              {{ pensionCameraLoading ? '摄像头中…' : '开启摄像头' }}
            </button>
            <button
              type="button"
              class="pension-face-btn"
              :disabled="!pensionVideoReady || pensionCameraLoading || !!pensionFaceImage"
              @click="capturePensionFace"
            >
              拍照录入
            </button>
            <button
              v-if="pensionFaceImage"
              type="button"
              class="pension-face-btn"
              @click="retakePensionFace"
            >
              重拍
            </button>
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn ghost" @click="closePensionApply">取消</button>
          <button
            type="button"
            class="btn primary"
            :disabled="pensionVerifyLoading || !pensionFaceImage || !pensionIdNumber.trim()"
            @click="confirmPensionApply"
          >
            {{ pensionVerifyLoading ? '认证中…' : '确认认证' }}
          </button>
        </div>
        <div v-if="pensionVerifyError" class="tip tip-error">
          {{ pensionVerifyError }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HttpError } from '../../../../api/client'
import { fetchProfile, updateCitizenProfile } from '../../../../api/profile'
import { applyESocialCard, fetchESocialCardEligibility } from '../../../../api/eSocialCard'
import { fetchLatestPensionQualification, verifyPensionQualification } from '../../../../api/pension'
import { dataUrlToBlob } from '../../../../api/auth'
import { useAuth } from '../../../../composables/useAuth'

type MenuKey = 'pay' | 'card' | 'pension'

const menus: { key: MenuKey; label: string; icon: string }[] = [
  { key: 'pay', label: '社保缴纳', icon: '💳' },
  { key: 'card', label: '社保卡申办', icon: '🪪' },
  { key: 'pension', label: '养老待遇资格认证', icon: '✅' },
]

const activeKey = ref<MenuKey>('pay')

const eCardSrc = '/e-social-card.jpg'

const showApplyModal = ref(false)
const applyIdNumber = ref('')
const applyLoading = ref(false)
const applyError = ref('')

// 电子社保卡申办状态：以接口资格校验结果为准（避免 localStorage 跨账号残留导致“已申领成功”误展示）
const cardApplied = ref<boolean>(false)
const eCardEligible = ref<boolean | null>(null)

const router = useRouter()
const route = useRoute()
const { getUser, getToken, logout } = useAuth()
const userIdNumber = computed(() => getUser()?.idNumber || '')
const eligibilityLoading = ref(false)
const eligibilityReason = ref('')

async function openApply() {
  eligibilityReason.value = ''
  eligibilityLoading.value = true
  try {
    const data = await fetchESocialCardEligibility()
    eCardEligible.value = data.eligible
    if (!data.eligible) {
      eligibilityReason.value = data.reason || '当前不满足申领条件'
      if (data.reason === '已申领成功') {
        cardApplied.value = true
      }
      return
    }
    cardApplied.value = false
    eligibilityReason.value = ''
    applyIdNumber.value = userIdNumber.value
    showApplyModal.value = true
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) {
      logout()
      router.replace({ name: 'Login', query: { redirect: route.fullPath } })
      return
    }
    eligibilityReason.value = e instanceof Error ? e.message : '资格校验失败，请稍后重试'
  } finally {
    eligibilityLoading.value = false
  }
}

async function loadESocialCardEligibility() {
  if (!getToken()) return
  eligibilityReason.value = ''
  eligibilityLoading.value = true
  try {
    const data = await fetchESocialCardEligibility()
    eCardEligible.value = data.eligible
    if (!data.eligible) {
      eligibilityReason.value = data.reason || '当前不满足申领条件'
      cardApplied.value = data.reason === '已申领成功'
      return
    }
    cardApplied.value = false
    eCardEligible.value = true
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) {
      logout()
      router.replace({ name: 'Login', query: { redirect: route.fullPath } })
      return
    }
    eligibilityReason.value = e instanceof Error ? e.message : '资格校验失败，请稍后重试'
    eCardEligible.value = false
    cardApplied.value = false
  } finally {
    eligibilityLoading.value = false
  }
}

const needFillEntityCard = computed(() => {
  // 按后端 reason 文案匹配（更严谨做法：后端返回 reasonCode）
  return eligibilityReason.value.includes('请先完善实体社保卡号')
})

const entityCardNo = ref('')
const entityCardSaving = ref(false)
const entityCardSaveMsg = ref('')
const entityCardSaveIsError = ref(false)

async function loadEntityCardFromProfile() {
  entityCardSaveMsg.value = ''
  entityCardSaveIsError.value = false
  if (!getToken()) return
  try {
    const { profile } = await fetchProfile()
    entityCardNo.value = profile?.entitySsCardNo?.trim() ?? ''
  } catch {
    /* 档案接口失败时不打断申办页，输入框留空由用户填写 */
  }
}

async function saveEntityCardNo() {
  const v = entityCardNo.value.trim()
  if (!v) return
  if (!getToken()) {
    entityCardSaveIsError.value = true
    entityCardSaveMsg.value = '请先登录后再保存'
    return
  }
  entityCardSaving.value = true
  entityCardSaveMsg.value = ''
  entityCardSaveIsError.value = false
  try {
    await updateCitizenProfile({ entitySsCardNo: v })
    entityCardSaveIsError.value = false
    entityCardSaveMsg.value = '已保存。系统将重新校验申领资格。'
    await loadESocialCardEligibility()
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) {
      logout()
      router.replace({ name: 'Login', query: { redirect: route.fullPath } })
      return
    }
    entityCardSaveIsError.value = true
    entityCardSaveMsg.value = e instanceof Error ? e.message : '保存失败，请稍后重试'
  } finally {
    entityCardSaving.value = false
  }
}

function goToProfile() {
  router.replace('/profile')
}

function closeApply() {
  showApplyModal.value = false
  applyError.value = ''
  applyLoading.value = false
}

async function confirmApply() {
  if (!applyIdNumber.value.trim()) return
  showApplyModal.value = false
  applyLoading.value = true
  applyError.value = ''
  try {
    await applyESocialCard(applyIdNumber.value)
    await loadESocialCardEligibility()
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) {
      logout()
      router.replace({ name: 'Login', query: { redirect: route.fullPath } })
      return
    }
    if (e instanceof HttpError && e.status === 404) {
      applyError.value = '后端申领接口未找到（404）。请确认后端是否已实现 `POST /api/v1/e-social-card/apply`。'
    } else {
      applyError.value = e instanceof Error ? e.message : '申办失败，请稍后重试'
    }
    // 出错时重新打开弹窗，便于用户看到错误并重试
    showApplyModal.value = true
  } finally {
    applyLoading.value = false
  }
}

// ====== 养老待遇资格认证（人脸比对）======
type PensionLatestQualification = {
  verifyResult: string
  verifyTime: string
  nextVerifyTime: string
}

const pensionIdNumber = ref('')
const showPensionModal = ref(false)
const pensionLatest = ref<PensionLatestQualification | null>(null)

const pensionVerifyLoading = ref(false)
const pensionVerifyError = ref('')

const pensionFaceImage = ref('')
const pensionFaceError = ref('')
const pensionCameraLoading = ref(false)
const pensionVideoReady = ref(false)
const pensionVideoRef = ref<HTMLVideoElement | null>(null)
let pensionStream: MediaStream | null = null

async function startPensionCamera() {
  pensionFaceError.value = ''
  if (pensionStream) return
  pensionCameraLoading.value = true
  try {
    pensionStream = await navigator.mediaDevices.getUserMedia({ video: true })
    pensionVideoReady.value = false
    if (pensionVideoRef.value) {
      pensionVideoRef.value.srcObject = pensionStream
      await new Promise<void>((resolve) => {
        if (!pensionVideoRef.value) return resolve()
        pensionVideoRef.value.onloadedmetadata = () => resolve()
      })
      pensionVideoReady.value = true
    }
  } catch (e) {
    pensionFaceError.value = e instanceof Error ? e.message : '摄像头启动失败，请检查权限'
  } finally {
    pensionCameraLoading.value = false
  }
}

function stopPensionCamera() {
  if (!pensionStream) return
  pensionStream.getTracks().forEach((t) => t.stop())
  pensionStream = null
  pensionVideoReady.value = false
}

function capturePensionFace() {
  const video = pensionVideoRef.value
  if (!video || !video.videoWidth || !video.videoHeight) {
    pensionFaceError.value = '未获取到摄像头画面，请稍后再拍照'
    return
  }
  const canvas = document.createElement('canvas')
  canvas.width = video.videoWidth
  canvas.height = video.videoHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
  pensionFaceImage.value = canvas.toDataURL('image/jpeg', 0.9)
  stopPensionCamera()
}

function retakePensionFace() {
  pensionFaceImage.value = ''
  pensionFaceError.value = ''
  void startPensionCamera()
}

async function openPensionApply() {
  if (!getToken()) return
  pensionVerifyError.value = ''
  pensionFaceError.value = ''
  pensionFaceImage.value = ''

  const fallbackId = userIdNumber.value || ''
  if (!pensionIdNumber.value.trim() && fallbackId) {
    pensionIdNumber.value = fallbackId
  }

  showPensionModal.value = true
  // 弹窗打开后启动摄像头
  await startPensionCamera()
}

function closePensionApply() {
  showPensionModal.value = false
  pensionVerifyError.value = ''
  pensionFaceError.value = ''
  stopPensionCamera()
}

async function confirmPensionApply() {
  pensionVerifyError.value = ''
  if (!pensionIdNumber.value.trim()) {
    pensionVerifyError.value = '请输入身份证号'
    return
  }
  if (!pensionFaceImage.value) {
    pensionVerifyError.value = '请先拍摄人脸'
    return
  }

  pensionVerifyLoading.value = true
  try {
    const blob = await dataUrlToBlob(pensionFaceImage.value)
    await verifyPensionQualification(pensionIdNumber.value, blob)
    pensionLatest.value = await fetchLatestPensionQualification()
    showPensionModal.value = false
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) {
      logout()
      router.replace({ name: 'Login', query: { redirect: route.fullPath } })
      return
    }
    pensionVerifyError.value = e instanceof Error ? e.message : '认证失败，请稍后重试'
  } finally {
    pensionVerifyLoading.value = false
  }
}

async function loadPensionLatest() {
  if (!getToken()) return
  try {
    pensionLatest.value = await fetchLatestPensionQualification()
  } catch {
    pensionLatest.value = null
  }
}

onMounted(() => {
  void loadPensionLatest()
})

// 如果页面未销毁（keep-alive），用户可能只是切换左侧菜单进入“养老资格认证”。
// 为了确保看到的是最新数据，这里在进入 pension 分支时重新拉取。
watch(activeKey, (key) => {
  if (key === 'pension') {
    void loadPensionLatest()
  }
  if (key === 'card') {
    void loadEntityCardFromProfile()
    void loadESocialCardEligibility()
  }
})

onBeforeUnmount(() => {
  stopPensionCamera()
})
</script>

<style scoped>
.ss-page {
  height: 100%;
  min-height: 100%;
  background: #f5f6f7;
  padding: 12px 16px 16px;
  box-sizing: border-box;
  overflow: hidden;
}

.ss-layout {
  height: 100%;
  display: flex;
  gap: 12px;
  min-height: 0;
}

.ss-sider {
  flex: 0 0 220px;
  background: #ffffff;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.06);
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
}

.menu-item {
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
}

.menu-item.active {
  background: #e8f4ff;
  border-color: #b9dcff;
}

.menu-icon {
  font-size: 18px;
}

.menu-label {
  font-size: 14px;
  font-weight: 600;
}

.ss-content {
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  display: flex;
}

.card {
  flex: 1;
  min-height: 0;
  background: #ffffff;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.06);
  padding: 14px;
  box-sizing: border-box;
  overflow: hidden;
}

.card-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  border-bottom: 1px solid #eee;
  padding-bottom: 10px;
  margin-bottom: 12px;
  gap: 10px;
}

.card-title {
  font-size: 16px;
  font-weight: 700;
  color: #1989fa;
}

.card-sub {
  font-size: 12px;
  color: #666;
  white-space: nowrap;
}

.entity-card-panel {
  margin-bottom: 14px;
  padding: 12px 14px;
  border-radius: 10px;
  background: linear-gradient(135deg, #f0f7ff 0%, #f8fafc 100%);
  border: 1px solid #cfe4fc;
}

.entity-card-panel-title {
  font-size: 14px;
  font-weight: 700;
  color: #1e40af;
  margin-bottom: 6px;
}

.entity-card-panel-desc {
  margin: 0 0 10px;
  font-size: 12px;
  color: #64748b;
  line-height: 1.45;
}

.entity-card-panel-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}

.entity-card-input {
  flex: 1;
  min-width: 200px;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid #93c5fd;
  font-size: 14px;
  color: #333;
  background: #fff;
}

.entity-card-save-btn {
  border: none;
  border-radius: 999px;
  padding: 8px 16px;
  font-size: 13px;
  background: #1989fa;
  color: #fff;
  cursor: pointer;
  white-space: nowrap;
}

.entity-card-save-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.entity-card-save-msg {
  margin: 8px 0 0;
  font-size: 12px;
  color: #047857;
}

.entity-card-save-msg.err {
  color: #b91c1c;
}

.option-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.option-grid.one {
  grid-template-columns: 1fr;
  max-width: 520px;
}

.option-card {
  border: 1px solid #eef2f7;
  background: #f8fafc;
  border-radius: 12px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.opt-title {
  font-size: 15px;
  font-weight: 700;
  color: #333;
}

.opt-desc {
  font-size: 12px;
  color: #666;
  line-height: 1.4;
}

.opt-btn {
  margin-top: 4px;
  align-self: flex-start;
  border: none;
  border-radius: 999px;
  padding: 6px 14px;
  font-size: 12px;
  background: #1989fa;
  color: #fff;
  cursor: pointer;
}
.opt-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.tip {
  margin-top: 12px;
  font-size: 12px;
  color: #999;
}
.tip-error {
  color: #ee0a24;
}

.profile-fix-btn {
  margin-top: 10px;
  align-self: flex-start;
  border: none;
  border-radius: 999px;
  padding: 6px 14px;
  font-size: 12px;
  background: #fff;
  color: #1989fa;
  cursor: pointer;
  border: 1px solid rgba(25, 137, 250, 0.25);
}

.profile-fix-btn:hover {
  background: #e8f4ff;
}

.placeholder {
  font-size: 13px;
  color: #666;
  line-height: 1.6;
}

.e-card-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 10px 0 6px;
}
.e-card-img {
  width: min(360px, 85%);
  height: auto;
  border-radius: 14px;
  box-shadow: 0 10px 30px rgba(0,0,0,0.12);
}
.applied-text {
  font-size: 13px;
  color: #16a34a;
  font-weight: 600;
}

.modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.35);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 16px;
  box-sizing: border-box;
}
.modal {
  width: min(420px, 100%);
  background: #fff;
  border-radius: 14px;
  box-shadow: 0 18px 60px rgba(0,0,0,0.25);
  padding: 16px 16px 14px;
}
.modal-title {
  font-size: 16px;
  font-weight: 800;
  color: #333;
}
.modal-desc {
  margin-top: 6px;
  font-size: 13px;
  color: #666;
  line-height: 1.5;
}
.modal-field {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.modal-label {
  font-size: 13px;
  color: #666;
}
.modal-input {
  height: 36px;
  border: 1px solid #ddd;
  border-radius: 10px;
  padding: 0 10px;
  font-size: 14px;
  box-sizing: border-box;
}
.modal-actions {
  margin-top: 14px;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.btn {
  border: none;
  border-radius: 10px;
  padding: 8px 14px;
  font-size: 13px;
  cursor: pointer;
}
.btn.ghost {
  background: #f3f4f6;
  color: #333;
}
.btn.primary {
  background: #1989fa;
  color: #fff;
}

.pension-result {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.result-badge {
  align-self: flex-start;
  background: rgba(22, 163, 74, 0.12);
  color: #16a34a;
  padding: 6px 12px;
  border-radius: 999px;
  font-weight: 800;
  font-size: 13px;
}

.result-badge.fail {
  background: rgba(220, 38, 38, 0.12);
  color: #dc2626;
}

.result-row {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  font-size: 13px;
  padding: 0 2px;
}

.result-label {
  color: #666;
}

.result-value {
  color: #333;
  font-weight: 700;
  text-align: right;
  word-break: break-word;
}

.pension-flow {
  margin-top: 2px;
}

.flow-title {
  font-size: 13px;
  font-weight: 800;
  color: #333;
  margin-bottom: 8px;
}

.flow-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.flow-item {
  font-size: 13px;
  color: #666;
}

.flow-item.done {
  color: #16a34a;
  font-weight: 700;
}

.flow-item.current {
  color: #f59e0b;
  font-weight: 900;
}

.pension-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.form-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.form-label {
  width: 92px;
  font-size: 13px;
  color: #666;
  flex-shrink: 0;
}

.form-value {
  flex: 1;
  min-width: 0;
}

.form-actions {
  display: flex;
  justify-content: flex-start;
}

.pension-face-hint {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  background: #f0f9ff;
  border: 1px solid #bae6fd;
  border-radius: 10px;
}

.face-badge {
  align-self: flex-start;
  font-size: 12px;
  font-weight: 800;
  color: #0369a1;
  background: #e0f2fe;
  padding: 4px 10px;
  border-radius: 999px;
}

.face-desc {
  font-size: 12px;
  color: #64748b;
  line-height: 1.5;
}

/* 人脸拍摄模块（养老资格认证弹窗） */
.error-banner {
  margin-bottom: 8px;
  padding: 8px 10px;
  border-radius: 10px;
  background: rgba(238, 10, 36, 0.08);
  color: #ee0a24;
  font-size: 13px;
}

.pension-face-box {
  margin-top: 10px;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  padding: 10px;
  background: #fafafa;
}

.pension-face-preview {
  width: 100%;
  aspect-ratio: 4 / 3;
  object-fit: cover;
  border-radius: 8px;
  background: #e5e7eb;
}

.pension-face-actions {
  margin-top: 8px;
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.pension-face-btn {
  border: 1px solid #d1d5db;
  border-radius: 8px;
  background: #fff;
  color: #333;
  padding: 6px 10px;
  font-size: 12px;
  cursor: pointer;
}

.pension-face-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.pension-retry-hint {
  margin-bottom: 12px;
  padding: 12px 10px;
  border-radius: 10px;
  background: rgba(220, 38, 38, 0.06);
  border: 1px solid rgba(220, 38, 38, 0.18);
}

.retry-title {
  font-size: 13px;
  font-weight: 800;
  color: #dc2626;
  margin-bottom: 6px;
}

.retry-row {
  display: flex;
  gap: 10px;
  font-size: 12px;
  color: #666;
}

.retry-value {
  color: #333;
  font-weight: 700;
}

@media (max-width: 720px) {
  .ss-layout {
    flex-direction: column;
  }
  .ss-sider {
    flex: 0 0 auto;
  }
  .option-grid {
    grid-template-columns: 1fr;
  }
}
</style>

