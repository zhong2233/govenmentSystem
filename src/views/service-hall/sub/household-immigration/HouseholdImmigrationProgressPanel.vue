<template>
  <div class="progress-panel" :class="{ embedded }">
    <section v-if="!hideUserCard" class="card user-card">
      <div class="user-main">
        <div class="user-name-row">
          <span class="user-name">{{ displayName }}</span>
          <span class="user-badge">办件进度</span>
        </div>
        <div class="user-sub">
          <span>身份证：{{ maskedIdNumber }}</span>
        </div>
      </div>
    </section>

    <section class="card filter-card">
      <div class="card-header">
        <span class="card-title">按受理号/办件编号查询</span>
      </div>
      <div class="lookup-row">
        <label class="field grow">
          <span class="label">预受理号</span>
          <input v-model="lookupNo" class="input" type="text" maxlength="40" placeholder="可选" />
        </label>
        <label class="field narrow">
          <span class="label">办件 ID</span>
          <input v-model="lookupId" class="input" type="text" inputmode="numeric" placeholder="数字" />
        </label>
        <button type="button" class="primary-btn inline" :disabled="lookupLoading" @click="onLookup">
          {{ lookupLoading ? '查询中…' : '查询' }}
        </button>
      </div>
      <p v-if="lookupError" class="error-banner">{{ lookupError }}</p>
      <div v-if="lookupResult" class="detail-card">
        <div class="detail-row">
          <span class="k">业务类型</span>
          <span class="v">{{ hukouServiceTypeLabel(lookupResult.serviceType) }}</span>
        </div>
        <div class="detail-row">
          <span class="k">状态</span>
          <span class="v status">{{ hukouStatusLabel(lookupResult.status) }}</span>
        </div>
        <div class="detail-row">
          <span class="k">受理号</span>
          <span class="v">{{ lookupResult.applicationNo || `—（ID ${lookupResult.id}）` }}</span>
        </div>
        <div class="detail-row">
          <span class="k">预约日期</span>
          <span class="v">{{ lookupResult.appointmentDate || '—' }}</span>
        </div>
        <div class="detail-row">
          <span class="k">时段 / 网点</span>
          <span class="v">{{ formatAppointment(lookupResult) }}</span>
        </div>
        <div v-if="lookupResult.remark" class="detail-row">
          <span class="k">备注</span>
          <span class="v">{{ lookupResult.remark }}</span>
        </div>
      </div>
    </section>

    <section class="card list-card">
      <div class="card-header list-header-row">
        <span class="card-title">{{ listTitle }}</span>
        <button type="button" class="ghost-btn" :disabled="listLoading" @click="loadList">
          {{ listLoading ? '刷新中…' : '刷新' }}
        </button>
      </div>
      <div v-if="!fixedServiceType" class="filter-inline">
        <label class="small-label">
          业务筛选
          <select v-model="filterType" class="input small" @change="loadList">
            <option value="">全部</option>
            <option value="NEWBORN_REGISTRATION">新生儿落户</option>
            <option value="HOUSEHOLD_MIGRATION">户口迁移</option>
            <option value="PASSPORT_APPLICATION">护照申办</option>
          </select>
        </label>
      </div>
      <p v-if="listError" class="error-banner">{{ listError }}</p>
      <div class="list-body">
        <div v-if="!rows.length && !listLoading" class="empty">{{ emptyHint }}</div>
        <div
          v-for="row in rows"
          :key="row.id"
          class="list-item"
          role="button"
          tabindex="0"
          @click="selectRow(row)"
          @keydown.enter.prevent="selectRow(row)"
        >
          <div class="list-left">
            <div class="list-main">{{ hukouServiceTypeLabel(row.serviceType) }}</div>
            <div class="list-sub">
              {{ row.applicationNo ? `受理号 ${row.applicationNo}` : `办件 ID ${row.id}` }}
              <span v-if="row.submittedAt"> · {{ row.submittedAt }}</span>
            </div>
          </div>
          <div class="list-right">
            <div class="status-tag" :class="statusTagClass(row.status)">{{ hukouStatusLabel(row.status) }}</div>
          </div>
        </div>
      </div>
    </section>

    <section class="tip-section">
      状态由窗口侧在库中维护，本页仅展示当前登记信息。未预约前状态一般为「已预填，待预约」。
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { HttpError } from '@/api/client'
import {
  fetchHukouApplications,
  hukouServiceTypeLabel,
  hukouStatusLabel,
  lookupHukouApplication,
  type HukouApplication,
  type HukouServiceType,
} from '@/api/hukouImmigration'
import { useAuth } from '@/composables/useAuth'

