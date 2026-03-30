<template>
  <div class="profile-index">
    <p v-if="bannerMsg" class="banner" :class="bannerKind">{{ bannerMsg }}</p>

    <!-- 头部：对应 users + 注册人脸 -->
    <section class="card hero-card">
      <div class="hero-avatar">
        <img v-if="faceSrc" :src="faceSrc" alt="" class="avatar-img" />
        <span v-else class="avatar-fallback">👤</span>
      </div>
      <div class="hero-text">
        <div class="hero-name">{{ accountForm.name || '未填写姓名' }}</div>
        <div class="hero-sub">身份证：{{ maskedIdNumber }}</div>
        <div class="hero-hint">以下信息将用于医保、社保、就业等业务核验，请如实填写并及时更新。</div>
      </div>
    </section>

    <p v-if="loadError" class="error-banner">{{ loadError }}</p>

    <!-- 账号信息 users -->
    <section class="card">
      <div class="card-head">
        <span class="card-title">账号信息</span>
        <span class="card-tag">users</span>
      </div>
      <p class="card-desc">身份证号注册后不可在此修改；姓名、手机与库表一致，用于登录与业务联系。</p>
      <div class="field-row">
        <label class="field-label">姓名</label>
        <input v-model="accountForm.name" class="field-input" type="text" maxlength="50" placeholder="与实名一致" />
      </div>
      <div class="field-row">
        <label class="field-label">手机号</label>
        <input v-model="accountForm.phone" class="field-input" type="tel" maxlength="20" placeholder="11 位手机号" />
      </div>
    </section>

    <!-- 政务档案 citizen_profiles -->
    <section class="card">
      <div class="card-head">
        <span class="card-title">政务档案</span>
        <span class="card-tag">citizen_profiles</span>
      </div>
      <p class="card-desc">用于医保、社保、电子社保卡等业务；参保地与实体社保卡号请如实填写（申领电子社保卡前须完善卡号）。</p>
      <div class="field-row field-stack entity-ss-row">
        <label class="field-label">实体社保卡号</label>
        <div class="field-stack-main">
          <input
            v-model="citizenForm.entitySsCardNo"
            class="field-input field-input-em"
            type="text"
            maxlength="64"
            inputmode="numeric"
            autocomplete="off"
            placeholder="请输入卡面上的实体社保卡号（完整号码）"
          />
          <p class="field-help">若接口曾返回脱敏号码，请重新输入完整卡号后保存。</p>
        </div>
      </div>
      <div class="field-row">
        <label class="field-label">性别</label>
        <select v-model="citizenForm.gender" class="field-input">
          <option value="">请选择</option>
          <option value="男">男</option>
          <option value="女">女</option>
          <option value="其他">其他</option>
        </select>
      </div>
      <div class="field-row">
        <label class="field-label">出生日期</label>
        <input v-model="citizenForm.birthday" class="field-input" type="date" />
      </div>
      <div class="field-row">
        <label class="field-label">住址</label>
        <input v-model="citizenForm.address" class="field-input" type="text" maxlength="255" placeholder="常住地址" />
      </div>
      <div class="field-row">
        <label class="field-label">参保地</label>
        <input
          v-model="citizenForm.residencePlace"
          class="field-input"
          type="text"
          maxlength="100"
          placeholder="如：杭州市 西湖区"
        />
      </div>
    </section>

    <!-- 参保账户 insurance_accounts（只读） -->
    <section class="card">
      <div class="card-head">
        <span class="card-title">参保账户</span>
        <span class="card-tag">insurance_accounts</span>
      </div>
      <p class="card-desc">由经办系统同步，此处仅展示；变更请通过社保医保窗口或网办渠道。</p>
      <div v-if="loading" class="muted">加载中…</div>
      <div v-else-if="!insuranceList.length" class="muted">暂无参保账户记录</div>
      <ul v-else class="ins-list">
        <li v-for="acc in insuranceList" :key="acc.id" class="ins-item">
          <span class="ins-type">{{ insuranceTypeLabel(acc.insuranceType) }}</span>
          <span class="ins-status" :class="{ ok: acc.status === 'ACTIVE' }">{{
            insuranceStatusLabel(acc.status)
          }}</span>
          <span v-if="acc.accountNo" class="ins-no">编号 {{ acc.accountNo }}</span>
        </li>
      </ul>
    </section>

    <!-- 人才档案 talent_profiles -->
    <section class="card">
      <div class="card-head">
        <span class="card-title">人才 / 求职档案</span>
        <span class="card-tag">talent_profiles</span>
      </div>
      <p class="card-desc">用于招聘市场投递与企业侧展示；学历摘要建议在个人中心维护（可与人才等级认证中的学历区分展示）。</p>
      <p v-if="talentLoadError" class="inline-error">{{ talentLoadError }}</p>
      <div class="field-row">
        <label class="field-label">展示姓名</label>
        <input
          v-model="talentForm.displayName"
          class="field-input"
          type="text"
          maxlength="50"
          placeholder="可脱敏展示，如 张*"
        />
      </div>
      <div class="field-row">
        <label class="field-label">联系电话</label>
        <input v-model="talentForm.phone" class="field-input" type="tel" maxlength="20" placeholder="可与账号手机一致" />
      </div>
      <div class="field-row field-stack">
        <label class="field-label">学历摘要</label>
        <input
          v-model="talentForm.educationSummary"
          class="field-input"
          type="text"
          maxlength="200"
          placeholder="如：本科 · 软件工程"
        />
      </div>
      <div class="field-row field-stack">
        <label class="field-label">简历 / 经历摘要</label>
        <textarea
          v-model="talentForm.resumeSummary"
          class="field-textarea"
          rows="4"
          maxlength="2000"
          placeholder="简要工作经历与技能，最多 2000 字"
        />
      </div>
    </section>

    <div class="actions">
      <button type="button" class="primary-btn" :disabled="saving" @click="saveAll">
        {{ saving ? '保存中…' : '保存个人信息' }}
      </button>
      <button type="button" class="ghost-btn" @click="reload">重新加载</button>
      <button type="button" class="danger-btn" @click="onLogout">退出登录</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HttpError } from '@/api/client'
