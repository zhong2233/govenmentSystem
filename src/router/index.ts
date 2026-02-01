import { createRouter, createWebHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'
import TabBarLayout from '@/layouts/TabBarLayout.vue'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: TabBarLayout,
    redirect: '/home',
    children: [
      {
        path: 'home',
        name: 'Home',
        component: () => import('@/views/home/HomeIndex.vue'),
        meta: { title: '首页' },
      },
      {
        path: 'service-hall',
        name: 'ServiceHall',
        component: () => import('@/views/service-hall/ServiceHallIndex.vue'),
        meta: { title: '办事大厅' },
      },
      {
        path: 'profile',
        name: 'Profile',
        component: () => import('@/views/profile/ProfileIndex.vue'),
        meta: { title: '个人中心' },
      },
      {
        path: 'ai-assistant',
        name: 'AiAssistant',
        component: () => import('@/views/ai-assistant/AiAssistantIndex.vue'),
        meta: { title: 'AI助手' },
      },
    ],
  },
  // 衍生界面路由可在此扩展，例如：
  // { path: '/home/detail', component: () => import('@/views/home/sub/Detail.vue') },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

export default router
