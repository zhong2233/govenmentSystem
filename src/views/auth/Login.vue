<template>
  <div class="auth-page">
    <div class="auth-card">
      <h2 class="title">登录</h2>
      <form class="form" @submit.prevent="onSubmit">
        <label class="label">姓名</label>
        <input
          class="input"
          v-model="name"
          placeholder="请输入姓名"
        />
        <label class="label">身份证号</label>
        <input
          class="input"
          v-model="idNumber"
          placeholder="请输入身份证号"
        />
        <p v-if="errorMsg" class="error-msg">{{ errorMsg }}</p>
        <button
          class="primary-btn"
          type="submit"
          :disabled="loading"
        >
          {{ loading ? '登录中…' : '登录' }}
        </button>
      </form>
      <div class="footer">
        还没有账户？
        <router-link to="/register" class="link">去注册</router-link>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { loginWithCredentials } from '../../api/auth'
import { useAuth } from '../../composables/useAuth'

const name = ref('')
const idNumber = ref('')
const loading = ref(false)
const errorMsg = ref('')
const router = useRouter()
const route = useRoute()
const { login } = useAuth()

async function onSubmit() {
  errorMsg.value = ''
  if (!name.value.trim() || !idNumber.value.trim()) return
  loading.value = true
  try {
    const data = await loginWithCredentials(idNumber.value, name.value)
    login({
      idNumber: idNumber.value,
      name: name.value,
      token: data.token,
    })
    const redirect = (route.query.redirect as string) || '/home'
    router.replace(redirect)
  } catch (e) {
    errorMsg.value =
      e instanceof Error ? e.message : '校验失败，请检查网络或稍后重试'
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.auth-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f5f6f7;
}
.auth-card {
  width: 360px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 8px 30px rgba(0,0,0,0.08);
  padding: 24px;
}
.title {
  margin: 0 0 16px 0;
  text-align: center;
  color: #333;
}
.form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.label {
  font-size: 13px;
  color: #666;
}
.input {
  height: 36px;
  padding: 0 10px;
  border: 1px solid #ddd;
  border-radius: 8px;
  font-size: 14px;
}
.error-msg {
  margin: 0;
  font-size: 13px;
  color: #ee0a24;
}
.primary-btn {
  margin-top: 6px;
  height: 38px;
  border: none;
  border-radius: 8px;
  background: #1989fa;
  color: #fff;
  cursor: pointer;
}
.primary-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}
.footer {
  margin-top: 12px;
  font-size: 13px;
  color: #666;
  text-align: center;
}
.link {
  color: #1989fa;
  text-decoration: none;
}
</style>

