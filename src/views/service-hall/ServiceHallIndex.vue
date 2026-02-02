<template>
  <div class="service-hall-index">
    <h2 class="page-title">办事大厅</h2>
    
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
</template>

<script setup lang="ts">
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
      { path: '/service-hall/social-medical/item1', label: '待定', icon: '📋' },
      { path: '/service-hall/social-medical/item2', label: '待定', icon: '📋' },
      { path: '/service-hall/social-medical/item3', label: '待定', icon: '📋' },
    ],
  },
  {
    id: 'tax-finance',
    title: '税收和财务',
    icon: '💰',
    items: [
      { path: '/service-hall/tax-finance/item1', label: '待定', icon: '📋' },
      { path: '/service-hall/tax-finance/item2', label: '待定', icon: '📋' },
      { path: '/service-hall/tax-finance/item3', label: '待定', icon: '📋' },
    ],
  },
  {
    id: 'household-immigration',
    title: '户籍和出入境',
    icon: '🛂',
    items: [
      { path: '/service-hall/household-immigration/item1', label: '待定', icon: '📋' },
      { path: '/service-hall/household-immigration/item2', label: '待定', icon: '📋' },
      { path: '/service-hall/household-immigration/item3', label: '待定', icon: '📋' },
    ],
  },
  {
    id: 'business',
    title: '营商和工商',
    icon: '🏢',
    items: [
      { path: '/service-hall/business/item1', label: '待定', icon: '📋' },
      { path: '/service-hall/business/item2', label: '待定', icon: '📋' },
      { path: '/service-hall/business/item3', label: '待定', icon: '📋' },
    ],
  },
  {
    id: 'housing-construction',
    title: '住房和建设',
    icon: '🏠',
    items: [
      { path: '/service-hall/housing-construction/item1', label: '待定', icon: '📋' },
      { path: '/service-hall/housing-construction/item2', label: '待定', icon: '📋' },
      { path: '/service-hall/housing-construction/item3', label: '待定', icon: '📋' },
    ],
  },
  {
    id: 'employment-talent',
    title: '就业和人才',
    icon: '💼',
    items: [
      { path: '/service-hall/employment-talent/item1', label: '待定', icon: '📋' },
      { path: '/service-hall/employment-talent/item2', label: '待定', icon: '📋' },
      { path: '/service-hall/employment-talent/item3', label: '待定', icon: '📋' },
    ],
  },
]
</script>

<style scoped>
.service-hall-index {
  padding: 16px;
  min-height: 100%;
  background: #f5f6f7;
}

.page-title {
  font-size: 20px;
  font-weight: 600;
  color: #333;
  margin: 0 0 16px 0;
  text-align: center;
}

.sections-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.section-card {
  background: #fff;
  border-radius: 12px;
  padding: 14px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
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
}

.section-icon {
  font-size: 22px;
}

.nav-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.nav-item {
  display: flex;
  align-items: center;
  padding: 10px 12px;
  background: #f8f9fa;
  border-radius: 8px;
  text-decoration: none;
  color: #333;
  transition: background 0.2s;
}

.nav-item:hover {
  background: #e8f4ff;
}

.nav-icon {
  font-size: 16px;
  margin-right: 8px;
}

.nav-label {
  font-size: 14px;
}

/* 响应式：小屏幕单列 */
@media (max-width: 480px) {
  .sections-grid {
    grid-template-columns: 1fr;
  }
}
</style>
