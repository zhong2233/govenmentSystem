<template>
  <nav class="tab-bar">
    <router-link
      v-for="item in tabs"
      :key="item.path"
      :to="item.path"
      class="tab-item"
      active-class="active"
    >
      <span class="tab-icon">{{ item.icon }}</span>
      <span class="tab-label">{{ item.label }}</span>
    </router-link>
  </nav>
</template>

<script lang="ts">
export default {
  name: 'TabBar',
}
</script>

<script setup lang="ts">
const tabs = [
  { path: '/home', label: '首页', icon: '🏠' },
  { path: '/service-hall', label: '办事大厅', icon: '🏛️' },
  { path: '/profile', label: '个人中心', icon: '👤' },
  { path: '/ai-assistant', label: 'AI助手', icon: '🤖' },
]
</script>

<style scoped>
.tab-bar {
  display: flex;
  justify-content: space-around;
  align-items: center;
  height: 56px;
  background: #fff;
  border-top: 1px solid #eee;
  padding-bottom: env(safe-area-inset-bottom);
  flex-shrink: 0;
}
.tab-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 1;
  color: #666;
  text-decoration: none;
  font-size: 12px;
  padding: 4px 0;
  transition: color 0.2s;
}
.tab-item.active {
  color: #1989fa;
  font-weight: 500;
}
.tab-icon {
  font-size: 22px;
  margin-bottom: 2px;
}
.tab-label {
  font-size: 11px;
}
</style>
