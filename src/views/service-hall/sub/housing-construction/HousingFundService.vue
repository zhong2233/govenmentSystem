<template>
  <div class="hc-page">
    <div class="hc-layout">
      <HousingFundSidebar />

      <main class="hc-content">
        <section class="card">
          <div class="card-header"><span class="card-title">公积金账户查询（独立页面）</span></div>
          <div v-if="accountLoading" class="empty">加载中…</div>
          <div v-else-if="accountError" class="error-banner">{{ accountError }}</div>
          <div v-else-if="account" class="kv-list">
            <div class="kv"><span>账户号</span><strong>{{ account.accountNo }}</strong></div>
            <div class="kv"><span>账户状态</span><strong>{{ account.accountStatus }}</strong></div>
            <div class="kv"><span>账户余额</span><strong>￥ {{ account.balance }}</strong></div>
            <div class="kv"><span>缴存地</span><strong>{{ baseCityDisplay }}</strong></div>
            <div class="kv"><span>月缴存额</span><strong>￥ {{ account.monthlyContribution }}</strong></div>
          </div>
          <div class="actions"><button class="primary-btn" type="button" @click="loadAccount">刷新账户</button></div>
        </section>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { fetchHousingFundAccount, type HousingFundAccount } from '@/api/housingConstruction'
import HousingFundSidebar from './HousingFundSidebar.vue'

const account = ref<HousingFundAccount | null>(null)
const accountLoading = ref(false)
const accountError = ref('')

const baseCityDisplay = computed(() => {
  const baseCity = account.value?.baseCity
  if (!baseCity) return '—'
  if (typeof baseCity === 'string') return baseCity
  const name = (baseCity.name || '').trim()
  const code = (baseCity.code || '').trim()
  if (name && code) return `${name}（${code}）`
  return name || code || '—'
})

async function loadAccount() {
  accountLoading.value = true
  accountError.value = ''
  try {
    account.value = await fetchHousingFundAccount()
  } catch (e) {
    accountError.value = e instanceof Error ? e.message : '加载账户失败'
  } finally {
    accountLoading.value = false
  }
}

onMounted(() => {
  void loadAccount()
})
</script>

<style scoped>
.hc-page { height: 100%; min-height: 100%; background: #f5f6f7; padding: 12px 16px 16px; box-sizing: border-box; overflow: hidden; }
.hc-layout { height: 100%; display: flex; gap: 12px; min-height: 0; position: relative; }
.hc-content { flex: 1; min-width: 0; min-height: 0; overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch; position: relative; z-index: 1; }
.card { background: #fff; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,.06); padding: 14px; box-sizing: border-box; }
.card-header { border-bottom: 1px solid #eee; padding-bottom: 10px; margin-bottom: 12px; }
.card-title { font-size: 16px; font-weight: 600; color: #333; }
.kv-list { display: grid; gap: 8px; }
.kv { display: flex; justify-content: space-between; gap: 8px; font-size: 14px; color: #444; }
.actions { margin-top: 12px; }
.primary-btn { width: 100%; padding: 10px; border: none; border-radius: 10px; background: #2563eb; color: #fff; font-size: 14px; cursor: pointer; }
.error-banner { margin-top: 8px; background: rgba(220,38,38,.08); color: #b91c1c; padding: 8px 10px; border-radius: 8px; font-size: 13px; }
.empty { text-align: center; color: #999; padding: 20px 0; }

@media (max-width: 720px) {
  .hc-layout { flex-direction: column; }
}
</style>
