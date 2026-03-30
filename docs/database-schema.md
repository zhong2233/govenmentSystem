# 政务服务系统 — 数据库表设计

本文档描述登录注册、医保社保、电子社保卡、养老资格认证、**税务（个人所得税）**、营商与工商、**就业和人才**等业务相关的数据库表结构（建议以 MySQL 8 为参考）。

---

## 设计说明

### 人脸识别与人脸数据

- **注册 / 资格认证等场景**：仅需在库中保存**人脸图片**（对象存储 URL 或文件路径），**不强制**存特征向量；若后续接入独立算法服务，再扩展字段即可。
- **`user_face_profiles`**：以 `face_image_url` 为主；`face_feature` 等字段可省略或后续再加。

### 报销节点表 `medical_reimbursement_steps` 的意义

一张报销单从提交到打款会经历**多个固定环节**（如：受理 → 审核 → 核定金额 → 拨付 → 完成）。若只把**当前整体状态**写在 `medical_reimbursement_claims.status` 里：

- 无法记录**每个环节何时完成**、谁在什么节点停留；
- 前端「报销进度/流程图」只能写死，难以与真实业务对齐。

**节点表的作用**：

1. **一条报销单对应多行节点**：每行表示一个环节及其状态（已完成 / 进行中 / 未开始）与时间。
2. **便于展示进度条**：按 `step_order` 或 `step_code` 排序即可渲染「到哪一步」。
3. **便于审计与客服**：可追溯某一单在哪个环节耗时、是否被退回。

若业务极简、只关心「是否已报销完成」，也可以**不建节点表**，仅用 `claims` 上的 `status` + `updated_at`；需要流程可视化或环节 SLA 时，再引入节点表。

---

## 1. 用户与认证

### 1.1 `users`（账号主表）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| id_number | VARCHAR(18) UNIQUE NOT NULL | 身份证号 |
| name | VARCHAR(50) | 姓名 |
| phone | VARCHAR(20) | 手机号 |
| created_at | DATETIME | 创建时间 |
| updated_at | DATETIME | 更新时间 |

### 1.2 `user_face_profiles`（人脸档案 — 仅存图片即可）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| user_id | BIGINT NOT NULL FK → users.id | 用户 ID |
| face_image_url | VARCHAR(500) NOT NULL | 人脸照片地址（对象存储或静态资源路径） |
| created_at | DATETIME | 创建时间 |
| updated_at | DATETIME | 更新时间 |

> 说明：当前设计**不存**特征向量；若后续做人脸比对，可再增加 `face_feature`、`algorithm_version` 等字段。

---

## 2. 个人档案与参保账户

### 2.1 `citizen_profiles`（个人档案）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| user_id | BIGINT UNIQUE FK → users.id | 用户 ID |
| gender | VARCHAR(10) | 性别 |
| birthday | DATE | 出生日期 |
| address | VARCHAR(255) | 住址 |
| residence_place | VARCHAR(100) | 参保地 |
| entity_ss_card_no | VARCHAR(64) | 实体社保卡号 |
| updated_at | DATETIME | 更新时间 |

### 2.2 `insurance_accounts`（保险账户）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| user_id | BIGINT FK → users.id | 用户 ID |
| insurance_type | VARCHAR(30) NOT NULL | EMPLOYEE_MEDICAL（职工医保）、RESIDENT_MEDICAL（城乡居民医保）、RESIDENT_SOCIAL（城乡居民社保）、FLEXIBLE_SOCIAL（灵活就业社保）等 |
| status | VARCHAR(20) | ACTIVE / INACTIVE |
| account_no | VARCHAR(64) | 账户编号 |
| created_at | DATETIME | 创建时间 |
| updated_at | DATETIME | 更新时间 |

---

## 3. 医保相关

### 3.1 `medical_payment_records`（医保缴费记录）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| user_id | BIGINT FK → users.id | 用户 ID |
| period_month | CHAR(7) | 缴费所属月 YYYY-MM |
| base_amount | DECIMAL(12,2) | 缴费基数 |
| personal_amount | DECIMAL(12,2) | 个人部分 |
| company_amount | DECIMAL(12,2) | 单位部分（如有） |
| total_amount | DECIMAL(12,2) | 合计 |
| pay_status | VARCHAR(20) | PAID / PENDING 等 |
| created_at | DATETIME | 记录时间 |

