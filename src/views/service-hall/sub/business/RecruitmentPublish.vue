<template>
  <div class="rp-page">
    <div class="rp-inner">
      <header class="rp-page-head">
        <h1 class="rp-h1">招聘公布</h1>
        <p class="rp-lead">
          面向桌面浏览器排版：选择企业后填写岗位信息并发布。数据暂存于浏览器本地，接口就绪后可对接人力资源服务。
        </p>
      </header>

      <div v-if="listLoading" class="rp-loading">企业列表加载中…</div>
      <p v-else-if="listError" class="rp-alert rp-alert-error">{{ listError }}</p>

      <template v-else-if="enterprises.length">
        <div class="rp-shell">
          <aside class="rp-sider" aria-label="功能切换">
            <button
              type="button"
              class="rp-sider-item"
              :class="{ 'rp-sider-item--active': activeSection === 'publish' }"
              @click="switchSection('publish')"
            >
              发布
            </button>
            <button
              type="button"
              class="rp-sider-item"
              :class="{ 'rp-sider-item--active': activeSection === 'query' }"
              @click="switchSection('query')"
            >
              查询
            </button>
          </aside>

          <div class="rp-main">
            <div class="rp-panel rp-panel-toolbar">
              <div class="rp-field-inline">
                <label class="rp-label">所属企业</label>
                <select v-model.number="selectedEnterpriseId" class="rp-select" :disabled="listLoading">
                  <option v-for="e in enterprises" :key="e.id" :value="e.id">
                    {{ enterpriseLabel(e) }}
                  </option>
                </select>
              </div>
            </div>

            <div v-show="activeSection === 'publish'" class="rp-tab-panel">
        <div class="rp-grid">
          <section class="rp-panel rp-panel-form">
            <h2 class="rp-h2">{{ editingId ? '编辑岗位' : '发布新岗位' }}</h2>
            <form class="rp-form" @submit.prevent="onSubmit">
              <div class="rp-form-grid">
                <label class="rp-field rp-span-2">
                  <span class="rp-label">岗位名称 <span class="req">*</span></span>
                  <input v-model="form.title" class="rp-input" type="text" maxlength="80" placeholder="例如：高级前端工程师" />
                </label>
                <label class="rp-field">
                  <span class="rp-label">薪资范围 <span class="req">*</span></span>
                  <input v-model="form.salaryRange" class="rp-input" type="text" maxlength="40" placeholder="例如：15K–22K·月" />
                </label>
                <label class="rp-field">
                  <span class="rp-label">招聘人数 <span class="req">*</span></span>
                  <input
                    v-model.number="form.headcount"
                    class="rp-input"
                    type="number"
                    min="1"
                    max="9999"
                  />
                </label>
                <label class="rp-field">
                  <span class="rp-label">工作城市 <span class="req">*</span></span>
                  <input v-model="form.city" class="rp-input" type="text" maxlength="40" placeholder="例如：成都市" />
                </label>
                <label class="rp-field rp-span-2">
                  <span class="rp-label">岗位说明 <span class="req">*</span></span>
                  <textarea
                    v-model="form.description"
                    class="rp-textarea"
                    rows="5"
                    maxlength="4000"
                    placeholder="岗位职责、工作内容等"
                  />
                </label>
                <label class="rp-field rp-span-2">
                  <span class="rp-label">任职要求 <span class="req">*</span></span>
                  <textarea
                    v-model="form.requirementsText"
                    class="rp-textarea"
                    rows="6"
                    maxlength="4000"
                    placeholder="每行一条要求，例如：&#10;本科及以上学历&#10;3 年以上相关经验"
                  />
                </label>
              </div>
              <p v-if="formError" class="rp-alert rp-alert-error">{{ formError }}</p>
              <p v-if="formSuccess" class="rp-alert rp-alert-success">{{ formSuccess }}</p>
              <div class="rp-form-actions">
                <button class="rp-btn rp-btn-primary" type="submit" :disabled="saving">
                  {{ saving ? '提交中…' : editingId ? '保存修改' : '发布岗位' }}
                </button>
                <button class="rp-btn rp-btn-default" type="button" :disabled="saving" @click="() => resetForm()">
                  {{ editingId ? '取消编辑' : '清空表单' }}
                </button>
              </div>
            </form>
          </section>

          <aside class="rp-panel rp-panel-aside">
            <h3 class="rp-h3">填写说明</h3>
            <ul class="rp-aside-list">
              <li>薪资范围建议写明月薪或年薪区间，便于求职者筛选。</li>
              <li>任职要求请分条换行书写，将展示在企业管理「岗位详情」中。</li>
              <li>发布后的岗位会出现在「企业管理 → 招聘岗位查看」列表中。</li>
            </ul>
          </aside>
        </div>
            </div>

            <div v-show="activeSection === 'query'" class="rp-tab-panel">
        <section class="rp-panel rp-panel-table">
          <div class="rp-table-head">
            <h2 class="rp-h2">已发布岗位</h2>
            <button class="rp-btn rp-btn-ghost" type="button" :disabled="tableLoading" @click="loadPublished">
              {{ tableLoading ? '刷新中…' : '刷新列表' }}
            </button>
          </div>
          <div class="rp-table-wrap">
            <table class="rp-table">
              <thead>
                <tr>
                  <th class="col-title">岗位名称</th>
                  <th class="col-salary">薪资</th>
                  <th class="col-num">人数</th>
                  <th class="col-city">城市</th>
                  <th class="col-time">发布时间</th>
                  <th class="col-actions">操作</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="!publishedRows.length">
                  <td colspan="6" class="rp-table-empty">暂无自行发布的岗位，请切换到「发布」填写并发布岗位。</td>
                </tr>
                <tr v-for="row in publishedRows" :key="row.id">
                  <td class="col-title"><strong>{{ row.title }}</strong></td>
                  <td class="col-salary">{{ row.salaryRange }}</td>
                  <td class="col-num">{{ row.headcount }}</td>
                  <td class="col-city">{{ row.city }}</td>
                  <td class="col-time">{{ formatDt(row.publishedAt) }}{{ row.updatedAt ? '（已更新 ' + formatDt(row.updatedAt) + '）' : '' }}</td>
                  <td class="col-actions">
                    <button type="button" class="rp-link" @click="startEdit(row)">编辑</button>
                    <span class="rp-sep">|</span>
                    <button type="button" class="rp-link rp-link-danger" @click="onDelete(row)">删除</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
            </div>
          </div>
        </div>
      </template>

      <p v-else class="rp-alert rp-alert-warn">暂无关联企业，请先在「企业注册」完成设立登记后再发布岗位。</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import {
  createPublishedJobPosting,
  deletePublishedJobPosting,
  fetchMyEnterprises,
  fetchPublishedJobsByEnterprise,
  updatePublishedJobPosting,
  type PublishedJobFormPayload,
  type PublishedJobRecord,
  type StoredEnterpriseRecord,
} from '@/api/business'