import {
  fetchProfile,
  fetchTalentProfile,
  insuranceStatusLabel,
  insuranceTypeLabel,
  updateAccountProfile,
  updateCitizenProfile,
  updateTalentProfile,
  type InsuranceAccount,
} from '@/api/profile'
import { useAuth } from '@/composables/useAuth'

const router = useRouter()
const route = useRoute()
const { getUser, getToken, logout, patchUser } = useAuth()

const loading = ref(false)
const saving = ref(false)
const loadError = ref('')
const talentLoadError = ref('')

const bannerMsg = ref('')
const bannerKind = ref<'ok' | 'err'>('ok')

function showBanner(kind: 'ok' | 'err', msg: string) {
  bannerKind.value = kind
  bannerMsg.value = msg
  window.setTimeout(() => {
    bannerMsg.value = ''
  }, 4500)
}

const accountForm = ref({ name: '', phone: '' })
const citizenForm = ref({
  gender: '',
  birthday: '',
  address: '',
  residencePlace: '',
  entitySsCardNo: '',
})
const talentForm = ref({
  displayName: '',
  phone: '',
  educationSummary: '',
  resumeSummary: '',
})

const insuranceList = ref<InsuranceAccount[]>([])

const maskedIdNumber = computed(() => {
  const id = getUser()?.idNumber || ''
  if (!id) return '—'
  if (id.length <= 8) return id
  return `${'*'.repeat(Math.max(0, id.length - 4))}${id.slice(-4)}`
})

const faceSrc = computed(() => getUser()?.faceImage?.trim() || '')

function applyPayloadAccount(name: string, phone: string) {
  accountForm.value = { name, phone }
}