### 3.2 `medical_visit_records`（就医记录）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| user_id | BIGINT FK → users.id | 用户 ID |
| visit_date | DATE | 就诊日期 |
| hospital_name | VARCHAR(120) | 医院名称 |
| visit_type | VARCHAR(20) | OUTPATIENT / INPATIENT |
| total_cost | DECIMAL(12,2) | 总费用 |
| self_pay | DECIMAL(12,2) | 个人支付 |
| insurance_pay | DECIMAL(12,2) | 统筹支付 |
| created_at | DATETIME | 记录时间 |

### 3.3 `medical_account_details`（医保账户明细）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| user_id | BIGINT FK → users.id | 用户 ID |
| biz_time | DATETIME | 业务时间 |
| biz_type | VARCHAR(30) | IN / OUT / SUBSIDY 等 |
| amount | DECIMAL(12,2) | 金额 |
| balance | DECIMAL(12,2) | 变动后余额 |
| remark | VARCHAR(255) | 备注 |

### 3.4 `medical_reimbursement_claims`（医保报销单）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| claim_no | VARCHAR(40) UNIQUE | 报销单号 |
| user_id | BIGINT FK → users.id | 用户 ID |
| hospital_name | VARCHAR(120) | 就诊医院 |
| visit_date | DATE | 就诊日期 |
| submit_time | DATETIME | 提交时间 |
| estimated_amount | DECIMAL(12,2) | 预计报销金额 |
| approved_amount | DECIMAL(12,2) | 核定金额（可空） |
| status | VARCHAR(30) | SUBMITTED / ACCEPTED / REVIEWING / APPROVED / PAID / REJECTED |
| created_at | DATETIME | 创建时间 |
| updated_at | DATETIME | 更新时间 |

### 3.5 `medical_reimbursement_steps`（报销流程节点）

见上文 **「报销节点表存在的意义」**。字段示例：

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| claim_id | BIGINT FK → medical_reimbursement_claims.id | 报销单 ID |
| step_code | VARCHAR(30) | SUBMIT / ACCEPT / REVIEW / CALCULATE / PAY / DONE |
| step_name | VARCHAR(50) | 节点名称 |
| step_status | VARCHAR(20) | DONE / CURRENT / PENDING |
| step_time | DATETIME | 节点完成时间（可空） |
| remark | VARCHAR(255) | 备注 |

---

## 4. 电子社保卡与养老资格认证

### 4.1 `e_social_card_applications`（电子社保卡申领）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| user_id | BIGINT FK → users.id | 用户 ID |
| id_number | VARCHAR(18) | 身份证号 |
| status | VARCHAR(20) | APPLIED / ISSUED / REJECTED |
| card_no | VARCHAR(64) | 电子社保卡号（签发后） |
| applied_at | DATETIME | 申请时间 |
| issued_at | DATETIME | 签发时间（可空） |
| reject_reason | VARCHAR(255) | 驳回原因（可空） |

### 4.2 `pension_qualification_records`（养老待遇资格认证 — 仅人脸识别）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| user_id | BIGINT FK → users.id | 用户 ID |
| id_number | VARCHAR(18) | 身份证号 |
| face_image_url | VARCHAR(500) | 本次认证采集的人脸照片（与注册档案可分开存） |
| verify_result | VARCHAR(20) | PASS / FAIL |
| verify_time | DATETIME | 认证时间 |
| next_verify_time | DATETIME | 下次建议认证时间（可空） |
| remark | VARCHAR(255) | 备注 |

> 业务上**只使用人脸识别**一种方式，表中不再设计 `verify_method` 多选；比对逻辑由后端 + 人脸服务完成。

---

## 5. 税务 — 个人所得税（精简版，2.1.1 / 2.1.2）

设计原则：**尽量少表、少字段**；申报详情用 **JSON 一张存**；完税证明 **默认不落库**，仅按缴款明细汇总后**即时生成 PDF**。

### 5.1 `pit_declaration_records`（申报记录 + 申报表详情合一）

列表筛选与详情弹窗共用一行：**列表用下列扁平字段**，**《纳税申报表》明细**放入 `return_detail`（JSON），避免再拆子表。

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| user_id | BIGINT NOT NULL FK → users.id | 用户 ID |
| declaration_no | VARCHAR(64) UNIQUE | 申报编号/受理号（可空，无则展示 id） |
| tax_year | SMALLINT NOT NULL | **所得年度**，筛近 3～5 年 |
| income_category | VARCHAR(40) NOT NULL | **所得项目**（如 `WAGE_SALARY`、`LABOR_REMUNERATION` 等） |
| filing_status | VARCHAR(30) NOT NULL | **申报状态**（如 `SUBMITTED`、`SETTLED`、`AMENDED` 等） |
| submitted_at | DATETIME | 申报时间（可空） |
| return_detail | JSON | **申报表详情**：收入额、减除费用、应纳税额等键值均可放此处，前端按需解析 |
| created_at | DATETIME | 创建时间 |
| updated_at | DATETIME | 更新时间 |

