<template>
  <div class="home-page">
    <header class="hero">
      <div class="hero-bg" aria-hidden="true" />
      <div class="hero-inner">
        <p class="hero-kicker">智慧政务服务平台</p>
        <h1 class="hero-title">您好，{{ greetingName }}</h1>
        <p class="hero-sub">
          <span class="hero-date">{{ dateLine }}</span>
          <span v-if="maskedId" class="hero-id"> · 证件尾号 {{ maskedId }}</span>
        </p>
        <div class="hero-search" role="search" @keydown.enter.prevent="goServiceHall">
          <span class="search-icon" aria-hidden="true">🔍</span>
          <input
            v-model="searchKeyword"
            class="search-input"
            type="search"
            enterkeyhint="search"
            placeholder="搜索办事事项，回车进入办事大厅"
            autocomplete="off"
          />
        </div>
      </div>
    </header>

    <section class="block block-first">
      <div class="block-head">
        <h2 class="block-title">常用服务</h2>
        <router-link class="block-link" to="/service-hall">更多</router-link>
      </div>
      <div class="fav-grid">
        <router-link
          v-for="item in favoriteServices"
          :key="item.path"
          :to="item.path"
          class="fav-tile"
        >
          <span class="fav-icon">{{ item.icon }}</span>
          <span class="fav-label">{{ item.label }}</span>
        </router-link>
      </div>
    </section>

    <section class="block">
      <div class="block-head">
        <h2 class="block-title">办事分类</h2>
      </div>
      <div class="cat-grid">
        <router-link
          v-for="cat in categories"
          :key="cat.id"
          to="/service-hall"
          class="cat-card"
        >
          <span class="cat-icon">{{ cat.icon }}</span>
          <div class="cat-text">
            <span class="cat-title">{{ cat.title }}</span>
            <span class="cat-desc">{{ cat.blurb }}</span>
          </div>
          <span class="cat-arrow" aria-hidden="true">›</span>
        </router-link>
      </div>
    </section>

    <section class="notice card">
      <div class="notice-icon" aria-hidden="true">📣</div>
      <div class="notice-body">
        <p class="notice-title">温馨提示</p>
        <p class="notice-text">
          本平台为政务服务仿真环境，办理结果以主管单位系统为准。办理前请核对本人信息，涉及缴费、合同签署等业务请谨慎操作。
        </p>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '@/composables/useAuth'

const router = useRouter()
const { getUser } = useAuth()

const searchKeyword = ref('')

const greetingName = computed(() => {
  const n = getUser()?.name?.trim()
  return n || '市民朋友'
})

const maskedId = computed(() => {
  const id = getUser()?.idNumber?.trim() || ''
  if (id.length < 4) return ''
  return id.slice(-4)
})

const dateLine = ref('')

function refreshDateLine() {
  const d = new Date()
  const w = ['日', '一', '二', '三', '四', '五', '六']
  dateLine.value = `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 星期${w[d.getDay()]}`
}

let dateTimer: number | undefined

const favoriteServices = [
  { path: '/service-hall/social-medical/item1', label: '医保查询', icon: '🏥' },
  { path: '/service-hall/social-medical/item2', label: '社保服务', icon: '📗' },
  { path: '/service-hall/housing-construction/item1', label: '公积金', icon: '🏦' },
  { path: '/service-hall/employment-talent/item2', label: '招聘市场', icon: '💼' },
  { path: '/service-hall/tax-finance/item1', label: '个税查询', icon: '💰' },
  { path: '/service-hall/household-immigration/item3', label: '护照申办', icon: '🛫' },
  { path: '/service-hall/business/item2', label: '企业管理', icon: '🏢' },
  { path: '/service-hall/employment-talent/item3', label: '我的申请', icon: '📩' },
] as const

const categories = [
  {
    id: 'social-medical',
    title: '社保和医保',
    icon: '🏥',
    blurb: '医保查询 · 社保 · 报销',
  },
  {
    id: 'tax-finance',
    title: '税收和财务',
    icon: '💰',
    blurb: '个税 · 汇算 · 发票',
  },
  {
    id: 'household-immigration',
    title: '户籍和出入境',
    icon: '🛂',
    blurb: '落户 · 迁移 · 护照',
  },
  {
    id: 'housing-construction',
    title: '住房和建设',
    icon: '🏠',
    blurb: '公积金 · 不动产 · 保障房',
  },
  {
    id: 'business',
    title: '营商和工商',
    icon: '🏛️',
    blurb: '企业注册 · 管理 · 招聘',
  },
  {
    id: 'employment-talent',
    title: '就业和人才',
    icon: '🎓',
    blurb: '人才认证 · 招聘 · 投递',
  },
] as const