type RpSection = 'publish' | 'query'

const enterprises = ref<StoredEnterpriseRecord[]>([])
const selectedEnterpriseId = ref<number | null>(null)
const listLoading = ref(false)
const listError = ref('')
const activeSection = ref<RpSection>('publish')

const publishedRows = ref<PublishedJobRecord[]>([])
const tableLoading = ref(false)

const editingId = ref<number | null>(null)
const form = reactive<PublishedJobFormPayload>({
  title: '',
  salaryRange: '',
  headcount: 1,
  city: '',
  description: '',
  requirementsText: '',
})

const saving = ref(false)
const formError = ref('')
const formSuccess = ref('')

function enterpriseLabel(e: StoredEnterpriseRecord) {
  const n = e.payload?.enterpriseName?.trim()
  return n ? `${n}（${e.applicationNo}）` : `企业 #${e.id}`
}

function formatDt(iso: string) {
  try {
    const d = new Date(iso)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  } catch {
    return iso
  }
}

function validate(): string {
  if (!form.title.trim()) return '请填写岗位名称'
  if (!form.salaryRange.trim()) return '请填写薪资范围'
  if (!Number.isFinite(form.headcount) || form.headcount < 1) return '请填写合法的招聘人数'
  if (!form.city.trim()) return '请填写工作城市'
  if (!form.description.trim()) return '请填写岗位说明'
  if (!form.requirementsText.trim()) return '请填写任职要求'
  return ''
}

function resetForm(clearSuccess = true) {
  editingId.value = null
  form.title = ''
  form.salaryRange = ''
  form.headcount = 1
  form.city = ''
  form.description = ''
  form.requirementsText = ''
  formError.value = ''
  if (clearSuccess) formSuccess.value = ''
}

function switchSection(s: RpSection) {
  activeSection.value = s
  if (s === 'query') void loadPublished()
}

function startEdit(row: PublishedJobRecord) {
  activeSection.value = 'publish'
  editingId.value = row.id
  form.title = row.title
  form.salaryRange = row.salaryRange
  form.headcount = row.headcount
  form.city = row.city
  form.description = row.description
  form.requirementsText = row.requirementsText
  formError.value = ''
  formSuccess.value = ''
}

async function loadEnterprises() {
  listLoading.value = true
  listError.value = ''
  try {
    enterprises.value = await fetchMyEnterprises()
    const first = enterprises.value[0]
    if (first && selectedEnterpriseId.value == null) {
      selectedEnterpriseId.value = first.id
    }
  } catch (e) {
    listError.value = e instanceof Error ? e.message : '加载企业失败'
    enterprises.value = []
  } finally {
    listLoading.value = false
  }
}