> `return_detail` 示例键：`grossIncome`、`standardDeduction`、`taxPayable`、`taxPrePaid` 等，与前端字段一一对应即可。

---

### 5.2 `pit_tax_payment_items`（已缴税款明细 — 完税证明汇总唯一数据源）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| user_id | BIGINT NOT NULL FK → users.id | 用户 ID |
| payment_date | DATE NOT NULL | 入库/所属日期，**按起止日期筛选** |
| amount_paid | DECIMAL(18,2) NOT NULL | **实缴税额**（正数） |
| created_at | DATETIME | 创建时间 |

> **完税证明**：`SUM(amount_paid) WHERE user_id=? AND payment_date BETWEEN ? AND ?`；PDF、印章、验证码在**服务端生成流或临时文件**，响应下载即可，**不必再建证明表**。  
> 若以后要支持「同一份证明重复下载、对外验真编号查库」，可再加一张**可选**小表（见下），**MVP 可省略**。

---

### 5.3 （可选）`pit_certificate_snapshots` — 仅当需要留痕/复下载时再加

若不建本表，则**不产生**持久化的「证明编号 ↔ PDF」关联；验真可依赖征管侧或短期缓存（如 Redis），与本文档无关。

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| user_id | BIGINT NOT NULL FK → users.id | 用户 ID |
| period_start | DATE NOT NULL | 区间起 |
| period_end | DATE NOT NULL | 区间止 |
| total_paid | DECIMAL(18,2) NOT NULL | 当时汇总税额 |
| pdf_url | VARCHAR(500) | 对象存储路径（若不落盘可空） |
| verify_code | VARCHAR(32) UNIQUE | 对外验证码（可空） |
| created_at | DATETIME | 生成时间 |

---

### 5.4 `vat_payment_records`（增值税缴纳记录 — 发票开具的可选来源）

用途：在政务平台中，用户（个人/企业）可能需要对其**已缴的增值税**进行查询，并基于某一笔（或某一期间汇总）申请开具/下载电子发票。  
设计原则：**先做最小可用**——以“已缴记录”为主，开票信息由业务接口生成/返回；若后续要留痕/验真，再补发票快照表。

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| user_id | BIGINT NOT NULL FK → users.id | 用户 ID |
| taxpayer_type | VARCHAR(20) NOT NULL | 纳税人类型：`PERSONAL` / `ENTERPRISE` |
| taxpayer_name | VARCHAR(120) | 纳税人名称/抬头（个人可空，企业建议填） |
| taxpayer_tax_no | VARCHAR(32) | 纳税人识别号（个人可空，企业建议填） |
| tax_period_start | DATE NOT NULL | 税款所属期起 |
| tax_period_end | DATE NOT NULL | 税款所属期止 |
| payment_date | DATE NOT NULL | 缴纳日期 |
| amount_excl_tax | DECIMAL(18,2) NOT NULL | 不含税金额（计税基础） |
| tax_rate | DECIMAL(9,6) NOT NULL | 税率（如 0.03 / 0.06） |
| tax_amount | DECIMAL(18,2) NOT NULL | 税额 |
| amount_incl_tax | DECIMAL(18,2) NOT NULL | 价税合计（通常 = amount_excl_tax + tax_amount） |
| pay_channel | VARCHAR(30) | 缴纳渠道（如 `E_TAX` / `BANK`，可空） |
| biz_ref_no | VARCHAR(64) | 业务关联号/缴款书号（可空，便于对账） |
| status | VARCHAR(20) NOT NULL | 状态：`PAID` / `REFUNDED` / `CANCELED` 等 |
| created_at | DATETIME | 创建时间 |
| updated_at | DATETIME | 更新时间 |

> 说明：若后续需要“同一笔税款对应多张电子发票、重复下载、对外验真”，可增设 `vat_invoice_snapshots`（存发票代码/号码/校验码/PDF URL/开票时间等），MVP 可先不建。

---

## 6. 户籍和出入境（线上预填 + 线上预约 — 精简版）

业务约束（与产品一致）：

