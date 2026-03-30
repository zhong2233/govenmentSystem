<template>
  <div class="service-hall-index">
    <div class="content">
      <div class="left">
        <div class="sections-grid">
          <div
            v-for="section in sections"
            :key="section.id"
            class="section-card"
          >
            <h3 class="section-title">
              <span class="section-icon">{{ section.icon }}</span>
              {{ section.title }}
            </h3>
            <div class="nav-list">
              <router-link
                v-for="item in section.items"
                :key="item.path"
                :to="item.path"
                class="nav-item"
              >
                <span class="nav-icon">{{ item.icon }}</span>
                <span class="nav-label">{{ item.label }}</span>
              </router-link>
            </div>
          </div>
        </div>
      </div>
      <aside class="right-panel">
        <div class="profile-card">
          <div class="avatar">👤</div>
          <div class="name">{{ displayName }}</div>
          <div class="id-number">身份证：{{ maskedIdNumber }}</div>
          <div class="line"></div>
          <div class="meta">
            <div class="row">
              <span class="label">参保类型</span>
              <span class="value">{{ primaryInsuranceType }}</span>
            </div>
            <div class="row">
              <span class="label">参保状态</span>
              <span
                class="value"
                :class="{ ok: isInsuranceActive }"
              >{{ primaryInsuranceStatus }}</span>
            </div>
            <div class="row">
              <span class="label">参保地</span>
              <span class="value">{{ residenceDisplay }}</span>
            </div>
          </div>
          <div v-if="loading" class="tip">档案加载中…</div>
          <div v-else-if="loadError" class="tip tip-error">{{ loadError }}</div>
          <div v-else class="tip">参保信息来自个人档案接口</div>
          <button type="button" class="logout-btn" @click="onLogout">退出登录</button>
        </div>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HttpError } from '../../api/client'
import {
  fetchProfile,
  insuranceStatusLabel,
  insuranceTypeLabel,
  type ProfilePayload,
} from '../../api/profile'
import { useAuth } from '../../composables/useAuth'

const router = useRouter()
const route = useRoute()
const { getUser, getToken, logout } = useAuth()

const profilePayload = ref<ProfilePayload | null>(null)
const loading = ref(false)
const loadError = ref('')

const primaryInsurance = computed(() => {
  const list = profilePayload.value?.insuranceAccounts
  if (!list?.length) return null
  return list[0]
})

const primaryInsuranceType = computed(() => {
  const acc = primaryInsurance.value
  if (!acc) return '—'
  return insuranceTypeLabel(acc.insuranceType)
})

const primaryInsuranceStatus = computed(() => {
  const acc = primaryInsurance.value
  if (!acc) return '—'
  return insuranceStatusLabel(acc.status)
})

const isInsuranceActive = computed(() => primaryInsurance.value?.status === 'ACTIVE')

const residenceDisplay = computed(() => {
  const p = profilePayload.value?.profile?.residencePlace?.trim()
  return p || '—'
})

async function loadProfile() {
  if (!getToken()) {
    loadError.value = '请先登录（需有效 Token）'
    profilePayload.value = null
    return
  }
  loading.value = true
  loadError.value = ''
  try {
    profilePayload.value = await fetchProfile()
  } catch (e) {
    profilePayload.value = null
    if (e instanceof HttpError && e.status === 401) {
      logout()
      router.replace({ name: 'Login', query: { redirect: route.fullPath } })
      return
    }
    loadError.value = e instanceof Error ? e.message : '加载个人档案失败'
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  void loadProfile()
})

const maskedIdNumber = computed(() => {
  const id = getUser()?.idNumber || ''
  if (!id) return '—'
  if (id.length <= 8) return id
  return `${'*'.repeat(Math.max(0, id.length - 4))}${id.slice(-4)}`
})

const displayName = computed(() => {
  const u = getUser()
  if (!u?.idNumber) return '未登录'
  return u.name?.trim() || '登录用户'
})

function onLogout() {
  logout()
  router.replace('/login')
}

interface NavItem {
  path: string
  label: string
  icon: string
}

interface Section {
  id: string
  title: string
  icon: string
  items: NavItem[]
}

