<template>
  <div class="page">
    <section class="card">
      <div class="card-header">
        <span class="card-title">不动产登记</span>
      </div>
      <div class="form-grid">
        <label class="field">
          <span class="label">不动产权证号</span>
          <input v-model="certificateNo" class="input" type="text" maxlength="50" />
        </label>
        <label class="field">
          <span class="label">城市编码</span>
          <input v-model="cityCode" class="input" type="text" maxlength="20" placeholder="例如 510100" />
        </label>
        <label class="field">
          <span class="label">城市名称</span>
          <input v-model="cityName" class="input" type="text" maxlength="40" />
        </label>
        <label class="field">
          <span class="label">区县</span>
          <input v-model="districtName" class="input" type="text" maxlength="40" />
        </label>
        <label class="field full">
          <span class="label">详细地址</span>
          <input v-model="address" class="input" type="text" maxlength="200" />
        </label>
        <label class="field">
          <span class="label">建筑面积（㎡）</span>
          <input v-model="areaSquareMeters" class="input" type="number" min="0" step="0.01" />
        </label>
        <label class="field">
          <span class="label">产权类型</span>
          <select v-model="ownershipType" class="input">
            <option value="">请选择</option>
            <option value="SOLE">单独所有</option>
            <option value="JOINT">共同共有</option>
          </select>
        </label>
      </div>
      <p v-if="submitError" class="error">{{ submitError }}</p>
      <div class="actions">
        <button class="primary-btn" :disabled="submitting" type="button" @click="onSubmit">
          {{ submitting ? '提交中…' : '提交登记' }}
        </button>
      </div>
    </section>

    <section class="card">
      <div class="card-header">
        <span class="card-title">已登记房产</span>
      </div>
      <p v-if="listError" class="error">{{ listError }}</p>
      <div v-if="loading" class="empty">加载中…</div>
      <div v-else-if="!list.length" class="empty">暂无登记记录</div>
      <div v-for="row in list" :key="row.id" class="item">
        <div class="main">{{ row.cityName }} · {{ row.address }}</div>
        <div class="sub">证号 {{ row.certificateNo }} · {{ row.areaSquareMeters }} ㎡ · {{ row.ownershipType }}</div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  createRealEstateProperty,
  fetchRealEstateProperties,
  type RealEstateProperty,
} from '@/api/housingConstruction'

const certificateNo = ref('')
const cityCode = ref('')
const cityName = ref('')
const districtName = ref('')
const address = ref('')
const areaSquareMeters = ref('')
const ownershipType = ref('')

const list = ref<RealEstateProperty[]>([])
const loading = ref(false)
const listError = ref('')
const submitting = ref(false)
const submitError = ref('')

function resetForm() {
  certificateNo.value = ''
  cityCode.value = ''
  cityName.value = ''
  districtName.value = ''
  address.value = ''
  areaSquareMeters.value = ''
  ownershipType.value = ''
}

async function loadList() {
  loading.value = true
  listError.value = ''
  try {
    const p = await fetchRealEstateProperties()
    list.value = p.list
  } catch (e) {
    listError.value = e instanceof Error ? e.message : '加载失败'
    list.value = []
  } finally {
    loading.value = false
  }
}

async function onSubmit() {
  if (!certificateNo.value.trim()) return (submitError.value = '请填写不动产权证号')
  if (!cityCode.value.trim() || !cityName.value.trim()) return (submitError.value = '请填写城市信息')
  if (!address.value.trim()) return (submitError.value = '请填写详细地址')
  if (!areaSquareMeters.value || Number(areaSquareMeters.value) <= 0) return (submitError.value = '请填写合法面积')
  if (!ownershipType.value) return (submitError.value = '请选择产权类型')
  submitError.value = ''
  submitting.value = true
  try {
    await createRealEstateProperty({
      certificateNo: certificateNo.value.trim(),
      cityCode: cityCode.value.trim(),
      cityName: cityName.value.trim(),
      districtName: districtName.value.trim() || undefined,
      address: address.value.trim(),
      areaSquareMeters: String(Number(areaSquareMeters.value).toFixed(2)),
      ownershipType: ownershipType.value,
    })
    resetForm()
    await loadList()
  } catch (e) {
    submitError.value = e instanceof Error ? e.message : '提交失败'
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  void loadList()
})
</script>

<style scoped>
.page { height: 100%; min-height: 0; overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch; background: #f5f6f7; padding: 16px 20px 20px; box-sizing: border-box; display: grid; grid-template-columns: 1fr; gap: 12px; width: 100%; }
.card { background: #fff; border-radius: 12px; padding: 14px; box-shadow: 0 2px 8px rgba(0,0,0,.06); }
.card-header { border-bottom: 1px solid #eee; padding-bottom: 10px; margin-bottom: 12px; }
.card-title { font-size: 16px; font-weight: 600; color: #333; }
.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 12px; }
.field { display: flex; flex-direction: column; gap: 4px; }
.field.full { grid-column: 1 / -1; }
.label { font-size: 12px; color: #666; }
.input { border: 1px solid #e5e5e5; border-radius: 8px; padding: 8px 10px; font-size: 14px; }
.actions { margin-top: 12px; }
.primary-btn { width: 100%; padding: 10px; border: none; border-radius: 10px; background: #2563eb; color: #fff; font-size: 14px; }
.error { color: #b91c1c; background: rgba(220,38,38,.08); border-radius: 8px; padding: 8px 10px; font-size: 13px; }
.empty { text-align: center; color: #999; padding: 18px 0; }
.item { padding: 10px 0; border-bottom: 1px solid #f2f2f2; }
.main { font-size: 14px; color: #333; }
.sub { margin-top: 2px; font-size: 12px; color: #888; }

@media (min-width: 1024px) {
  .page {
    grid-template-columns: minmax(420px, 520px) 1fr;
    gap: 14px;
    max-width: 1280px;
    margin: 0 auto;
  }
}

@media (max-width: 720px) {
  .page { padding: 12px; }
  .form-grid { grid-template-columns: 1fr; }
}
</style>