- 用户侧只做 **线上预填信息**、**线上预约**；**窗口办理进度不在本系统推进**，仅在库中维护 `status` 供进度查询展示。
- 三种办事类型共用 **一张申请主表**：`NEWBORN_REGISTRATION`（新生儿落户）、`HOUSEHOLD_MIGRATION`（户口迁移）、`PASSPORT_APPLICATION`（护照申办）。
- 各业务差异字段放入 **`prefill_detail`（JSON）**，避免为三套业务各拆一张宽表。

### 6.1 `hukou_immigration_applications`（户籍/出入境办事申请）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| user_id | BIGINT NOT NULL FK → users.id | 申请人（登录用户） |
| application_no | VARCHAR(40) UNIQUE | 网上申请/预受理号（可空，无则前端展示 id） |
| service_type | VARCHAR(40) NOT NULL | `NEWBORN_REGISTRATION` / `HOUSEHOLD_MIGRATION` / `PASSPORT_APPLICATION` |
| status | VARCHAR(30) NOT NULL | 办理状态（见下枚举，线下推进仅改库，不做本系统流程引擎） |
| appointment_date | DATE | 预约办事日期（可空：未预约前） |
| appointment_time_slot | VARCHAR(20) | 预约时段（如 `AM`、`PM` 或 `09:00-10:00`，由产品约定） |
| appointment_office | VARCHAR(120) | 预约网点名称或编码（可空） |
| prefill_detail | JSON NOT NULL | **预填内容**：按 `service_type` 存不同键 |
| remark | VARCHAR(255) | 备注（可空） |
| submitted_at | DATETIME | 预填提交时间（可空） |
| appointment_submitted_at | DATETIME | 预约提交时间（可空） |
| created_at | DATETIME | 创建时间 |
| updated_at | DATETIME | 更新时间 |

**`status` 建议枚举（MVP）**

| 值 | 说明 |
|----|------|
| `DRAFT` | 草稿（可选：若后端支持暂存） |
| `PREFILL_SUBMITTED` | 已提交预填，待预约 |
| `APPOINTMENT_BOOKED` | 已预约 |
| `PROCESSING` | 窗口办理中（线下更新，仅存储） |
| `COMPLETED` | 已办结 |
| `CANCELLED` | 已取消 |
| `REJECTED` | 不予受理/驳回（可空理由放 `remark`） |

**`prefill_detail` 示例键（与前端字段对齐即可）**

- 新生儿落户：`babyName`、`babyBirthDate`、`babyGender`、`birthCertNo`、`fatherName`、`fatherIdNumber`、`motherName`、`motherIdNumber`、`intendedHouseholdAddress` 等。
- 户口迁移：`applicantName`、`idNumber`、`fromAddress`、`toAddress`、`migrationReason`、`contactPhone` 等。
- 护照申办：`applicantName`、`idNumber`、`birthDate`、`householdAddress`、`purpose`、`destination`、`contactPhone` 等。

---

## 7. 住房和建设（公积金 + 不动产 + 保障房认证 — 精简版）

业务约束（与产品一致）：

- 公积金服务需覆盖：**账户查询、提取申请、贷款申请、贷款查询**。
- **同一用户仅允许一笔未结清公积金贷款**（可通过业务约束：`status IN ('SUBMITTED','APPROVED','REPAYING')` 唯一）。
- 保障性住房资格认证流程：先做人脸认证，再做房产与公积金余额校验。
- 资格核心规则：
  1) 申请城市存在本人房产 → 不通过；
  2) 公积金账户余额 > 阈值 → 不通过。

### 7.1 `housing_fund_accounts`（公积金账户）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| user_id | BIGINT NOT NULL UNIQUE FK → users.id | 一人一账户 |
| account_no | VARCHAR(40) NOT NULL UNIQUE | 公积金账号 |
| account_status | VARCHAR(20) NOT NULL | 账户状态：`ACTIVE` / `FROZEN` / `CLOSED` |
| base_city_code | VARCHAR(20) | 缴存地编码 |
| base_city_name | VARCHAR(50) | 缴存地名称 |
| balance | DECIMAL(18,2) NOT NULL DEFAULT 0 | 账户余额 |
| monthly_contribution | DECIMAL(18,2) NOT NULL DEFAULT 0 | 月缴存额 |
| created_at | DATETIME | 创建时间 |
| updated_at | DATETIME | 更新时间 |