const sections: Section[] = [
  {
    id: 'social-medical',
    title: '社保和医保',
    icon: '🏥',
    items: [
      { path: '/service-hall/social-medical/item1', label: '医保查询', icon: '📋' },
      { path: '/service-hall/social-medical/item2', label: '社保服务', icon: '📋' },
      { path: '/service-hall/social-medical/item3', label: '医保报销', icon: '📋' },
    ],
  },
  {
    id: 'tax-finance',
    title: '税收和财务',
    icon: '💰',
    items: [
      { path: '/service-hall/tax-finance/item1', label: '个税查询', icon: '📋' },
      { path: '/service-hall/tax-finance/item2', label: '所得税汇算', icon: '📋' },
      { path: '/service-hall/tax-finance/item3', label: '增值税发票申领', icon: '📄' },
    ],
  },
  {
    id: 'household-immigration',
    title: '户籍和出入境',
    icon: '🛂',
    items: [
      { path: '/service-hall/household-immigration/item1', label: '新生儿落户', icon: '👶' },
      { path: '/service-hall/household-immigration/item2', label: '户口迁移', icon: '🏠' },
      { path: '/service-hall/household-immigration/item3', label: '护照申办', icon: '🛫' },
    ],
  },
  {
    id: 'business',
    title: '营商和工商',
    icon: '🏢',
    items: [
      { path: '/service-hall/business/item1', label: '企业注册', icon: '📝' },
      { path: '/service-hall/business/item2', label: '企业管理', icon: '🏛️' },
      { path: '/service-hall/business/item3', label: '招聘公布', icon: '📢' },
    ],
  },
  {
    id: 'housing-construction',
    title: '住房和建设',
    icon: '🏠',
    items: [
      { path: '/service-hall/housing-construction/item1', label: '公积金服务', icon: '🏦' },
      { path: '/service-hall/housing-construction/item2', label: '不动产登记', icon: '🏘️' },
      { path: '/service-hall/housing-construction/item3', label: '保障性住房资格认证', icon: '🛡️' },
    ],
  },
  {
    id: 'employment-talent',
    title: '就业和人才',
    icon: '💼',
    items: [
      { path: '/service-hall/employment-talent/item1', label: '人才等级认证', icon: '🎓' },
      { path: '/service-hall/employment-talent/item2', label: '招聘市场', icon: '🔍' },
      { path: '/service-hall/employment-talent/item3', label: '我的申请', icon: '📩' },
    ],
  },
]
</script>

<style scoped>
.service-hall-index {
  padding: 12px 20px;
  height: 100%;
  min-height: 100%;
  background: #f5f6f7;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  overflow: hidden;
}

.content {
  display: flex;
  gap: 12px;
  flex: 1;
  min-height: 0;
  padding-bottom: 12px;
  overflow: hidden;
}
.left {
  flex: 1;
  min-width: 0;
  display: flex;
  min-height: 0;
  overflow: hidden;
}
.right-panel {
  flex: 0 0 18%;
  width: auto;
  display: flex;
  min-height: 0;
}

.sections-grid {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  grid-template-rows: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.section-card {
  background: #fff;
  border-radius: 12px;
  padding: 14px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.section-title {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 18px;
  font-weight: 600;
  color: #1989fa;
  margin: 0 0 12px 0;
  padding-bottom: 8px;
  border-bottom: 1px solid #eee;
  flex: 0 0 auto;
}

.section-icon {
  font-size: 22px;
}

.nav-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
  min-height: 0;
}

.nav-item {
  display: flex;
  align-items: center;
  padding: clamp(8px, 1.2vh, 12px) clamp(10px, 1.2vw, 12px);
  background: #f8f9fa;
  border-radius: 8px;
  text-decoration: none;
  color: #333;
  transition: background 0.2s;
  min-width: 0;
  flex: 1;
}

.nav-item:hover {
  background: #e8f4ff;
}

.nav-icon {
  font-size: clamp(14px, 1.2vw, 16px);
  margin-right: 8px;
}

.nav-label {
  font-size: clamp(12px, 1.1vw, 14px);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 响应式：小屏幕单列 */
@media (max-width: 480px) {
  .content {
    flex-direction: column;
  }
  .right-panel {
    width: 100%;
    flex: 0 0 auto;
  }
  .sections-grid {
    grid-template-columns: 1fr;
  }
}

/* 右侧信息卡样式 */
.profile-card {
  background: #fff;
  border-radius: 12px;
  padding: 12px 10px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.06);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  flex: 1;
  width: 100%;
  box-sizing: border-box;
}
.avatar {
  font-size: 30px;
}
.name {
  font-size: 15px;
  font-weight: 600;
  color: #333;
}
.id-number {
  font-size: 11px;
  color: #666;
  text-align: center;
  word-break: break-all;
}
.line {
  width: 100%;
  height: 1px;
  background: #eee;
  margin: 6px 0;
}
.meta {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.row {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  gap: 8px;
}
.label {
  color: #666;
  flex: 0 0 auto;
}
.value {
  color: #333;
  text-align: right;
  word-break: break-word;
  min-width: 0;
}
.value.ok {
  color: #16a34a;
}
.tip {
  margin-top: 6px;
  font-size: 11px;
  color: #999;
  text-align: center;
}
.tip-error {
  color: #ee0a24;
}

.logout-btn {
  margin-top: 12px;
  width: 100%;
  padding: 8px 12px;
  border: 1px solid #fca5a5;
  border-radius: 8px;
  background: #fff;
  color: #dc2626;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.logout-btn:hover {
  background: #fef2f2;
}
</style>
