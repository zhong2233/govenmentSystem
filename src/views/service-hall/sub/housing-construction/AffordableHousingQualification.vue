<template>
  <div class="ahq-page">
    <div class="ahq-layout">
      <aside class="ahq-sider">
        <button
          type="button"
          class="ahq-menu-item"
          :class="{ active: activeKey === 'auth' }"
          @mousedown.stop.prevent="setActiveKey('auth')"
          @click.stop.prevent="setActiveKey('auth')"
        >
          <span class="ahq-menu-icon">✅</span>
          <span class="ahq-menu-label">认证</span>
        </button>
        <button
          type="button"
          class="ahq-menu-item"
          :class="{ active: activeKey === 'query' }"
          @mousedown.stop.prevent="setActiveKey('query')"
          @click.stop.prevent="setActiveKey('query')"
        >
          <span class="ahq-menu-icon">🔎</span>
          <span class="ahq-menu-label">查询</span>
        </button>
      </aside>

      <main class="ahq-content">
        <section v-if="activeKey === 'auth'" class="card">
          <div class="card-header">
            <span class="card-title">保障性住房资格认证</span>
          </div>
          <div class="step">
            <h4>步骤 1：开始认证（校验身份证 + 人脸识别）</h4>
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
            <div class="actions">
              <button class="primary-btn" type="button" :disabled="faceVerified" @click="onStartVerify">
                {{ faceVerified ? '已完成认证' : '开始认证' }}
              </button>
            </div>
            <p v-if="faceMessage" class="hint">{{ faceMessage }}</p>
          </div>

          <div class="step">
            <h4>步骤 2：房产与公积金资格校验</h4>
            <label class="field">
              <span class="label">申请城市名称</span>
              <input v-model="applyCityName" class="input" type="text" maxlength="30" placeholder="例如 成都市" />
            </label>
            <p class="tip">
              校验规则：<br />
              1) 申请城市存在本人房产 → 不可申请；<br />
              2) 公积金账户余额 > 阈值（当前 {{ fundBalanceThreshold }} 元）→ 不可申请。
            </p>
            <div class="actions">
              <button class="primary-btn" type="button" :disabled="submitLoading || !faceVerified" @click="onSubmitApplication">
                {{ submitLoading ? '提交中…' : '提交资格申请' }}
              </button>
            </div>
            <p v-if="submitError" class="error">{{ submitError }}</p>
            <p v-if="submitSuccess" class="hint">{{ submitSuccess }}</p>
          </div>
        </section>

        <section v-else class="card">
          <div class="card-header">
            <span class="card-title">资格申请查询</span>
            <button type="button" class="ahq-refresh-btn" :disabled="loading" @click="loadList()">
              {{ loading ? '刷新中…' : '刷新' }}
            </button>
          </div>

          <div class="ahq-query-bar">
            <label class="field">
              <span class="label">申请编号</span>
              <input v-model="queryApplicationNo" class="input" type="text" maxlength="40" placeholder="输入申请编号进行筛选" />
            </label>
            <button type="button" class="secondary-btn" @click="queryApplicationNo = ''">清空</button>
          </div>

          <div v-if="loading" class="empty">加载中…</div>
          <p v-else-if="listError" class="error">{{ listError }}</p>
          <div v-else-if="!filteredList.length" class="empty">暂无匹配记录</div>
          <div v-for="row in filteredList" :key="row.id" class="item">
            <div class="main">{{ row.applyCityName || '-' }}</div>
            <div class="sub">
              申请时间 {{ formatApplyTime(row.createdAt) }} · 申请结果 {{ affordableEligibilityLabel(row.eligibilityResult) }}
            </div>
            <div v-if="row.reason" class="reason">{{ row.reason }}</div>
          </div>
        </section>
      </main>
    </div>

    <!-- Teleport：避免被页面 overflow / 层级上下文裁剪，确保遮罩盖满视口 -->
    <Teleport to="body">
      <div v-if="showFaceModal" class="ahq-modal-mask" @click.self="closeFaceModal">
        <div class="ahq-modal">
          <div class="ahq-modal-title">保障性住房资格认证（人脸识别）</div>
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
import { computed, onMounted, ref } from 'vue'
import {
  affordableEligibilityLabel,
  createAffordableHousingApplication,
  fetchHousingFundAccount,
  fetchAffordableHousingApplications,
  fetchRealEstateProperties,
  type AffordableHousingApplication,
} from '@/api/housingConstruction'
import { HttpError } from '@/api/client'
import { usePensionFaceVerification } from '@/composables/usePensionFaceVerification'

