<template>
  <div class="hk-page">
    <div class="hk-layout">
      <aside class="hk-sider" aria-label="事项导航">
        <button
          type="button"
          class="menu-item"
          :class="{ active: panel === 'business' }"
          @click="setPanel('business')"
        >
          <span class="menu-icon" aria-hidden="true">📋</span>
          <span class="menu-label">业务办理</span>
        </button>
        <button
          type="button"
          class="menu-item"
          :class="{ active: panel === 'progress' }"
          @click="setPanel('progress')"
        >
          <span class="menu-icon" aria-hidden="true">🔎</span>
          <span class="menu-label">进度查询</span>
        </button>
      </aside>

      <main class="hk-content">
        <div class="hk-content-stack">
          <section class="user-strip card">
            <div class="user-main">
              <div class="user-name-row">
                <span class="user-name">{{ displayName }}</span>
                <span class="user-badge">{{ businessTitle }}</span>
              </div>
              <div class="user-sub">
                <span>身份证：{{ maskedIdNumber }}</span>
              </div>
            </div>
          </section>

          <div class="scroll-region">
            <div v-show="panel === 'business'" class="scroll-inner">
              <slot name="business" />
            </div>
            <div v-show="panel === 'progress'" class="scroll-inner">
              <HouseholdImmigrationProgressPanel
                ref="progressRef"
                :fixed-service-type="progressServiceType"
                embedded
                hide-user-card
              />
            </div>
          </div>
        </div>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { HukouServiceType } from '@/api/hukouImmigration'
import HouseholdImmigrationProgressPanel from './HouseholdImmigrationProgressPanel.vue'
import { useAuth } from '@/composables/useAuth'

defineProps<{
  businessTitle: string
  progressServiceType: HukouServiceType
}>()

const { getUser } = useAuth()

type Panel = 'business' | 'progress'
const panel = ref<Panel>('business')
const progressRef = ref<{ loadList: () => void | Promise<void> } | null>(null)

const displayName = computed(() => getUser()?.name?.trim() || '登录用户')
const maskedIdNumber = computed(() => {
  const id = getUser()?.idNumber || ''
  if (!id) return '—'
  if (id.length <= 8) return id
  return `${'*'.repeat(Math.max(0, id.length - 4))}${id.slice(-4)}`
})

function setPanel(p: Panel) {
  panel.value = p
}

watch(panel, p => {
  if (p === 'progress') {
    queueMicrotask(() => progressRef.value?.loadList())
  }
})

defineExpose({ panel, setPanel })
</script>

<style scoped>
/* 与 SocialSecurityService.vue（社保服务）侧栏布局对齐：整页灰底、左侧白卡片侧栏、横向 menu-item */
.hk-page {
  height: 100%;
  min-height: 100%;
  background: #f5f6f7;
  padding: 12px 16px 16px;
  box-sizing: border-box;
  overflow: hidden;
}

.hk-layout {
  height: 100%;
  display: flex;
  gap: 12px;
  min-height: 0;
}

.hk-sider {
  flex: 0 0 220px;
  background: #ffffff;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  align-self: stretch;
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
  font: inherit;
}

.menu-item.active {
  background: #e8f4ff;
  border-color: #b9dcff;
}

.menu-icon {
  font-size: 18px;
  line-height: 1;
}

.menu-label {
  font-size: 14px;
  font-weight: 600;
}

.hk-content {
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  display: flex;
}

.hk-content-stack {
  flex: 1;
  min-height: 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.user-strip {
  flex: 0 0 auto;
  margin-bottom: 0;
  padding: 10px 12px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.user-strip .user-name-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.user-name {
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.user-badge {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(37, 99, 235, 0.12);
  color: #2563eb;
}

.user-sub {
  margin-top: 6px;
  font-size: 12px;
  color: #888;
}

.scroll-region {
  flex: 1;
  min-height: 0;
  margin-top: 12px;
  overflow-y: auto;
  overflow-x: hidden;
  -webkit-overflow-scrolling: touch;
  padding-right: 2px;
  box-sizing: border-box;
}

.scroll-inner {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: min-content;
}

@media (max-width: 720px) {
  .hk-layout {
    flex-direction: column;
  }

  .hk-sider {
    flex: 0 0 auto;
  }
}
</style>