### 7.2 `housing_fund_withdrawal_applications`（公积金提取申请）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| user_id | BIGINT NOT NULL FK → users.id | 申请人 |
| withdrawal_no | VARCHAR(40) UNIQUE | 申请单号 |
| amount | DECIMAL(18,2) NOT NULL | 提取金额 |
| reason | VARCHAR(40) NOT NULL | 提取原因：`RENT` / `HOUSE_PURCHASE` / `RETIREMENT` 等 |
| bank_card_no | VARCHAR(40) | 到账卡号（可脱敏存储） |
| status | VARCHAR(20) NOT NULL | `SUBMITTED` / `APPROVED` / `REJECTED` / `PAID` |
| remark | VARCHAR(255) | 备注 |
| created_at | DATETIME | 创建时间 |
| updated_at | DATETIME | 更新时间 |

### 7.3 `housing_fund_loan_applications`（公积金贷款申请）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| user_id | BIGINT NOT NULL FK → users.id | 申请人 |
| loan_no | VARCHAR(40) UNIQUE | 贷款申请号 |
| amount | DECIMAL(18,2) NOT NULL | 贷款金额 |
| years | INT NOT NULL | 贷款年限 |
| annual_rate | DECIMAL(9,6) | 年利率（可由后端审批时填） |
| purpose | VARCHAR(40) | 用途：`FIRST_HOME` / `IMPROVEMENT` 等 |
| property_address | VARCHAR(200) | 房产地址 |
| status | VARCHAR(20) NOT NULL | `SUBMITTED` / `APPROVED` / `REJECTED` / `REPAYING` / `CLOSED` |
| remark | VARCHAR(255) | 备注 |
| created_at | DATETIME | 创建时间 |
| updated_at | DATETIME | 更新时间 |

> 建议业务约束：同一 `user_id` 在 `SUBMITTED` / `APPROVED` / `REPAYING` 状态下仅允许 1 条记录。

### 7.4 `real_estate_properties`（不动产登记）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| user_id | BIGINT NOT NULL FK → users.id | 登记人 |
| certificate_no | VARCHAR(60) NOT NULL | 不动产权证号 |
| city_code | VARCHAR(20) NOT NULL | 城市编码 |
| city_name | VARCHAR(50) NOT NULL | 城市名称 |
| district_name | VARCHAR(50) | 区县 |
| address | VARCHAR(255) NOT NULL | 房产地址 |
| area_square_meters | DECIMAL(10,2) | 建筑面积 |
| ownership_type | VARCHAR(30) | `SOLE` / `JOINT` 等 |
| acquired_date | DATE | 取得日期 |
| created_at | DATETIME | 创建时间 |
| updated_at | DATETIME | 更新时间 |

### 7.5 `affordable_housing_qualification_applications`（保障房资格申请）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| user_id | BIGINT NOT NULL FK → users.id | 申请人 |
| application_no | VARCHAR(40) UNIQUE | 资格申请号 |
| apply_city_name | VARCHAR(50) NOT NULL | 申请城市名称（用于“同名城市”房产校验） |
| apply_city_code | VARCHAR(20) | 申请城市编码（可选，若业务侧仍需编码可保留） |
| face_verify_status | VARCHAR(20) NOT NULL | 人脸认证状态：`PASS` / `FAIL` / `PENDING` |
| property_check_passed | TINYINT(1) NOT NULL | 房产校验是否通过（申请城市无房产） |
| housing_fund_balance_snapshot | DECIMAL(18,2) NOT NULL | 校验时公积金余额快照 |
| housing_fund_threshold | DECIMAL(18,2) NOT NULL | 当次阈值快照 |
| eligibility_result | VARCHAR(20) NOT NULL | `ELIGIBLE` / `NOT_ELIGIBLE` |
| status | VARCHAR(20) NOT NULL | `SUBMITTED` / `APPROVED` / `REJECTED` |
| reason | VARCHAR(255) | 不通过原因 |
| created_at | DATETIME | 创建时间 |
| updated_at | DATETIME | 更新时间 |

---

## 8. 营商与工商（企业设立、企业管理、招聘与人才投递）

业务与前端模块对应关系简述：

- **企业注册**：用户提交设立登记 → 生成受理号 / 统一社会信用代码（核准后）。
- **企业管理**：同一用户可绑定多家企业；岗位列表、人才投递在企业维度下展示。
- **招聘公布**：企业发布/编辑/下架岗位（`job_postings`）。
- **人才侧 / 就业模块**：求职者需完成 **人才等级认证**（`talent_level_certifications`，一人一证）后，方可在 **招聘市场** 对 `job_postings` 发起申请；申请写入 **`job_applications`**（与企业管理中「投递人才」为同一张业务表，企业通过 `enterprise_id` + `job_posting_id` 筛选，求职者通过 `applicant_user_id` 查看「我的申请」）。
- **人才档案 `talent_profiles`**：可选；认证通过后可将 `highest_education` 等同步或关联至该表，供企业列表展示摘要。