const fundBalanceThreshold = 150000

const activeKey = ref<'auth' | 'query'>('auth')

function setActiveKey(key: 'auth' | 'query') {
  activeKey.value = key
}

const applyCityName = ref('成都市')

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
  faceFileName: 'affordable-face.jpg',
  passHint: '人脸认证通过，可继续资格申请。',
})

void videoRef

const submitLoading = ref(false)
const submitError = ref('')
const submitSuccess = ref('')

const loading = ref(false)
const listError = ref('')
const list = ref<AffordableHousingApplication[]>([])
const queryApplicationNo = ref('')

function formatApplyTime(v?: string | null): string {
  if (!v) return '-'
  const d = new Date(v)
  if (Number.isNaN(d.getTime())) return String(v)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const h = String(d.getHours()).padStart(2, '0')
  const min = String(d.getMinutes()).padStart(2, '0')
  return `${y}-${m}-${day} ${h}:${min}`
}

const filteredList = computed(() => {
  const q = queryApplicationNo.value.trim()
  const sorted = list.value
    .slice()
    .sort((a, b) => {
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0
      return tb - ta
    })

  if (!q) return sorted
  return sorted.filter((r) => String(r.applicationNo ?? '').includes(q))
})

async function loadList() {
  loading.value = true
  listError.value = ''
  try {
    const p = await fetchAffordableHousingApplications({ page: 1, pageSize: 20 })
    list.value = p.list
  } catch (e) {
    listError.value = e instanceof Error ? e.message : '加载失败'
    list.value = []
  } finally {
    loading.value = false
  }
}

async function onSubmitApplication() {
  if (!faceVerified.value) {
    submitError.value = '请先完成人脸认证'
    return
  }
  if (!idNumber.value.trim()) {
    submitError.value = '请填写身份证号'
    return
  }
  if (!applyCityName.value.trim()) {
    submitError.value = '请填写申请城市名称'
    return
  }
  submitError.value = ''
  submitSuccess.value = ''
  submitLoading.value = true
  try {
    const cityName = applyCityName.value.trim()

    const [reResult, hfResult] = await Promise.allSettled([
      fetchRealEstateProperties(),
      fetchHousingFundAccount(),
    ])

    if (reResult.status === 'rejected') {
      const msg = reResult.reason instanceof Error ? reResult.reason.message : 'Internal Server Error'
      submitError.value = `获取不动产房产信息失败：${msg}`
      return
    }
    if (hfResult.status === 'rejected') {
      const msg = hfResult.reason instanceof Error ? hfResult.reason.message : 'Internal Server Error'
      submitError.value = `获取公积金账户信息失败：${msg}`
      return
    }

    const re = reResult.value
    const hf = hfResult.value

    const normalizeCity = (v: unknown) => String(v ?? '').trim().replace(/\s+/g, '')
    const applyCity = normalizeCity(cityName)
    const hasPropertyInCity = (re?.list ?? []).some((p) => normalizeCity((p as any).cityName) === applyCity)
    if (hasPropertyInCity) {
      submitError.value = `申请失败：你在「${cityName}」名下已有不动产房产，不符合申请条件。`
      return
    }

    const balanceRaw = typeof (hf as any)?.balance === 'string' ? (hf as any).balance : String((hf as any)?.balance ?? '0')
    const balance = Number(String(balanceRaw).replace(/,/g, ''))
    if (Number.isFinite(balance) && balance > fundBalanceThreshold) {
      submitError.value = `申请失败：公积金账户余额 ${balanceRaw} 元，超过阈值 ${fundBalanceThreshold} 元，不符合申请条件。`
      return
    }

    await createAffordableHousingApplication({
      idNumber: idNumber.value.trim(),
      cityName,
    })
    submitSuccess.value = '申请提交成功'
    applyCityName.value = ''
    await loadList()
  } catch (e) {
    if (e instanceof HttpError) {
      submitError.value = `提交失败（HTTP ${e.status}）：${e.message || 'Internal Server Error'}`
    } else {
      submitError.value = e instanceof Error ? e.message : '提交失败'
    }
  } finally {
    submitLoading.value = false
  }
}