function goServiceHall() {
  router.push({
    path: '/service-hall',
    query: searchKeyword.value.trim() ? { q: searchKeyword.value.trim() } : undefined,
  })
}

onMounted(() => {
  refreshDateLine()
  dateTimer = window.setInterval(refreshDateLine, 60_000)
})

onUnmounted(() => {
  if (dateTimer !== undefined) window.clearInterval(dateTimer)
})
</script>

<style scoped>
.home-page {
  min-height: 100%;
  padding: 0 0 24px;
  background: #f5f6f7;
  box-sizing: border-box;
}

.hero {
  position: relative;
  padding: 20px 16px 24px;
  overflow: hidden;
  color: #fff;
}

.hero-bg {
  position: absolute;
  inset: 0;
  background: linear-gradient(145deg, #3aa0ff 0%, #1989fa 45%, #0b6fde 100%);
}

.hero-bg::after {
  content: '';
  position: absolute;
  right: -20%;
  top: -40%;
  width: 70%;
  height: 140%;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.18) 0%, transparent 65%);
  pointer-events: none;
}

.hero-inner {
  position: relative;
  z-index: 1;
  max-width: 720px;
  margin: 0 auto;
}

.hero-kicker {
  margin: 0 0 6px;
  font-size: 13px;
  opacity: 0.92;
  letter-spacing: 0.02em;
}

.hero-title {
  margin: 0 0 8px;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.25;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
}

.hero-sub {
  margin: 0 0 16px;
  font-size: 13px;
  opacity: 0.9;
  line-height: 1.4;
}

.hero-id {
  opacity: 0.85;
}

.hero-search {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.95);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.1);
}

.search-icon {
  font-size: 16px;
  opacity: 0.55;
  flex-shrink: 0;
}

.search-input {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  font-size: 14px;
  color: #333;
  outline: none;
}

.search-input::placeholder {
  color: #94a3b8;
}

.card {
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
}

.block-first {
  margin-top: 12px;
}

.block {
  margin: 0 12px 14px;
}

.block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  padding: 0 2px;
}

.block-title {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: #1e293b;
}

.block-link {
  font-size: 13px;
  color: #1989fa;
  text-decoration: none;
  font-weight: 500;
}

.block-link:hover {
  text-decoration: underline;
}

.fav-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

@media (max-width: 360px) {
  .fav-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.fav-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 8px;
  background: #fff;
  border-radius: 12px;
  text-decoration: none;
  color: #334155;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  border: 1px solid rgba(226, 232, 240, 0.9);
  transition: border-color 0.15s, box-shadow 0.15s;
}

.fav-tile:hover,
.fav-tile:focus-visible {
  border-color: #93c5fd;
  box-shadow: 0 4px 12px rgba(25, 137, 250, 0.12);
}

.fav-icon {
  font-size: 22px;
  line-height: 1;
}

.fav-label {
  font-size: 11px;
  font-weight: 500;
  text-align: center;
  line-height: 1.25;
}

.cat-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.cat-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 14px;
  background: #fff;
  border-radius: 12px;
  text-decoration: none;
  color: inherit;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  border: 1px solid rgba(226, 232, 240, 0.9);
  transition: border-color 0.15s, box-shadow 0.15s;
}

.cat-card:hover,
.cat-card:focus-visible {
  border-color: #7dd3fc;
  box-shadow: 0 4px 14px rgba(25, 137, 250, 0.1);
}

.cat-icon {
  font-size: 28px;
  line-height: 1;
  flex-shrink: 0;
}

.cat-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cat-title {
  font-size: 15px;
  font-weight: 600;
  color: #1e293b;
}

.cat-desc {
  font-size: 12px;
  color: #64748b;
}

.cat-arrow {
  font-size: 22px;
  color: #cbd5e1;
  flex-shrink: 0;
  line-height: 1;
}

.notice {
  margin: 0 12px;
  padding: 14px 16px;
  display: flex;
  gap: 12px;
  align-items: flex-start;
  border: 1px solid #e2e8f0;
}

.notice-icon {
  font-size: 22px;
  flex-shrink: 0;
}

.notice-body {
  min-width: 0;
}

.notice-title {
  margin: 0 0 6px;
  font-size: 14px;
  font-weight: 600;
  color: #334155;
}

.notice-text {
  margin: 0;
  font-size: 12px;
  color: #64748b;
  line-height: 1.55;
}
</style>