### 8.1 外键与模块边界说明

| 关系 | 说明 |
|------|------|
| **营商表 → `users`** | 经办人、企业绑定账号、注销操作人等均指向平台登录用户。 |
| **人才认证 → `users`** | `talent_level_certifications.user_id` **唯一**：同一登录用户仅允许一条 **已通过** 的认证记录。 |
| **人才表 → `users`** | 投递人 = 求职者账号；`talent_profiles` 与 `citizen_profiles` 可并存（一个自然人一个 `user_id`）。 |
| **`job_applications` → `job_postings` + `enterprises` + `users`** | 一条申请对应一个岗位、一家企业、一个求职用户；**企业端**维护处理结果字段，**求职端**维护进度展示字段（见 §8.6）。 |
| **`job_applications` → `talent_level_certifications`（可选 FK）** | 记录提交申请时持有的认证快照（便于审计）；申请接口应校验该用户存在 `status=CERTIFIED` 的认证。 |

> 实现时：数据库层建 **FK 约束**；跨模块查询在应用层按 `user_id` / `enterprise_id` 做权限校验（仅本人或本企业管理员可读）。  
> **招聘市场列表** 即：`job_postings` 中 `status='PUBLISHED'` 且所属 `enterprises` 未注销，按关键字与薪资规则筛选（薪资可为解析 `salary_range` 或使用冗余数值列，见 §8.4 扩展说明）。

---

### 8.2 `enterprises`（企业主体 / 设立登记结果）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| application_no | VARCHAR(40) UNIQUE | 受理号/申请编号 |
| unified_social_credit_code | VARCHAR(32) UNIQUE | 统一社会信用代码（核准后写入，受理前可空） |
| enterprise_name | VARCHAR(200) NOT NULL | 企业名称 |
| enterprise_type | VARCHAR(40) NOT NULL | 类型：如 `LLC`（有限责任公司）等，与前端枚举对齐 |
| registered_capital_wan | DECIMAL(18,2) | 注册资本（万元） |
| business_scope | VARCHAR(2000) | 经营范围 |
| registered_address | VARCHAR(500) NOT NULL | 住所 |
| legal_representative_name | VARCHAR(50) NOT NULL | 法定代表人姓名 |
| legal_representative_id_number | VARCHAR(18) NOT NULL | 法人身份证号（敏感，需脱敏展示） |
| contact_phone | VARCHAR(20) NOT NULL | 联系电话 |
| contact_email | VARCHAR(120) | 联系邮箱（可空） |
| status | VARCHAR(30) NOT NULL | `SUBMITTED` / `APPROVED` / `REJECTED` / `CANCELLED` 等 |
| submitted_at | DATETIME | 提交时间 |
| approved_at | DATETIME | 核准时间（可空） |
| cancelled_at | DATETIME | 注销时间（可空） |
| created_at | DATETIME | 创建时间 |
| updated_at | DATETIME | 更新时间 |

> **扩展**：若登记表字段频繁变更，可增设 `registration_payload` JSON 存原始表单快照，与扁平字段二选一或并存（扁平列用于检索、JSON 用于审计）。

---

### 8.3 `enterprise_user_bindings`（企业 ↔ 账号绑定，「我的企业」数据源）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| enterprise_id | BIGINT NOT NULL **FK → enterprises.id** | 企业 ID |
| user_id | BIGINT NOT NULL **FK → users.id** | 可管理该企业的平台用户 |
| role | VARCHAR(20) NOT NULL | `OWNER`（设立人/主账号） / `ADMIN` 等 |
| bound_at | DATETIME | 绑定时间 |

> **唯一约束**：`(enterprise_id, user_id)` UNIQUE，避免重复绑定。

---

### 8.4 `job_postings`（招聘岗位）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| enterprise_id | BIGINT NOT NULL **FK → enterprises.id** | 所属企业 |
| title | VARCHAR(120) NOT NULL | 岗位名称 |
| salary_range | VARCHAR(80) NOT NULL | 薪资范围（展示文案，如 `15K–22K·月`） |
| headcount | INT NOT NULL | 招聘人数 |
| city | VARCHAR(80) NOT NULL | 工作城市 |
| description | VARCHAR(4000) NOT NULL | 岗位说明 |
| requirements_text | VARCHAR(4000) NOT NULL | 任职要求（原文本，多行） |
| published_at | DATETIME NOT NULL | 首次发布时间 |
| updated_at | DATETIME | 最后更新时间（可空） |
| status | VARCHAR(20) NOT NULL | `PUBLISHED` / `CLOSED` 等 |