onMounted(() => {
  void loadList()
})
</script>

<style scoped>
.ahq-page {
  height: 100%;
  min-height: 100%;
  background: #f5f6f7;
  padding: 12px 16px 16px;
  box-sizing: border-box;
  overflow: hidden;
}

.ahq-layout {
  height: 100%;
  display: flex;
  gap: 12px;
  min-height: 0;
}

.ahq-sider {
  flex: 0 0 220px;
  background: #ffffff;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  -webkit-app-region: no-drag;
  app-region: no-drag;
}

.ahq-menu-item {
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
  -webkit-app-region: no-drag;
}

.ahq-menu-item.active {
  background: #e8f4ff;
  border-color: #b9dcff;
}

.ahq-menu-icon {
  font-size: 18px;
}

.ahq-menu-label {
  font-size: 14px;
  font-weight: 600;
}

.ahq-content {
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: auto;
  padding-right: 2px;
  -webkit-overflow-scrolling: touch;
  -webkit-app-region: no-drag;
  app-region: no-drag;
}

.card { background: #fff; border-radius: 12px; padding: 14px; box-shadow: 0 2px 8px rgba(0,0,0,.06); }
.card-header { border-bottom: 1px solid #eee; padding-bottom: 10px; margin-bottom: 12px; }
.card-title { font-size: 16px; font-weight: 600; color: #333; }
.step { padding: 8px 0 12px; border-bottom: 1px dashed #e5e7eb; margin-bottom: 10px; }
.step:last-child { border-bottom: none; margin-bottom: 0; }
.step h4 { margin: 0 0 8px; font-size: 14px; color: #334155; }
.field { display: flex; flex-direction: column; gap: 4px; }
.label { font-size: 12px; color: #666; }
.input { border: 1px solid #e5e5e5; border-radius: 8px; padding: 8px 10px; font-size: 14px; }
.actions { margin-top: 10px; }
.primary-btn { width: 100%; padding: 10px; border: none; border-radius: 10px; background: #2563eb; color: #fff; font-size: 14px; }
.secondary-btn {
  border: 1px solid #d1d5db;
  background: #fff;
  color: #333;
  border-radius: 10px;
  padding: 10px 14px;
  font-size: 14px;
  cursor: pointer;
  white-space: nowrap;
}
.secondary-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}
.tip { margin: 8px 0 0; color: #64748b; font-size: 12px; line-height: 1.6; }
.hint { margin-top: 8px; color: #0f766e; background: rgba(20,184,166,.08); border-radius: 8px; padding: 8px 10px; font-size: 13px; }
.error { margin-top: 8px; color: #b91c1c; background: rgba(220,38,38,.08); border-radius: 8px; padding: 8px 10px; font-size: 13px; }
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
.empty { text-align: center; color: #999; padding: 20px 0; }
.item { padding: 10px 0; border-bottom: 1px solid #f2f2f2; }
.main { font-size: 14px; color: #333; }
.sub { margin-top: 2px; font-size: 12px; color: #888; line-height: 1.5; }
.reason { margin-top: 4px; font-size: 12px; color: #b45309; }

.ahq-refresh-btn {
  margin-left: auto;
  border: 1px solid #dbe3ef;
  background: #f8fafc;
  color: #334155;
  border-radius: 10px;
  padding: 6px 10px;
  font-size: 12px;
  cursor: pointer;
}
.ahq-refresh-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.ahq-query-bar {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 10px;
  align-items: end;
  margin-bottom: 8px;
}

/* Teleport 到 body 的弹窗：使用独立前缀，避免与全局样式冲突；z-index 需高于顶栏 */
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
  .ahq-page {
    padding: 12px;
    overflow: auto;
  }
  .ahq-layout {
    flex-direction: column;
  }
  .ahq-sider {
    flex: none;
    width: 100%;
    flex-direction: row;
  }
  .ahq-menu-item {
    flex: 1;
    justify-content: center;
  }
}
</style>