async function loadPublished() {
  const eid = selectedEnterpriseId.value
  if (eid == null) {
    publishedRows.value = []
    return
  }
  tableLoading.value = true
  try {
    publishedRows.value = await fetchPublishedJobsByEnterprise(eid)
  } catch {
    publishedRows.value = []
  } finally {
    tableLoading.value = false
  }
}

async function onSubmit() {
  formError.value = ''
  formSuccess.value = ''
  const err = validate()
  if (err) {
    formError.value = err
    return
  }
  const eid = selectedEnterpriseId.value
  if (eid == null) {
    formError.value = '请选择企业'
    return
  }
  saving.value = true
  try {
    if (editingId.value != null) {
      await updatePublishedJobPosting(editingId.value, eid, { ...form })
      editingId.value = null
      resetForm()
      formSuccess.value = '岗位已保存。'
    } else {
      await createPublishedJobPosting(eid, { ...form })
      resetForm()
      formSuccess.value = '岗位已发布。'
    }
    await loadPublished()
  } catch (e) {
    formError.value = e instanceof Error ? e.message : '提交失败'
  } finally {
    saving.value = false
  }
}

async function onDelete(row: PublishedJobRecord) {
  const eid = selectedEnterpriseId.value
  if (eid == null) return
  if (!window.confirm(`确定删除岗位「${row.title}」吗？`)) return
  formError.value = ''
  formSuccess.value = ''
  try {
    await deletePublishedJobPosting(row.id, eid)
    if (editingId.value === row.id) resetForm()
    formSuccess.value = '已删除该岗位。'
    await loadPublished()
  } catch (e) {
    formError.value = e instanceof Error ? e.message : '删除失败'
  }
}

watch(selectedEnterpriseId, () => {
  resetForm()
  void loadPublished()
})

onMounted(async () => {
  await loadEnterprises()
  await loadPublished()
})
</script>

<style scoped>
.rp-page {
  min-height: 100%;
  background: #f0f2f5;
  box-sizing: border-box;
  padding: 0 0 48px;
  overflow-x: hidden;
}

.rp-inner {
  max-width: 1180px;
  margin: 0 auto;
  padding: 24px 32px 0;
  box-sizing: border-box;
}

.rp-page-head {
  margin-bottom: 20px;
}

.rp-h1 {
  margin: 0 0 8px;
  font-size: 26px;
  font-weight: 600;
  color: #1f2937;
  letter-spacing: 0.02em;
}

.rp-lead {
  margin: 0;
  font-size: 14px;
  line-height: 1.65;
  color: #64748b;
  max-width: 880px;
}

.rp-shell {
  display: flex;
  align-items: flex-start;
  gap: 20px;
}

.rp-sider {
  flex: 0 0 112px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  position: sticky;
  top: 12px;
}

.rp-sider-item {
  width: 100%;
  margin: 0;
  padding: 12px 14px;
  font-size: 15px;
  font-weight: 500;
  text-align: center;
  color: #434343;
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 4px;
  cursor: pointer;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
  transition:
    border-color 0.15s,
    color 0.15s,
    background 0.15s;
}

.rp-sider-item:hover {
  border-color: #91d5ff;
  color: #1890ff;
}

.rp-sider-item--active {
  color: #fff;
  background: #1890ff;
  border-color: #1890ff;
}

.rp-sider-item--active:hover {
  color: #fff;
  border-color: #40a9ff;
  background: #40a9ff;
}

.rp-main {
  flex: 1;
  min-width: 0;
}

.rp-tab-panel {
  margin-top: 0;
}

.rp-main > .rp-panel-toolbar {
  margin-bottom: 20px;
}

@media (max-width: 720px) {
  .rp-shell {
    flex-direction: column;
    gap: 12px;
  }

  .rp-sider {
    flex: none;
    width: 100%;
    flex-direction: row;
    flex-wrap: wrap;
    position: static;
  }

  .rp-sider-item {
    flex: 1;
    min-width: 120px;
  }
}

.rp-h2 {
  margin: 0 0 16px;
  font-size: 17px;
  font-weight: 600;
  color: #111827;
}

.rp-h3 {
  margin: 0 0 10px;
  font-size: 15px;
  font-weight: 600;
  color: #334155;
}

.rp-panel {
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 4px;
  padding: 20px 24px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
}

.rp-panel-toolbar {
  margin-bottom: 20px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
}

.rp-field-inline {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 280px;
}

.rp-select {
  flex: 1;
  min-width: 320px;
  max-width: 560px;
  height: 36px;
  padding: 0 12px;
  font-size: 14px;
  border: 1px solid #d9d9d9;
  border-radius: 4px;
  background: #fff;
  color: #333;
}