> 列表接口可对 `requirements_text` 按行拆分为数组返回给前端，与现有 `JobPostingDetail.requirements` 一致。  
> **扩展（可选）**：增加 `salary_min_k`、`salary_max_k`（SMALLINT，月薪千元）便于招聘市场区间筛选与索引；无则由服务端解析 `salary_range` 文本。

---

### 8.5 `talent_profiles`（人才档案 — **人才模块**，与求职投递配合）

与 `citizen_profiles` 区分：**citizen** 偏政务档案；**talent** 偏就业与简历展示。同一 `user_id` 建议仅一行。

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| user_id | BIGINT NOT NULL UNIQUE **FK → users.id** | 求职者用户 |
| display_name | VARCHAR(50) | 对外展示姓名（可脱敏） |
| phone | VARCHAR(20) | 联系电话（可与 `users.phone` 同步） |
| education_summary | VARCHAR(200) | 学历摘要（如 `本科 · 软件工程`） |
| resume_summary | VARCHAR(2000) | 简介/工作经历摘要（可空） |
| updated_at | DATETIME | 更新时间 |

> **本系统定位（仿真）**：不接入真实学信网；认证页「学信网材料」仅为**流程模拟**（用户上传任意 PDF 即可走通业务）。  
> **`education_summary` 来源**：不作为学信网解析结果落库。**后续由用户在「个人中心」维护人才/简历信息时填入或修改**；也可在认证通过后，由服务端用 `talent_level_certifications.highest_education` 映射中文做一次**初始填充**（如仅「本科」），用户仍可在个人中心改写成带专业的摘要。

> **外键**：`user_id` → `users.id`。投递列表展示候选人信息时，优先读 `talent_profiles`，无则回退 `users.name` / 接口脱敏字段。

---

### 8.6 `job_applications`（岗位申请 — **营商端处理 × 就业端进度**，统一业务表）

> **设计意图**：企业管理中的「投递人才」与就业模块「招聘市场 → 申请面试 → 我的申请」共用本表，避免两套投递数据；企业通过 `enterprise_id`、`job_posting_id`、`enterprise_process_status` 管理；求职者通过 `applicant_user_id`、`seeker_progress_status` 展示进度。

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| application_no | VARCHAR(48) UNIQUE | 对外展示编号（如 `JM-…`），招聘市场投递必填 |
| channel | VARCHAR(24) NOT NULL | 申请渠道：`JOB_MARKET`（招聘市场）等 |
| job_posting_id | BIGINT NOT NULL **FK → job_postings.id** | 岗位 |
| enterprise_id | BIGINT NOT NULL **FK → enterprises.id** | 冗余企业 ID，与 `job_postings.enterprise_id` 一致 |
| applicant_user_id | BIGINT NOT NULL **FK → users.id** | 求职者 |
| talent_profile_id | BIGINT NULL **FK → talent_profiles.id** | 可选，展示用 |
| talent_certification_id | BIGINT NULL **FK → talent_level_certifications.id** | 可选，提交申请时持有的认证记录 |
| enterprise_process_status | VARCHAR(24) NOT NULL | 企业处理：`PENDING` / `APPROVED` / `REJECTED`（与现有企业管理接口一致） |
| seeker_progress_status | VARCHAR(32) NOT NULL | 求职侧进度：`SUBMITTED` / `UNDER_REVIEW` / `INTERVIEW_PENDING` / `INTERVIEW_SCHEDULED` / `REJECTED` / `CLOSED`（可与企业操作联动更新） |
| interview_at | DATETIME NULL | 约定面试时间 |
| applied_at | DATETIME NOT NULL | 投递时间 |
| created_at | DATETIME | 创建时间 |
| updated_at | DATETIME | 更新时间 |

> **外键小结**  
> - `job_posting_id` → `job_postings.id`  
> - `enterprise_id` → `enterprises.id`  
> - `applicant_user_id` → `users.id`  
> - `talent_certification_id` → `talent_level_certifications.id`（§8.7）  
> - `talent_profile_id` → `talent_profiles.id`（可选）

> **唯一约束**：`(job_posting_id, applicant_user_id)` UNIQUE。  
> **联动建议**：企业「同意面试」时更新 `enterprise_process_status=APPROVED`、`interview_at`，并同步 `seeker_progress_status=INTERVIEW_SCHEDULED`（或 `INTERVIEW_PENDING` 待求职者确认，由产品定）。

