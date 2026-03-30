<template>
  <div class="auth-page">
    <div class="auth-card">
      <h2 class="title">注册</h2>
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
        <label class="label">人脸录入</label>
        <div class="face-box">
          <video
            v-if="!faceImage"
            ref="videoRef"
            class="face-preview"
            autoplay
            muted
            playsinline
          />
          <img
            v-else
            :src="faceImage"
            alt="人脸录入预览"
            class="face-preview"
          />
          <div class="face-actions">
            <button type="button" class="secondary-btn" @click="startCamera">
              开启摄像头
            </button>
            <button type="button" class="secondary-btn" @click="captureFace">
              拍照录入
            </button>
            <button
              v-if="faceImage"
              type="button"
              class="secondary-btn"
              @click="retakeFace"
            >
              重拍
            </button>
          </div>
        </div>
        <p v-if="errorMsg" class="error-msg">{{ errorMsg }}</p>
        <button
          class="primary-btn"
          type="submit"
          :disabled="loading"
        >
          {{ loading ? '提交中…' : '注册并登录' }}
        </button>
      </form>
      <div class="footer">
        已有账户？
        <router-link to="/login" class="link">去登录</router-link>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'
import { dataUrlToBlob, registerAccount } from '../../api/auth'
import { useAuth } from '../../composables/useAuth'

const name = ref('')
const idNumber = ref('')
const faceImage = ref('')
const loading = ref(false)
const errorMsg = ref('')
const videoRef = ref<HTMLVideoElement | null>(null)
let stream: MediaStream | null = null

const router = useRouter()
const { login } = useAuth()

async function startCamera() {
  if (stream) return
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: true })
    if (videoRef.value) {
      videoRef.value.srcObject = stream
    }
  } catch {
    // 模拟项目先忽略权限异常，后续可接入统一错误提示
  }
}

function stopCamera() {
  if (!stream) return
  stream.getTracks().forEach((t) => t.stop())
  stream = null
}

function captureFace() {
  const video = videoRef.value
  if (!video || !video.videoWidth || !video.videoHeight) return

  const canvas = document.createElement('canvas')
  canvas.width = video.videoWidth
  canvas.height = video.videoHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
  faceImage.value = canvas.toDataURL('image/jpeg', 0.9)
  stopCamera()
}

function retakeFace() {
  faceImage.value = ''
  startCamera()
}

async function onSubmit() {
  errorMsg.value = ''
  if (!name.value.trim() || !idNumber.value.trim() || !faceImage.value) return
  loading.value = true
  try {
    const blob = await dataUrlToBlob(faceImage.value)
    const data = await registerAccount(idNumber.value, name.value, blob)
    login({
      idNumber: idNumber.value,
      name: name.value,
      faceImage: faceImage.value,
      token: data.token,
    })
    router.replace('/home')
  } catch (e) {
    errorMsg.value =
      e instanceof Error ? e.message : '注册失败，请检查网络或稍后重试'
  } finally {
    loading.value = false
  }
}

onBeforeUnmount(() => {
  stopCamera()
})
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
.face-box {
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  padding: 10px;
  background: #fafafa;
}
.face-preview {
  width: 100%;
  aspect-ratio: 4 / 3;
  object-fit: cover;
  border-radius: 8px;
  background: #e5e7eb;
}
.face-actions {
  margin-top: 8px;
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.secondary-btn {
  border: 1px solid #d1d5db;
  border-radius: 8px;
  background: #fff;
  color: #333;
  padding: 6px 10px;
  font-size: 12px;
  cursor: pointer;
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

