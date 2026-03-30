<template>
  <aside class="hf-sider">
    <router-link
      class="menu-item"
      :class="{ active: isActive('/service-hall/housing-construction/item1') }"
      to="/service-hall/housing-construction/item1"
    >
      <span class="menu-icon">📘</span>
      <span class="menu-label">账户查询</span>
    </router-link>
    <router-link
      class="menu-item"
      :class="{ active: isActive('/service-hall/housing-construction/withdraw-apply') }"
      to="/service-hall/housing-construction/withdraw-apply"
    >
      <span class="menu-icon">💸</span>
      <span class="menu-label">提取申请</span>
    </router-link>
    <router-link
      class="menu-item"
      :class="{ active: isActive('/service-hall/housing-construction/loan-apply') }"
      to="/service-hall/housing-construction/loan-apply"
    >
      <span class="menu-icon">🏦</span>
      <span class="menu-label">贷款申请</span>
    </router-link>
    <router-link
      class="menu-item"
      :class="{ active: isActive('/service-hall/housing-construction/loan-query') }"
      to="/service-hall/housing-construction/loan-query"
    >
      <span class="menu-icon">🔎</span>
      <span class="menu-label">贷款查询</span>
    </router-link>
  </aside>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'

const route = useRoute()

function isActive(path: string): boolean {
  return route.path === path
}
</script>

<style scoped>
.hf-sider { flex: 0 0 220px; background: #fff; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,.06); padding: 10px; display: flex; flex-direction: column; gap: 8px; position: relative; z-index: 2; }
.menu-item { width: 100%; border: 1px solid #eef2f7; background: #f8fafc; border-radius: 10px; padding: 10px 12px; display: flex; gap: 8px; text-align: left; text-decoration: none; color: #334155; box-sizing: border-box; }
.menu-item.active { background: #e8f4ff; border-color: #93c5fd; color: #1d4ed8; font-weight: 600; }
.menu-label { font-size: 14px; font-weight: 600; }

@media (max-width: 720px) {
  .hf-sider { flex: 0 0 auto; }
}
</style>