---

### 8.7 `talent_level_certifications`（人才等级认证 — **就业模块**，一人一证）

人脸核验在业务上与注册/养老等一致，可复用人脸比对服务。**学信网环节为仿真流程**：不要求、也不实现与学信网真实对接；`xuexin_verify_file_url` 仅保存用户上传的 **PDF 占位文件**（对象存储或本地路径），用于演示归档与列表展示文件名。

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| user_id | BIGINT NOT NULL UNIQUE **FK → users.id** | 认证人；**唯一约束**保证不可二次认证 |
| certificate_no | VARCHAR(48) UNIQUE NOT NULL | 认证编号（展示用） |
| highest_education | VARCHAR(40) NOT NULL | 最高学历编码：`HIGH_SCHOOL_AND_BELOW` / `ASSOCIATE` / `BACHELOR` / `MASTER` / `DOCTOR`（与前端常量一致） |
| xuexin_verify_file_url | VARCHAR(500) NOT NULL | **仿真**：用户上传的 PDF 存储路径（非真实学信网验真结果） |
| face_verify_passed_at | DATETIME NULL | 人脸通过时间（可与养老认证记录一致口径） |
| status | VARCHAR(20) NOT NULL | `CERTIFIED`（MVP 仅已通过；若有审核流可扩展 `SUBMITTED` 等） |
| certified_at | DATETIME NOT NULL | 认证完成时间 |
| created_at | DATETIME | 创建时间 |
| updated_at | DATETIME | 更新时间 |

> **接口**：提交前须完成人脸 `PASS`；若已存在 `user_id` 对应 `status=CERTIFIED`，应拒绝重复提交（HTTP 409 或 `code≠0`）。

---

### 8.8 （可选）`enterprise_operation_logs`（企业注销等人脸留痕）

若企业注销需与人脸认证一致，可单独记流水；也可复用通用审计表。最小字段示例：

| 字段 | 类型 | 说明 |
|------|------|------|
| id | BIGINT PK AUTO_INCREMENT | 主键 |
| enterprise_id | BIGINT NOT NULL **FK → enterprises.id** | 企业 |
| operator_user_id | BIGINT NOT NULL **FK → users.id** | 操作人 |
| operation_type | VARCHAR(40) NOT NULL | 如 `CANCEL_REQUEST` |
| face_image_url | VARCHAR(500) NULL | 本次人脸采集（与 `user_face_profiles` 可区分用途） |
| verify_result | VARCHAR(20) NULL | `PASS` / `FAIL` |
| created_at | DATETIME | 时间 |

---

## 9. 最小可用集合（优先建表）

若希望先快速联调后端与前端，建议优先创建：

1. `users`
2. `user_face_profiles`
3. `insurance_accounts`
4. `medical_payment_records`
5. `medical_reimbursement_claims`
6. `medical_reimbursement_steps`（若需要流程进度则建；否则可暂缓）
7. `e_social_card_applications`
8. `pension_qualification_records`

**税务模块上线时（精简）**，建议增加：

9. `pit_declaration_records`
10. `pit_tax_payment_items`
11. `vat_payment_records`
12. `hukou_immigration_applications`（户籍和出入境：预填 + 预约 + 状态查询）
13. `housing_fund_accounts`
14. `housing_fund_withdrawal_applications`
15. `housing_fund_loan_applications`
16. `real_estate_properties`
17. `affordable_housing_qualification_applications`

**营商与工商 + 就业和人才联动上线时**，在已有 `users` 基础上建议增加：

18. `enterprises`
19. `enterprise_user_bindings`
20. `job_postings`（可选加 `salary_min_k` / `salary_max_k` 便于市场筛选）
21. `talent_level_certifications`（人才等级认证，**先于** `job_applications` 建表；见 §8.7）
22. `talent_profiles`（可选；展示用，与 §8.7 学历可同步）
23. `job_applications`（统一招聘市场 + 企业管理投递；含 `application_no`、`channel`、`enterprise_process_status`、`seeker_progress_status`、`talent_certification_id`，见 §8.6）

可选：`enterprise_operation_logs`（企业注销等人脸留痕，§8.8）

可选：`pit_certificate_snapshots`（仅当需要存 PDF/验证码留痕时）

其余表可按业务迭代逐步补充。

---

*文档随业务迭代可继续在本目录追加 `api-design.md` 等文件。*