function applyCitizenFromApi(p: {
  gender?: string
  birthday?: string
  address?: string
  residencePlace?: string
  entitySsCardNo?: string
}) {
  citizenForm.value = {
    gender: p.gender ?? '',
    birthday: p.birthday ?? '',
    address: p.address ?? '',
    residencePlace: p.residencePlace ?? '',
    entitySsCardNo: p.entitySsCardNo ?? '',
  }
}

function applyTalentFromApi(t: {
  displayName?: string
  phone?: string
  educationSummary?: string
  resumeSummary?: string
}) {
  talentForm.value = {
    displayName: t.displayName ?? '',
    phone: t.phone ?? '',
    educationSummary: t.educationSummary ?? '',
    resumeSummary: t.resumeSummary ?? '',
  }
}

async function reload() {
  if (!getToken()) {
    loadError.value = '请先登录'
    return
  }
  loading.value = true
  loadError.value = ''
  talentLoadError.value = ''
  try {
    const payload = await fetchProfile()
    insuranceList.value = payload.insuranceAccounts ?? []

    const u = getUser()
    applyPayloadAccount(
      (payload.account?.name ?? u?.name ?? '').trim(),
      (payload.account?.phone ?? u?.phone ?? '').trim(),
    )

    if (payload.profile) {
      applyCitizenFromApi(payload.profile)
    } else {
      applyCitizenFromApi({})
    }

    if (payload.talentProfile) {
      applyTalentFromApi(payload.talentProfile)
    } else {
      try {
        const t = await fetchTalentProfile()
        if (t) applyTalentFromApi(t)
        else applyTalentFromApi({})
      } catch (e) {
        talentLoadError.value = e instanceof Error ? e.message : '人才档案加载失败'
        applyTalentFromApi({})
      }
    }
  } catch (e) {
    insuranceList.value = []
    if (e instanceof HttpError && e.status === 401) {
      logout()
      router.replace({ name: 'Login', query: { redirect: route.fullPath } })
      return
    }
    loadError.value = e instanceof Error ? e.message : '加载档案失败'
  } finally {
    loading.value = false
  }
}

function errText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

async function saveAll() {
  if (!getToken()) {
    showBanner('err', '请先登录')
    return
  }
  if (!accountForm.value.name.trim()) {
    showBanner('err', '请填写姓名')
    return
  }

  saving.value = true
  const parts: string[] = []
  const fails: string[] = []

  try {
    await updateAccountProfile({
      name: accountForm.value.name,
      phone: accountForm.value.phone,
    })
    patchUser({ name: accountForm.value.name, phone: accountForm.value.phone })
    parts.push('账号信息')
  } catch (e) {
    fails.push(`账号（users）：${errText(e)}`)
  }

  try {
    await updateCitizenProfile({
      gender: citizenForm.value.gender || undefined,
      birthday: citizenForm.value.birthday || undefined,
      address: citizenForm.value.address || undefined,
      residencePlace: citizenForm.value.residencePlace || undefined,
      entitySsCardNo: citizenForm.value.entitySsCardNo || undefined,
    })
    parts.push('政务档案')
  } catch (e) {
    fails.push(`政务档案（citizen_profiles）：${errText(e)}`)
  }

  try {
    await updateTalentProfile({
      displayName: talentForm.value.displayName || undefined,
      phone: talentForm.value.phone || undefined,
      educationSummary: talentForm.value.educationSummary || undefined,
      resumeSummary: talentForm.value.resumeSummary || undefined,
    })
    parts.push('人才档案')
  } catch (e) {
    fails.push(`人才档案（talent_profiles）：${errText(e)}`)
  }

  saving.value = false

  if (fails.length && parts.length) {
    showBanner('err', `部分失败：${fails.join('；')}（已成功：${parts.join('、')}）`)
    void reload()
  } else if (fails.length) {
    showBanner('err', fails.join('；'))
  } else {
    showBanner('ok', `已保存：${parts.join('、')}`)
    void reload()
  }
}

function onLogout() {
  logout()
  router.replace('/login')
}

onMounted(() => {
  void reload()
})
</script>