const props = withDefaults(
  defineProps<{
    /** 内嵌于某项业务页时锁定列表仅为该类型，并隐藏筛选 */
    fixedServiceType?: HukouServiceType | null
    /** 内嵌模式：收紧边距，便于放入滚动区 */
    embedded?: boolean
    /** 内嵌时一般不再重复展示顶部用户卡片（由外壳统一展示） */
    hideUserCard?: boolean
  }>(),
  { fixedServiceType: null, embedded: false, hideUserCard: false },
)

const router = useRouter()
const route = useRoute()
const { getUser, getToken, logout } = useAuth()

const filterType = ref<'' | HukouServiceType>('')
const rows = ref<HukouApplication[]>([])
const listLoading = ref(false)
const listError = ref('')

const lookupNo = ref('')
const lookupId = ref('')
const lookupLoading = ref(false)
const lookupError = ref('')
const lookupResult = ref<HukouApplication | null>(null)

const listTitle = computed(() =>
  props.fixedServiceType
    ? `我的办件（${hukouServiceTypeLabel(props.fixedServiceType)}）`
    : '我的办件（预填/预约）',
)

const emptyHint = computed(() =>
  props.fixedServiceType ? '暂无本事项记录，可先完成左侧「业务办理」提交预填' : '暂无记录，请先在对应事项页提交预填',
)

const displayName = computed(() => getUser()?.name?.trim() || '登录用户')
const maskedIdNumber = computed(() => {
  const id = getUser()?.idNumber || ''
  if (!id) return '—'
  if (id.length <= 8) return id
  return `${'*'.repeat(Math.max(0, id.length - 4))}${id.slice(-4)}`
})

function statusTagClass(s: string): string {
  if (s === 'COMPLETED') return 'success'
  if (s === 'REJECTED' || s === 'CANCELLED') return 'bad'
  if (s === 'PROCESSING' || s === 'APPOINTMENT_BOOKED') return 'info'
  return 'pending'
}

function formatTimeSlotLabel(slot: string | null | undefined): string {
  if (!slot) return ''
  if (/^\d{2}:\d{2}-\d{2}:\d{2}$/.test(slot)) return slot.replace(/-/g, '–')
  if (slot === 'AM') return '上午'
  if (slot === 'PM') return '下午'
  return slot
}

function formatAppointment(row: HukouApplication): string {
  const p: string[] = []
  const t = formatTimeSlotLabel(row.appointmentTimeSlot)
  if (t) p.push(t)
  if (row.appointmentOffice) p.push(row.appointmentOffice)
  return p.length ? p.join(' · ') : '—'
}

function handleAuth(e: unknown) {
  if (e instanceof HttpError && e.status === 401) {
    logout()
    router.replace({ name: 'Login', query: { redirect: route.fullPath } })
    return true
  }
  return false
}

function listServiceParam(): HukouServiceType | undefined {
  return props.fixedServiceType || filterType.value || undefined
}

async function loadList() {
  if (!getToken()) {
    listError.value = '请先登录'
    rows.value = []
    return
  }
  listLoading.value = true
  listError.value = ''
  try {
    const p = await fetchHukouApplications({
      serviceType: listServiceParam(),
      page: 1,
      pageSize: 50,
    })
    rows.value = p.list
  } catch (e) {
    rows.value = []
    if (handleAuth(e)) return
    listError.value = e instanceof Error ? e.message : '列表加载失败'
  } finally {
    listLoading.value = false
  }
}

