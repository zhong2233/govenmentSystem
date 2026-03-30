<template>
  <header class="top-bar">
    <div class="top-bar-left">
      <button
        v-if="showBack"
        class="back-btn"
        type="button"
        @click="goBack"
      >
        ←
      </button>
      <span class="title-text">{{ title }}</span>
    </div>
    <div class="top-bar-center">
      <span class="time-text">{{ currentTime }}</span>
    </div>
    <div class="top-bar-right"></div>
  </header>
</template>

<script lang="ts">
export default {
  name: 'TopBar',
}
</script>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const baseTitle = '智慧政务服务平台'

const route = useRoute()
const router = useRouter()

const serviceNameMap: Record<string, string> = {
  'item1': '医保查询',
}

const isMainRoute = computed(() => {
  const name = route.name as string | undefined
  return name === 'Home' || name === 'ServiceHall' || name === 'Profile' || name === 'AiAssistant'
})

const title = computed(() => {
  if (isMainRoute.value) {
    return baseTitle
  }

  const serviceParam = route.params.service as string | undefined
  if (serviceParam && serviceNameMap[serviceParam]) {
    return serviceNameMap[serviceParam]
  }

  const metaTitle = route.meta?.title as string | undefined
  return metaTitle || baseTitle
})

const showBack = computed(() => !isMainRoute.value)

const currentTime = ref('')

function formatTime(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  const h = String(date.getHours()).padStart(2, '0')
  const min = String(date.getMinutes()).padStart(2, '0')
  const s = String(date.getSeconds()).padStart(2, '0')
  return `${y}-${m}-${d} ${h}:${min}:${s}`
}

let timer: number | undefined

onMounted(() => {
  currentTime.value = formatTime(new Date())
  timer = window.setInterval(() => {
    currentTime.value = formatTime(new Date())
  }, 1000)
})

onUnmounted(() => {
  if (timer !== undefined) {
    window.clearInterval(timer)
  }
})

function goBack() {
  if (route.path.startsWith('/service-hall/housing-construction/')) {
    router.push('/service-hall')
    return
  }
  router.back()
}
</script>

<style scoped>
.top-bar {
  height: 52px;
  display: flex;
  align-items: center;
  padding: 0 12px;
  background: #3aa0ff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
  z-index: 10;
  -webkit-app-region: drag;
  app-region: drag;
}

.top-bar-left,
.top-bar-center,
.top-bar-right {
  display: flex;
  align-items: center;
}

.top-bar-left {
  flex: 1;
}

.top-bar-center {
  flex: 1;
  justify-content: center;
}

.top-bar-right {
  flex: 1;
  justify-content: flex-end;
}

.back-btn {
  border: none;
  background: transparent;
  margin-right: 4px;
  cursor: pointer;
  font-size: 18px;
  line-height: 1;
  color: #ffffff;
  -webkit-app-region: no-drag;
  app-region: no-drag;
}

.title-text {
  font-size: 16px;
  font-weight: 600;
  color: #ffffff;
}

.time-text {
  font-size: 14px;
  color: #ffffff;
}
</style>

