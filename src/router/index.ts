import { createRouter, createWebHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'
import TabBarLayout from '@/layouts/TabBarLayout.vue'
import { useAuth } from '@/composables/useAuth'

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/auth/Login.vue'),
    meta: { title: '登录', requiresAuth: false },
  },
  {
    path: '/register',
    name: 'Register',
    component: () => import('@/views/auth/Register.vue'),
    meta: { title: '注册', requiresAuth: false },
  },
  {
    path: '/',
    component: TabBarLayout,
    redirect: '/home',
    meta: { requiresAuth: true },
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
      {
        path: 'service-hall/social-medical/item1',
        name: 'MedicalQuery',
        component: () => import('@/views/service-hall/sub/social-medical/MedicalQuery.vue'),
        meta: { title: '医保查询' },
      },
      {
        path: 'service-hall/social-medical/item2',
        name: 'SocialSecurityService',
        component: () => import('@/views/service-hall/sub/social-medical/SocialSecurityService.vue'),
        meta: { title: '社保服务' },
      },
      {
        path: 'service-hall/social-medical/item3',
        name: 'MedicalReimbursement',
        component: () => import('@/views/service-hall/sub/social-medical/MedicalReimbursement.vue'),
        meta: { title: '医保报销' },
      },
      {
        path: 'service-hall/tax-finance/item1',
        name: 'PersonalIncomeTaxQuery',
        component: () => import('@/views/service-hall/sub/tax-finance/PersonalIncomeTaxQuery.vue'),
        meta: { title: '个税查询' },
      },
      {
        path: 'service-hall/tax-finance/item2',
        name: 'IncomeTaxSettlement',
        component: () => import('@/views/service-hall/sub/tax-finance/IncomeTaxSettlement.vue'),
        meta: { title: '所得税汇算' },
      },
      {
        path: 'service-hall/tax-finance/item3',
        name: 'VatInvoiceClaimSimulation',
        component: () => import('@/views/service-hall/sub/tax-finance/VatInvoiceClaimSimulation.vue'),
        meta: { title: '增值税发票申领' },
      },
      {
        path: 'service-hall/household-immigration/item1',
        name: 'NewbornRegistration',
        component: () => import('@/views/service-hall/sub/household-immigration/NewbornRegistration.vue'),
        meta: { title: '新生儿落户' },
      },
      {
        path: 'service-hall/household-immigration/item2',
        name: 'HouseholdMigration',
        component: () => import('@/views/service-hall/sub/household-immigration/HouseholdMigration.vue'),
        meta: { title: '户口迁移' },
      },
      {
        path: 'service-hall/household-immigration/item3',
        name: 'PassportApplication',
        component: () => import('@/views/service-hall/sub/household-immigration/PassportApplication.vue'),
        meta: { title: '护照申办' },
      },
      {
        path: 'service-hall/household-immigration/item4',
        redirect: '/service-hall',
      },
      {
        path: 'service-hall/housing-construction/item1',
        name: 'HousingFundService',
        component: () => import('@/views/service-hall/sub/housing-construction/HousingFundService.vue'),
        meta: { title: '公积金服务' },
      },
      {
        path: 'service-hall/housing-construction/loan-apply',
        name: 'HousingFundLoanApply',
        component: () => import('@/views/service-hall/sub/housing-construction/HousingFundLoanApply.vue'),
        meta: { title: '公积金贷款申请' },
      },
      {
        path: 'service-hall/housing-construction/withdraw-apply',
        name: 'HousingFundWithdrawApply',
        component: () => import('@/views/service-hall/sub/housing-construction/HousingFundWithdrawApply.vue'),
        meta: { title: '公积金提取申请' },
      },
      {
        path: 'service-hall/housing-construction/loan-query',
        name: 'HousingFundLoanQuery',
        component: () => import('@/views/service-hall/sub/housing-construction/HousingFundLoanQuery.vue'),
        meta: { title: '公积金贷款查询' },
      },
      {
        path: 'service-hall/housing-construction/item2',
        name: 'RealEstateRegistration',
        component: () => import('@/views/service-hall/sub/housing-construction/RealEstateRegistration.vue'),
        meta: { title: '不动产登记' },
      },
      {
        path: 'service-hall/housing-construction/item3',
        name: 'AffordableHousingQualification',
        component: () => import('@/views/service-hall/sub/housing-construction/AffordableHousingQualification.vue'),
        meta: { title: '保障性住房资格认证' },
      },
      {
        path: 'service-hall/business/item1',
        name: 'EnterpriseRegistration',
        component: () => import('@/views/service-hall/sub/business/EnterpriseRegistration.vue'),
        meta: { title: '企业注册' },
      },
      {
        path: 'service-hall/business/item2',
        name: 'EnterpriseManagement',
        component: () => import('@/views/service-hall/sub/business/EnterpriseManagement.vue'),
        meta: { title: '企业管理' },
      },
      {
        path: 'service-hall/business/item3',
        name: 'RecruitmentPublish',
        component: () => import('@/views/service-hall/sub/business/RecruitmentPublish.vue'),
        meta: { title: '招聘公布' },
      },
      {
        path: 'service-hall/employment-talent/item1',
        name: 'TalentLevelCertification',
        component: () => import('@/views/service-hall/sub/employment-talent/TalentLevelCertification.vue'),
        meta: { title: '人才等级认证' },
      },
      {
        path: 'service-hall/employment-talent/item2',
        name: 'JobMarket',
        component: () => import('@/views/service-hall/sub/employment-talent/JobMarket.vue'),
        meta: { title: '招聘市场' },
      },
      {
        path: 'service-hall/employment-talent/item3',
        name: 'MyJobApplications',
        component: () => import('@/views/service-hall/sub/employment-talent/MyJobApplications.vue'),
        meta: { title: '我的申请' },
      },
    ],
  },
  {
    path: '/service-hall/:category/:service',
    name: 'ServiceDetail',
    component: () => import('@/views/service-hall/ServiceDetailPlaceholder.vue'),
    meta: { title: '服务详情' },
  },
  // 衍生界面路由可在此扩展，例如：
  // { path: '/home/detail', component: () => import('@/views/home/sub/Detail.vue') },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach((to, _from, next) => {
  const { isLoggedIn } = useAuth()
  const needAuth = to.matched.some(r => r.meta?.requiresAuth !== false)
  if (needAuth && !isLoggedIn()) {
    next({ name: 'Login', query: { redirect: to.fullPath } })
    return
  }
  next()
})

export default router