async function onLookup() {
  const no = lookupNo.value.trim()
  const idRaw = lookupId.value.trim()
  const idNum = idRaw ? Number(idRaw) : NaN
  if (!no && !Number.isFinite(idNum)) {
    lookupError.value = '请填写预受理号或办件 ID'
    lookupResult.value = null
    return
  }
  lookupLoading.value = true
  lookupError.value = ''
  try {
    lookupResult.value = await lookupHukouApplication(
      no ? { applicationNo: no } : { id: idNum },
    )
  } catch (e) {
    lookupResult.value = null
    if (handleAuth(e)) return
    lookupError.value = e instanceof Error ? e.message : '查询失败'
  } finally {
    lookupLoading.value = false
  }
}

function selectRow(row: HukouApplication) {
  lookupResult.value = row
  lookupNo.value = row.applicationNo || ''
  lookupId.value = String(row.id)
  lookupError.value = ''
}

watch(
  () => props.fixedServiceType,
  () => {
    void loadList()
  },
)

onMounted(() => {
  void loadList()
})

defineExpose({ loadList })
</script>

<style scoped>
.progress-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-bottom: 8px;
}

.progress-panel.embedded {
  padding-top: 0;
}

.card {
  background: #fff;
  border-radius: 12px;
  padding: 12px 14px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
}

.user-card .user-name-row {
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

.card-header {
  margin-bottom: 8px;
}

.list-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.card-title {
  font-size: 15px;
  font-weight: 600;
  color: #333;
}

.lookup-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: flex-end;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.field.grow {
  flex: 1 1 160px;
}

.field.narrow {
  flex: 0 0 100px;
}

.label {
  font-size: 12px;
  color: #666;
}

.input {
  border: 1px solid #e5e5e5;
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 14px;
}

.input.small {
  padding: 6px 8px;
  font-size: 13px;
}

.primary-btn {
  padding: 10px 16px;
  border: none;
  border-radius: 10px;
  background: linear-gradient(135deg, #2563eb, #1d4ed8);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  height: 40px;
}

.primary-btn.inline {
  align-self: flex-end;
}

.primary-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.ghost-btn {
  padding: 4px 10px;
  border-radius: 8px;
  border: 1px solid #ddd;
  background: #fff;
  font-size: 12px;
  cursor: pointer;
  flex-shrink: 0;
}

.ghost-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.error-banner {
  margin: 8px 0 0;
  padding: 8px 12px;
  border-radius: 8px;
  background: rgba(220, 38, 38, 0.08);
  color: #b91c1c;
  font-size: 13px;
}

.detail-card {
  margin-top: 10px;
  padding: 10px;
  border-radius: 10px;
  background: #f8fafc;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
}

.detail-row {
  display: grid;
  grid-template-columns: 88px 1fr;
  gap: 8px;
}

.k {
  color: #888;
}

.v {
  color: #333;
  word-break: break-all;
}

.v.status {
  font-weight: 600;
  color: #1d4ed8;
}

.filter-inline {
  margin-bottom: 8px;
}

.small-label {
  font-size: 12px;
  color: #666;
  display: flex;
  align-items: center;
  gap: 8px;
}

.list-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: min(360px, 50vh);
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.empty {
  text-align: center;
  color: #999;
  font-size: 13px;
  padding: 20px 0;
}

.list-item {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid #f1f1f1;
  cursor: pointer;
}

.list-left {
  flex: 1;
  min-width: 0;
}

.list-main {
  font-size: 14px;
  color: #333;
}

.list-sub {
  font-size: 12px;
  color: #888;
}

.list-right {
  text-align: right;
}

.status-tag {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 999px;
  display: inline-block;
}

.status-tag.success {
  background: rgba(34, 197, 94, 0.12);
  color: #16a34a;
}

.status-tag.info {
  background: rgba(25, 137, 250, 0.12);
  color: #1989fa;
}

.status-tag.pending {
  background: rgba(234, 179, 8, 0.15);
  color: #ca8a04;
}

.status-tag.bad {
  background: rgba(220, 38, 38, 0.1);
  color: #b91c1c;
}

.tip-section {
  font-size: 11px;
  color: #999;
  text-align: center;
}
</style>
