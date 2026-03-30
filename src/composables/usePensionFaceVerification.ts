import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { dataUrlToBlob } from '@/api/auth'
import { verifyPensionQualification } from '@/api/pension'
import { useAuth } from '@/composables/useAuth'

function normalizeIdNumber(raw: string): string {
  return raw.trim().replace(/\s+/g, '').toUpperCase()
}

/** 与保障性住房资格认证步骤 1 相同：身份证校验 + 养老资格人脸比对接口 */
export function usePensionFaceVerification(options: {
  /** multipart 上传文件名，如 affordable-face.jpg */
  faceFileName: string
  /** 认证通过后的提示文案 */
  passHint?: string
  /** 比对通过且结果为 PASS 后的回调（如写入表单中的法定代表人证件号） */
  onPass?: (normalizedId: string) => void
}) {
  const { getUser, getToken } = useAuth()

  const idNumber = ref('')
  const faceVerified = ref(false)
  const showFaceModal = ref(false)
  const startError = ref('')
  const faceLoading = ref(false)
  const faceMessage = ref('')
  const faceError = ref('')
  const faceModalHint = ref('')
  const faceImage = ref('')
  const cameraLoading = ref(false)
  const videoReady = ref(false)
  const videoRef = ref<HTMLVideoElement | null>(null)
  let cameraStream: MediaStream | null = null

  const passHint = options.passHint ?? '人脸认证通过，可继续办理。'

  function isValidIdFormat(input: string): boolean {
    return /^\d{17}[\dXx]$/.test(input) || /^\d{15}$/.test(input)
  }

  async function attachStreamToVideo(): Promise<boolean> {
    await nextTick()
    if (!videoRef.value) await nextTick()
    const el = videoRef.value
    if (!el || !cameraStream) return false
    el.srcObject = cameraStream
    await new Promise<void>((resolve) => {
      const v = videoRef.value
      if (!v) return resolve()
      v.onloadedmetadata = () => resolve()
    })
    videoReady.value = true
    return true
  }

  async function startCamera() {
    faceError.value = ''
    faceModalHint.value = ''
    if (cameraStream) {
      const ok = await attachStreamToVideo()
      if (!ok) {
        faceError.value = '预览区域未就绪，请稍后点击「开启摄像头」重试'
        stopCamera()
      }
      return
    }
    cameraLoading.value = true
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true })
      if (!showFaceModal.value) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      cameraStream = stream
      videoReady.value = false
      const ok = await attachStreamToVideo()
      if (!ok) {
        faceError.value = '摄像头已打开，但未能连接到预览画面，请关闭弹窗后重试'
        stopCamera()
      }
    } catch (e) {
      faceError.value = e instanceof Error ? e.message : '摄像头启动失败，请检查权限'
    } finally {
      cameraLoading.value = false
    }
  }

  function stopCamera() {
    if (!cameraStream) return
    cameraStream.getTracks().forEach((t) => t.stop())
    cameraStream = null
    videoReady.value = false
  }

  function captureFace() {
    const video = videoRef.value
    if (!video || !video.videoWidth || !video.videoHeight) {
      faceError.value = '未获取到摄像头画面，请稍后再拍照'
      return
    }
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    faceImage.value = canvas.toDataURL('image/jpeg', 0.9)
    faceVerified.value = false
    faceMessage.value = ''
    stopCamera()
  }

  function retakeFace() {
    faceImage.value = ''
    faceVerified.value = false
    faceMessage.value = ''
    faceError.value = ''
    void startCamera()
  }

  function onStartVerify() {
    startError.value = ''
    faceMessage.value = ''

    const input = normalizeIdNumber(idNumber.value || '')
    if (!input) {
      startError.value = '请先填写身份证号'
      return
    }

    if (!isValidIdFormat(input)) {
      startError.value = '身份证号格式不正确，请填写 15 位或 18 位合法证件号码'
      return
    }

    if (!getToken()) {
      startError.value = '请先登录后再进行认证'
      return
    }

    const accountId = normalizeIdNumber(getUser()?.idNumber ?? '')
    if (!accountId) {
      startError.value = '当前账号缺少身份证号信息，请重新登录后再试'
      return
    }

    if (input !== accountId) {
      startError.value = '身份证号与当前登录账号不一致，请核对后重新输入'
      return
    }

    idNumber.value = input
    showFaceModal.value = true
    faceError.value = ''
    faceImage.value = ''
  }

  function closeFaceModal() {
    showFaceModal.value = false
    faceError.value = ''
    faceModalHint.value = ''
    stopCamera()
  }

  watch(showFaceModal, async (open) => {
    if (!open) {
      stopCamera()
      return
    }
    faceError.value = ''
    faceModalHint.value = ''
    faceImage.value = ''
    await nextTick()
    await startCamera()
  })

  async function onVerifyFace() {
    const id = normalizeIdNumber(idNumber.value || '')
    if (!id) {
      faceModalHint.value = '请先输入身份证号'
      return
    }
    if (!faceImage.value) {
      faceModalHint.value = '请先拍摄人脸照片'
      return
    }
    faceLoading.value = true
    faceModalHint.value = ''
    try {
      const blob = await dataUrlToBlob(faceImage.value)
      const r = await verifyPensionQualification(id, blob, options.faceFileName)
      faceVerified.value = r.verifyResult === 'PASS'
      if (faceVerified.value) {
        faceMessage.value = passHint
        options.onPass?.(id)
        showFaceModal.value = false
        stopCamera()
      } else {
        faceModalHint.value = `人脸认证未通过：${r.verifyResult}`
      }
    } catch (e) {
      faceVerified.value = false
      const msg = e instanceof Error ? e.message : '人脸认证失败'
      if (/模板图片|模板照|template/i.test(msg)) {
        faceModalHint.value = `${msg}。一般是该身份证号尚未在系统录入/绑定人脸模板，请先在「注册/个人信息」里完成人脸采集后再认证。`
      } else {
        faceModalHint.value = msg
      }
    } finally {
      faceLoading.value = false
    }
  }

  function resetFaceVerification() {
    idNumber.value = ''
    faceVerified.value = false
    faceMessage.value = ''
    startError.value = ''
    faceImage.value = ''
    showFaceModal.value = false
    faceModalHint.value = ''
    faceError.value = ''
    stopCamera()
  }

  onBeforeUnmount(() => {
    stopCamera()
  })

  return {
    idNumber,
    faceVerified,
    showFaceModal,
    startError,
    faceLoading,
    faceMessage,
    faceError,
    faceModalHint,
    faceImage,
    cameraLoading,
    videoReady,
    videoRef,
    normalizeIdNumber,
    onStartVerify,
    closeFaceModal,
    onVerifyFace,
    startCamera,
    captureFace,
    retakeFace,
    resetFaceVerification,
  }
}
