/**
 * 前端模拟：预约网点列表、工作日与工作时段约束（不放后端，仅用于选择与校验）。
 * 提交预约时仍把 `appointmentOffice`、`appointmentTimeSlot` 等照常传给接口入库。
 */

export type HukouAppointmentVariant = 'household' | 'passport'

/** 户政类事项模拟网点 */
export const MOCK_HOUSEHOLD_OFFICES = [
  '市政务服务中心 · 户籍办证大厅（东厅）',
  '市政务服务中心 · 户籍办证大厅（西厅）',
  '锦江区政务服务中心 · 户政一窗通办',
  '武侯区政务服务中心 · 户口业务专窗',
  '高新区政务服务中心 · 户政综合受理',
  '龙泉驿区政务服务中心 · 户政大厅',
  '温江区政务服务中心 · 户口业务窗口',
  '双流区政务服务中心 · 户政服务区',
] as const

/** 出入境类事项模拟网点 */
export const MOCK_PASSPORT_OFFICES = [
  '市公安局出入境接待大厅（主大厅）',
  '锦江区出入境办证点',
  '武侯区出入境办证服务点',
  '高新区出入境自助服务区（人工复核窗）',
  '双流国际机场口岸办证点（试运行）',
  '市政务服务中心 · 出入境联办窗口',
] as const

/** 上午、下午办公区间（本地时间，闭开区间 [start, end) 生成小时段） */
const MORNING: [number, number][] = [
  [9, 12], // 09:00–12:00
]
const AFTERNOON: [number, number][] = [
  [13, 17], // 13:00–17:00
]

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function toYmdLocal(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

export function parseYmdLocal(ymd: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim())
  if (!m) return null
  const y = Number(m[1])
  const mo = Number(m[2]) - 1
  const day = Number(m[3])
  const dt = new Date(y, mo, day)
  if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== day) return null
  return dt
}

export function isWeekdayYmd(ymd: string): boolean {
  const d = parseYmdLocal(ymd)
  if (!d) return false
  const w = d.getDay()
  return w >= 1 && w <= 5
}

/** 从某日 00:00（本地）起向未来找第一个工作日 */
export function nextWeekdayOnOrAfter(ymd: string): string {
  let d = parseYmdLocal(ymd) ?? new Date()
  d = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  while (d.getDay() === 0 || d.getDay() === 6) {
    d.setDate(d.getDate() + 1)
  }
  return toYmdLocal(d)
}

export function getNextAvailableAppointmentDateYmd(): string {
  return nextWeekdayOnOrAfter(toYmdLocal(new Date()))
}

export function getMinSelectableDateYmd(): string {
  return toYmdLocal(new Date())
}

function buildHourlySlots(ranges: [number, number][]): { value: string; label: string }[] {
  const out: { value: string; label: string }[] = []
  for (const [startH, endH] of ranges) {
    for (let h = startH; h < endH; h++) {
      const a = `${pad2(h)}:00`
      const b = `${pad2(h + 1)}:00`
      const value = `${a}-${b}`
      out.push({ value, label: `${a}–${b}` })
    }
  }
  return out
}

const ALL_WORKDAY_SLOTS = [...buildHourlySlots(MORNING), ...buildHourlySlots(AFTERNOON)]

/**
 * 某日可选时段：仅工作日；若选「今天」则过滤已过时时段。
 */
export function getAvailableSlotsForYmd(ymd: string): { value: string; label: string }[] {
  if (!isWeekdayYmd(ymd)) return []
  const today = toYmdLocal(new Date())
  if (ymd !== today) return ALL_WORKDAY_SLOTS

  const now = new Date()
  const nowMin = now.getHours() * 60 + now.getMinutes()
  return ALL_WORKDAY_SLOTS.filter(({ value }) => {
    const start = value.slice(0, 5)
    const parts = start.split(':')
    const hh = Number(parts[0] ?? 0)
    const mm = Number(parts[1] ?? 0)
    const slotStartMin = hh * 60 + mm
    return slotStartMin > nowMin
  })
}

/** 从今天起向后找第一个「有可用工作时段」的日期（含今天；周末无时段会自动往后找）。 */
export function getSuggestedAppointmentDateYmd(): string {
  const cursor = new Date()
  cursor.setHours(0, 0, 0, 0)
  for (let i = 0; i < 30; i++) {
    const ymd = toYmdLocal(cursor)
    if (getAvailableSlotsForYmd(ymd).length > 0) return ymd
    cursor.setDate(cursor.getDate() + 1)
  }
  return getNextAvailableAppointmentDateYmd()
}

export function getMockOffices(variant: HukouAppointmentVariant): string[] {
  return variant === 'passport' ? [...MOCK_PASSPORT_OFFICES] : [...MOCK_HOUSEHOLD_OFFICES]
}

export function validateHukouMockAppointment(
  ymd: string,
  timeSlot: string,
  office: string,
): string | null {
  if (!ymd.trim()) return '请选择预约日期'
  if (!parseYmdLocal(ymd)) return '日期格式无效'
  if (!isWeekdayYmd(ymd)) return '仅工作日可预约（周一至周五，法定节假日以现场公告为准）'
  const slots = getAvailableSlotsForYmd(ymd)
  if (!slots.length) return '该日已无可用工作时段，请选择其他工作日'
  if (!timeSlot || !slots.some(s => s.value === timeSlot)) return '请选择预约时段'
  if (!office.trim()) return '请选择办事网点'
  return null
}