.rp-loading {
  padding: 16px;
  color: #64748b;
  font-size: 14px;
}

.rp-grid {
  display: grid;
  grid-template-columns: 1fr 280px;
  gap: 20px;
  align-items: start;
  margin-bottom: 24px;
}

@media (max-width: 960px) {
  .rp-grid {
    grid-template-columns: 1fr;
  }
}

.rp-panel-form {
  min-width: 0;
}

.rp-panel-aside {
  font-size: 13px;
  color: #64748b;
  line-height: 1.65;
}

.rp-aside-list {
  margin: 0;
  padding-left: 18px;
}

.rp-aside-list li {
  margin-bottom: 8px;
}

.rp-form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 16px 20px;
}

.rp-span-2 {
  grid-column: 1 / -1;
}

@media (max-width: 900px) {
  .rp-form-grid {
    grid-template-columns: 1fr 1fr;
  }
}

@media (max-width: 560px) {
  .rp-form-grid {
    grid-template-columns: 1fr;
  }
  .rp-span-2 {
    grid-column: 1;
  }
}

.rp-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.rp-label {
  font-size: 13px;
  color: #595959;
}

.req {
  color: #cf1322;
}

.rp-input,
.rp-textarea {
  font-size: 14px;
  border: 1px solid #d9d9d9;
  border-radius: 4px;
  padding: 8px 12px;
  color: #333;
  font-family: inherit;
  width: 100%;
  box-sizing: border-box;
}

.rp-textarea {
  resize: vertical;
  min-height: 100px;
  line-height: 1.55;
}

.rp-input:focus,
.rp-textarea:focus,
.rp-select:focus {
  outline: none;
  border-color: #40a9ff;
  box-shadow: 0 0 0 2px rgba(24, 144, 255, 0.15);
}

.rp-form-actions {
  margin-top: 20px;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.rp-btn {
  height: 36px;
  padding: 0 18px;
  font-size: 14px;
  border-radius: 4px;
  cursor: pointer;
  border: 1px solid transparent;
}

.rp-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.rp-btn-primary {
  background: #1890ff;
  border-color: #1890ff;
  color: #fff;
}

.rp-btn-primary:hover:not(:disabled) {
  background: #40a9ff;
  border-color: #40a9ff;
}

.rp-btn-default {
  background: #fff;
  border-color: #d9d9d9;
  color: #333;
}

.rp-btn-default:hover:not(:disabled) {
  border-color: #1890ff;
  color: #1890ff;
}

.rp-btn-ghost {
  background: #fff;
  border-color: #d9d9d9;
  color: #595959;
  height: 32px;
  font-size: 13px;
}

.rp-alert {
  margin: 0 0 12px;
  padding: 8px 12px;
  border-radius: 4px;
  font-size: 13px;
}

.rp-alert-error {
  background: #fff2f0;
  border: 1px solid #ffccc7;
  color: #cf1322;
}

.rp-alert-success {
  background: #f6ffed;
  border: 1px solid #b7eb8f;
  color: #389e0d;
}

.rp-alert-warn {
  background: #fffbe6;
  border: 1px solid #ffe58f;
  color: #ad6800;
}

.rp-panel-table {
  padding: 0;
}

.rp-table-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 24px;
  border-bottom: 1px solid #f0f0f0;
}

.rp-table-wrap {
  overflow-x: auto;
}

.rp-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.rp-table thead th {
  text-align: left;
  padding: 12px 16px;
  background: #fafafa;
  border-bottom: 1px solid #f0f0f0;
  color: #262626;
  font-weight: 600;
  white-space: nowrap;
}

.rp-table tbody td {
  padding: 12px 16px;
  border-bottom: 1px solid #f0f0f0;
  color: #434343;
  vertical-align: top;
}

.rp-table tbody tr:hover td {
  background: #fafafa;
}

.rp-table-empty {
  text-align: center;
  color: #8c8c8c;
  padding: 28px 16px !important;
}

.col-title {
  min-width: 160px;
}

.col-salary {
  white-space: nowrap;
}

.col-num {
  width: 72px;
}

.col-city {
  min-width: 100px;
}

.col-time {
  min-width: 200px;
  font-size: 13px;
  color: #595959;
}

.col-actions {
  white-space: nowrap;
  width: 140px;
}

.rp-link {
  border: none;
  background: none;
  padding: 0;
  color: #1890ff;
  cursor: pointer;
  font-size: 14px;
}

.rp-link:hover {
  text-decoration: underline;
}

.rp-link-danger {
  color: #cf1322;
}

.rp-sep {
  color: #d9d9d9;
  margin: 0 6px;
  user-select: none;
}
</style>