<style scoped>
.profile-index {
  padding: 12px 16px 28px;
  background: #f5f6f7;
  min-height: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.banner {
  margin: 0;
  padding: 8px 12px;
  border-radius: 8px;
  font-size: 13px;
}
.banner.ok {
  background: #ecfdf5;
  color: #047857;
}
.banner.err {
  background: #fef2f2;
  color: #b91c1c;
}

.card {
  background: #ffffff;
  border-radius: 10px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  padding: 12px 14px;
}

.hero-card {
  display: flex;
  gap: 12px;
  align-items: center;
}

.hero-avatar {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  overflow: hidden;
  background: #e8f4ff;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-fallback {
  font-size: 28px;
}

.hero-text {
  min-width: 0;
}

.hero-name {
  font-size: 17px;
  font-weight: 600;
  color: #333;
}

.hero-sub {
  font-size: 13px;
  color: #666;
  margin-top: 4px;
}

.hero-hint {
  font-size: 11px;
  color: #999;
  margin-top: 6px;
  line-height: 1.4;
}

.card-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.card-title {
  font-size: 15px;
  font-weight: 600;
  color: #333;
}

.card-tag {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 999px;
  background: #f3f4f6;
  color: #6b7280;
}

.card-desc {
  font-size: 12px;
  color: #888;
  margin: 0 0 10px;
  line-height: 1.45;
}

.field-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}

.field-row:last-child {
  margin-bottom: 0;
}

.field-stack {
  align-items: flex-start;
}

.field-stack-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.entity-ss-row {
  padding: 10px 12px;
  margin: 0 -2px 12px;
  border-radius: 10px;
  background: linear-gradient(135deg, #f0f7ff 0%, #f8fafc 100%);
  border: 1px solid #cfe4fc;
}

.entity-ss-row .field-label {
  padding-top: 10px;
  font-weight: 600;
  color: #1e40af;
}

.field-input-em {
  border-color: #93c5fd;
}

.field-help {
  margin: 0;
  font-size: 12px;
  color: #64748b;
  line-height: 1.4;
}

.field-label {
  width: 96px;
  flex-shrink: 0;
  font-size: 13px;
  color: #555;
  padding-top: 8px;
}

.field-stack .field-label {
  padding-top: 10px;
}

.field-input {
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid #e5e7eb;
  font-size: 14px;
  color: #333;
  background: #fff;
}

.field-textarea {
  flex: 1;
  min-width: 0;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid #e5e7eb;
  font-size: 14px;
  color: #333;
  resize: vertical;
  font-family: inherit;
}

.error-banner {
  margin: 0;
  padding: 8px 12px;
  border-radius: 8px;
  background: #fef2f2;
  color: #b91c1c;
  font-size: 13px;
}

.inline-error {
  font-size: 12px;
  color: #b91c1c;
  margin: 0 0 8px;
}

.muted {
  font-size: 13px;
  color: #999;
}

.ins-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ins-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  padding: 8px 10px;
  background: #f9fafb;
  border-radius: 8px;
}

.ins-type {
  font-weight: 500;
  color: #333;
}

.ins-status {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 999px;
  background: #f3f4f6;
  color: #6b7280;
}

.ins-status.ok {
  background: rgba(25, 137, 250, 0.12);
  color: #1989fa;
}

.ins-no {
  font-size: 12px;
  color: #888;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 4px;
}

.primary-btn {
  border: none;
  border-radius: 999px;
  padding: 10px 22px;
  font-size: 14px;
  background: #1989fa;
  color: #ffffff;
  cursor: pointer;
}

.primary-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.ghost-btn {
  border: 1px solid #d1d5db;
  border-radius: 999px;
  padding: 10px 18px;
  font-size: 14px;
  background: #fff;
  color: #374151;
  cursor: pointer;
}

.danger-btn {
  border: 1px solid #fecaca;
  border-radius: 999px;
  padding: 10px 18px;
  font-size: 14px;
  background: #fff;
  color: #b91c1c;
  cursor: pointer;
}
</style>
