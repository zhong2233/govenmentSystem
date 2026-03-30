<template>
  <div class="hc-page">
    <div class="hc-layout">
      <HousingFundSidebar />

      <main class="hc-content">
        <section class="card">
          <div class="card-header">
            <span class="card-title">公积金贷款申请（独立页面）</span>
          </div>
          <p class="tip">规则：同一用户仅允许存在一笔未结清贷款（SUBMITTED/APPROVED/REPAYING）。</p>
          <div v-if="hasActiveLoan" class="error-banner">你当前已有一笔公积金贷款在办理/还款中，暂不可重复申请。</div>
          <div class="form-grid">
            <label class="field">
              <span class="label">贷款金额（元）</span>
              <input v-model="loanAmount" class="input" type="number" min="0" step="0.01" />
            </label>
            <label class="field">
              <span class="label">贷款期限（年）</span>
              <select v-model.number="loanYears" class="input">
                <option :value="10">10</option>
                <option :value="15">15</option>
                <option :value="20">20</option>
                <option :value="30">30</option>
              </select>
            </label>
            <label class="field">
              <span class="label">贷款用途</span>
              <select v-model="loanPurpose" class="input">
                <option value="">请选择</option>
                <option value="FIRST_HOME">首套住房</option>
                <option value="IMPROVEMENT">改善型住房</option>
              </select>
            </label>
            <label class="field full">
              <span class="label">房产地址</span>
              <input v-model="loanPropertyAddress" class="input" type="text" maxlength="200" />
            </label>
          </div>
          <p v-if="loanError" class="error-banner">{{ loanError }}</p>
          <div class="actions">
            <button class="primary-btn" type="button" :disabled="loanLoading || hasActiveLoan" @click="onSubmitLoan">
              {{ loanLoading ? '提交中…' : '提交贷款申请' }}
            </button>
          </div>
        </section>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { createHousingFundLoan, fetchHousingFundLoans } from '@/api/housingConstruction'
import HousingFundSidebar from './HousingFundSidebar.vue'

const router = useRouter()
const loanAmount = ref('')
const loanYears = ref(20)
const loanPurpose = ref('')
const loanPropertyAddress = ref('')
const loanLoading = ref(false)
const loanError = ref('')
const hasActiveLoan = ref(false)

async function loadActiveLoanState() {
  try {
    const p = await fetchHousingFundLoans({ page: 1, pageSize: 20 })
    hasActiveLoan.value = p.list.some(r => ['SUBMITTED', 'APPROVED', 'REPAYING'].includes(r.status))
  } catch {
    hasActiveLoan.value = false
  }
}

async function onSubmitLoan() {
  if (hasActiveLoan.value) return (loanError.value = '当前已有未结清贷款，不可重复申请')
  if (!loanAmount.value || Number(loanAmount.value) <= 0) return (loanError.value = '请输入合法贷款金额')
  if (!loanPurpose.value) return (loanError.value = '请选择贷款用途')
  if (!loanPropertyAddress.value.trim()) return (loanError.value = '请填写房产地址')
  loanError.value = ''
  loanLoading.value = true
  try {
    await createHousingFundLoan({
      amount: String(Number(loanAmount.value).toFixed(2)),
      years: loanYears.value,
      purpose: loanPurpose.value,
      propertyAddress: loanPropertyAddress.value.trim(),
    })
    router.push('/service-hall/housing-construction/loan-query')
  } catch (e) {
    loanError.value = e instanceof Error ? e.message : '提交失败'
  } finally {
    loanLoading.value = false
  }
}

onMounted(() => {
  void loadActiveLoanState()
})
</script>

<style scoped>
.hc-page { height: 100%; min-height: 100%; background: #f5f6f7; padding: 12px 16px 16px; box-sizing: border-box; overflow: hidden; }
.hc-layout { height: 100%; display: flex; gap: 12px; min-height: 0; position: relative; }
.hc-content { flex: 1; min-width: 0; min-height: 0; overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch; position: relative; z-index: 1; }
.card { background: #fff; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,.06); padding: 14px; }
.card-header { border-bottom: 1px solid #eee; padding-bottom: 10px; margin-bottom: 12px; }
.card-title { font-size: 16px; font-weight: 600; color: #333; }
.tip { margin: 0 0 12px; font-size: 12px; color: #666; }
.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 12px; }
.field { display: flex; flex-direction: column; gap: 4px; }
.field.full { grid-column: 1 / -1; }
.label { font-size: 12px; color: #666; }
.input { border: 1px solid #e5e5e5; border-radius: 8px; padding: 8px 10px; font-size: 14px; }
.actions { margin-top: 12px; }
.primary-btn { width: 100%; padding: 10px; border: none; border-radius: 10px; background: #2563eb; color: #fff; font-size: 14px; cursor: pointer; }
.error-banner { margin-top: 8px; background: rgba(220,38,38,.08); color: #b91c1c; padding: 8px 10px; border-radius: 8px; font-size: 13px; }
@media (max-width: 720px) {
  .hc-layout { flex-direction: column; }
  .form-grid { grid-template-columns: 1fr; }
}
</style>
