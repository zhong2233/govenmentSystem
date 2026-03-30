# 政务服务系统 — 接口设计说明

本文档与 `database-schema.md` 中的表一一对应（含 **第 8 节营商与工商**、**就业和人才**与 `job_applications` 联动设计），供后端实现与前端联调。  
**约定**：除特别说明外，业务接口需携带登录态（如 `Authorization: Bearer <token>`），服务端根据 token 解析出 `user_id`；未登录返回 `401`。

**统一响应体（建议）**：

```json
{
  "code": 0,
  "message": "ok",
  "data": {}
}
```

`code !== 0` 表示业务失败，`message` 为可读说明。

**前后端约定**：认证等接口（含 `/auth/register`、`/auth/login`、`/auth/account/check`）**须**使用上述统一响应体，业务数据放在 `data` 中；前端仅解析该格式。

**前端本地联调（避免 `Failed to fetch`）**：浏览器从 `http://localhost:5173` 直接请求 `http://localhost:8080` 属于跨域，若后端未配置 CORS，会出现 `TypeError: Failed to fetch`。本项目开发环境默认将 `VITE_API_BASE_URL` 留空，由 Vite 把 `/api` 代理到 `http://localhost:8080`（见 `vite.config.ts`）。若改为前端直连后端，请在 Spring Boot 侧配置 `Access-Control-Allow-Origin` 等 CORS 头。

---

## 1. 登录账号验证 — 查询是否存在对应账号

**对应表**：`users`

**用途**：登录前校验身份证号是否已注册（可选：同时校验姓名是否与库中一致）。

| 项目 | 说明 |
|------|------|
| 方法/路径 | `POST /api/v1/auth/account/check` |
| 请求体 | `{ "idNumber": "string", "name": "string" }` |
| 成功 data | `{ "exists": true, "nameMasked": "张*" }` 或 `{ "exists": false }` |
| 说明 | `exists=true` 表示 `users` 中存在该 `id_number`；若需校验姓名，则同时比对 `users.name`。 |

---

## 1.1 登录（颁发 token）

| 项目 | 说明 |
|------|------|
| 方法/路径 | `POST /api/v1/auth/login` |
| 请求体 | `{ "idNumber": "string", "name": "string" }`（`application/json`） |
| 成功 `data` | `{ "userId": 1, "token": "..." }`（与注册成功结构一致） |

登录页应调用本接口；`account/check` 仍可用于仅查询是否存在账号等场景。

---

## 1.2 获取当前登录用户身份证号（用于“是否本人”校验）

**对应表**：`users`

**用途**：在需要用户输入身份证号的业务（如保障房资格认证）中，先获取当前登录人的身份证号与用户输入值比对，确保为本人操作。

| 项目 | 说明 |
|------|------|
| 方法/路径 | `GET /api/v1/auth/id-number` |
| 认证 | 必填：`Authorization: Bearer <JWT>` |
| 查询参数 | 无 |
| 成功 data | `{ "idNumber": "3415..." }` |
| 失败 | `401`：未登录或 Token 无效；`500`：服务端异常 |
| 说明 | 服务端从 JWT 解析 `user_id`，查询 `users.id_number` 返回；前端仅用于“本人一致性”校验，不建议做展示。 |

---

## 1.3 更新账号姓名与手机（个人中心）

**对应表**：`users`（`name`、`phone`；`id_number` 不在此接口修改）

**用途**：个人中心「账号信息」保存；与 `GET /api/v1/profile` 可选返回的 `account` 字段同源展示。

| 项目 | 说明 |
|------|------|
| 方法/路径 | `PUT /api/v1/auth/profile` |
| 认证 | 必填：`Authorization: Bearer <JWT>` |
| 请求体 | `{ "name": "string", "phone": "string" }`（`application/json`）；`phone` 可为空字符串表示清空或未绑定 |
| 成功 `data` | 可为空对象 `{}`，或 `{ "name": "...", "phone": "..." }`；**须** `code` 表示成功 |
| 失败 | `401`；校验失败 `400` / `code≠0` + `message` |
| 落库 | 按 JWT 解析的 `user_id` 更新 `users.name`、`users.phone`、`updated_at`（若有该字段） |

---

## 2. 注册账号 — 身份证号 + 人脸

**对应表**：`users`、`user_face_profiles`

| 项目 | 说明 |
|------|------|
| 方法/路径 | `POST /api/v1/auth/register` |
| 请求体 | `multipart/form-data`：`idNumber`、`name`、人脸文件字段 `faceImage`（或先走对象存储上传接口，再传 `faceImageUrl`） |
| 业务逻辑 | 1）校验身份证号未注册；2）写 `users`（`id_number`、`name`）；3）人脸存 OSS/本地后写 `user_face_profiles.face_image_url`；4）返回 token 或仅成功（由登录流程决定） |
| 成功 data | `{ "userId": 1, "token": "..." }`（采用 JWT） |

**联调 400（Bad Request）常见原因**：前后端 **multipart 字段名不一致**（如后端写 `@RequestParam("file")` 而前端仍传 `faceImage`）；或 **缺少必填 part**、**身份证/姓名校验失败**。前端可在 `.env.development` 中配置 `VITE_REGISTER_FIELD_ID` / `VITE_REGISTER_FIELD_NAME` / `VITE_REGISTER_FIELD_FACE` 与后端对齐；页面错误提示会尽量展示后端返回的 `message` / `detail`。

---

## 3. 获取个人档案 — 档案 + 保险账户

**对应表**：`citizen_profiles`、`insurance_accounts`

| 项目 | 说明 |
|------|------|
| 方法/路径 | `GET /api/v1/profile` |
| 查询参数 | 无（使用当前登录用户 `user_id`） |
| 成功 data | 见下表 |
| 认证 | 必填：`Authorization: Bearer <JWT>`（登录/注册返回的 token）；`user_id` 由 JWT 解析 |
| 失败 | `401`：未携带 Token、非 Bearer、Token 无效或过期 |

**data 结构示例**：

```json
{
  "profile": {
    "userId": 1,
    "gender": "男",
    "birthday": "1990-01-01",
    "address": "……",
    "residencePlace": "杭州市 西湖区",
    "entitySsCardNo": "****1234"
  },
  "insuranceAccounts": [
    {
      "id": 1,
      "insuranceType": "EMPLOYEE_MEDICAL",
      "status": "ACTIVE",
      "accountNo": "……"
    }
  ],
  "account": {
    "name": "张三",
    "phone": "13800000000"
  },
  "talentProfile": {
    "userId": 1,
    "displayName": "张*",
    "phone": "13800000000",
    "educationSummary": "本科 · 软件工程",
    "resumeSummary": "……"
  }
}
```

- `profile`：`citizen_profiles` 一行（按 `user_id`）；无档案时可为 `null`。
- `insuranceAccounts`：`insurance_accounts` 多行（按 `user_id`）。
- `account`（**可选**）：`users` 的 `name`、`phone`，与个人中心账号区块一致；未实现本字段时前端可仅用登录态本地缓存姓名。
- `talentProfile`（**可选**）：`talent_profiles` 一行；无记录时可省略或 `null`。若实现，可减少前端对 `GET /api/v1/employment-talent/talent-profile` 的单独请求。

### 3.1 更新政务档案（citizen_profiles）

**用途**：个人中心「政务档案」、社保服务页「实体社保卡号」保存等；字段与上表 `profile` 一致（camelCase）。

| 项目 | 说明 |
|------|------|
| 方法/路径 | `PUT /api/v1/profile` |
| 认证 | 必填：`Authorization: Bearer <JWT>` |
| 请求体 | 以下为可选字段，未传字段建议表示**不修改**（与「整段覆盖」二选一，团队需统一；前端当前会传当前表单已填项） |
| 字段 | `gender`（`string`）、`birthday`（`YYYY-MM-DD`）、`address`、`residencePlace`、`entitySsCardNo`（完整卡号；落库 `citizen_profiles.entity_ss_card_no`） |
| 成功 `data` | 可为 `{}`；或返回更新后的 `profile` 对象 |
| 失败 | `401`；`400` / `code≠0` + `message` |
| 落库 | 存在则 `UPDATE`，不存在则 `INSERT`（`user_id` 唯一），刷新 `updated_at` |

**说明**：`entitySsCardNo` 对外展示时可脱敏；用户再次提交完整卡号时应覆盖库中明文（由后端策略决定是否在响应中继续脱敏）。

---

## 4. 缴费记录查询

**对应表**：`medical_payment_records`

| 项目 | 说明 |
|------|------|
| 方法/路径 | `GET /api/v1/medical/payments` |
| 认证 | 必填：`Authorization: Bearer <JWT>` |
| 查询参数 | `startMonth`、`endMonth`（可选，格式 `YYYY-MM`）；`page`、`pageSize`（分页，可选） |
| 成功 data | `{ "list": [ ... ], "total": 100 }` |

**list 单项字段**：与表字段一致，如 `id`、`periodMonth`、`baseAmount`、`personalAmount`、`companyAmount`、`totalAmount`、`payStatus`、`createdAt`。

---

## 5. 就医记录查询

**对应表**：`medical_visit_records`

| 项目 | 说明 |
|------|------|
| 方法/路径 | `GET /api/v1/medical/visits` |
| 认证 | 必填：`Authorization: Bearer <JWT>` |
| 查询参数 | `startDate`、`endDate`（可选）；`page`、`pageSize` |
| 成功 data | `{ "list": [ ... ], "total": 50 }` |

**list 单项**：`visitDate`、`hospitalName`、`visitType`、`totalCost`、`selfPay`、`insurancePay` 等。

---

## 6. 账户明细查询

**对应表**：`medical_account_details`

| 项目 | 说明 |
|------|------|
| 方法/路径 | `GET /api/v1/medical/account-details` |
| 认证 | 必填：`Authorization: Bearer <JWT>` |
| 查询参数 | `startTime`、`endTime`（可选）；`bizType`（可选）；`page`、`pageSize` |
| 成功 data | `{ "list": [ ... ], "total": 200, "latestBalance": "1280.50" }` |

**说明**：

- `list` 中每条含 `bizTime`、`bizType`、`amount`、`balance`、`remark`。
- `latestBalance`（可选）：当前用户医保个人账户**最新余额**，取该用户 `medical_account_details` 中 `biz_time`（及 `id`）最大一条的 `balance`，避免前端再算。

---

## 7. 医保报销单查询 / 进度（列表 + 详情）

**对应表**：`medical_reimbursement_claims`（主单）、`medical_reimbursement_steps`（环节进度，与 `database-schema.md` §3.4、§3.5 一致）

**用途**：办事大厅「医保报销」页查询当前登录人的报销单列表、单条详情及流程节点，用于进度条 / 时间轴展示。

**安全**：所有查询均按 JWT 解析的 `user_id` 过滤，**仅返回** `claims.user_id = 当前用户` 的数据；详情接口中若 `claimId` 不属于当前用户，返回 **`404`**（或不区分 404/403，避免枚举他人单号）。

---

### 7.1 字段与库表映射（JSON 使用 camelCase）

**报销单 `claim`**

| JSON 字段 | 库表 `medical_reimbursement_claims` | 说明 |
|-----------|-------------------------------------|------|
| `id` | `id` | 主键 |
| `claimNo` | `claim_no` | 报销单号，唯一 |
| `hospitalName` | `hospital_name` | 就诊医院 |
| `visitDate` | `visit_date` | 就诊日期，`YYYY-MM-DD` |
| `submitTime` | `submit_time` | 提交时间，ISO 8601 或 `YYYY-MM-DD HH:mm:ss` |
| `estimatedAmount` | `estimated_amount` | 预计报销金额，数字 |
| `approvedAmount` | `approved_amount` | 核定金额，可 `null` |
| `status` | `status` | 见下表「主单状态枚举」 |
| `createdAt` | `created_at` | 创建时间 |
| `updatedAt` | `updated_at` | 更新时间 |

**主单状态枚举 `status`（与库一致）**

| 值 | 含义（展示可参考） |
|----|-------------------|
| `SUBMITTED` | 已提交 |
| `ACCEPTED` | 已受理 |
| `REVIEWING` | 审核中 |
| `APPROVED` | 已核定待拨付 |
| `PAID` | 已拨付 |
| `REJECTED` | 已驳回 |

**流程节点 `steps[]`（每条对应表 `medical_reimbursement_steps` 一行）**

| JSON 字段 | 库表 | 说明 |
|-----------|------|------|
| `id` | `id` | 主键 |
| `claimId` | `claim_id` | 报销单 ID（列表内可省略以减小体积，**建议详情必带**） |
| `stepCode` | `step_code` | 环节编码，见下表 |
| `stepName` | `step_name` | 环节名称（中文，如「提交申请」） |
| `stepStatus` | `step_status` | `DONE` / `CURRENT` / `PENDING` |
| `stepTime` | `step_time` | 该环节完成时间，未发生可为 `null` |
| `remark` | `remark` | 备注（如驳回原因） |

**环节编码 `stepCode`（与库一致，排序用固定顺序）**

| 顺序 | `step_code` | 说明 |
|------|-------------|------|
| 1 | `SUBMIT` | 提交申请 |
| 2 | `ACCEPT` | 受理 |
| 3 | `REVIEW` | 审核 |
| 4 | `CALCULATE` | 核定金额 |
| 5 | `PAY` | 拨付 |
| 6 | `DONE` | 办结 |

返回时 `steps` 数组应按上表 **1→6** 排序，便于前端直接渲染流程图。

---

### 7.2 报销单列表

| 项目 | 说明 |
|------|------|
| 方法/路径 | `GET /api/v1/medical/reimbursements` |
| 认证 | 必填：`Authorization: Bearer <JWT>` |
| 查询参数 | 见下表 |

| 参数 | 类型 | 说明 |
|------|------|------|
| `claimNo` | string | 可选，模糊或精确匹配 `claim_no`（与产品一致即可） |
| `visitDateStart` | string | 可选，就诊日起始 `YYYY-MM-DD` |
| `visitDateEnd` | string | 可选，就诊日结束 `YYYY-MM-DD`（含当天） |
| `submitTimeStart` | string | 可选，提交时间起（ISO 或 `YYYY-MM-DD HH:mm:ss`） |
| `submitTimeEnd` | string | 可选，提交时间止 |
| `status` | string | 可选，单值，等于 `medical_reimbursement_claims.status` |
| `page` | number | 可选，默认 `1` |
| `pageSize` | number | 可选，默认 `10`，上限建议 `100` |

**查询逻辑**：`WHERE user_id = :currentUserId`，再叠加上述可选条件；默认按 `submit_time` **降序**（最新在前）。

**成功 `data`**

```json
{
  "list": [
    {
      "claim": {
        "id": 1,
        "claimNo": "MXB-2026-U01-001",
        "hospitalName": "市第一人民医院",
        "visitDate": "2026-01-08",
        "submitTime": "2026-01-10 09:15:00",
        "estimatedAmount": 1850.0,
        "approvedAmount": 1820.0,
        "status": "PAID",
        "createdAt": "2026-01-10 09:15:00",
        "updatedAt": "2026-01-22 16:30:00"
      },
      "steps": [
        {
          "id": 1,
          "stepCode": "SUBMIT",
          "stepName": "提交申请",
          "stepStatus": "DONE",
          "stepTime": "2026-01-10 09:15:00",
          "remark": null
        }
      ]
    }
  ],
  "total": 1
}
```

- `list`：每一项为「一单 + 其全部节点」；`steps` 必须按 §7.1 环节顺序排列。
- `total`：满足条件的总条数（分页用）。

**可选优化**：若列表页仅需主单、点开才加载节点，可增加查询参数 `includeSteps=false`（默认 `true`），为 `false` 时 `steps` 可为 `[]` 或省略，由后端与前端约定。

---

### 7.3 报销单详情（按 ID）

| 项目 | 说明 |
|------|------|
| 方法/路径 | `GET /api/v1/medical/reimbursements/{claimId}` |
| 认证 | 必填 |
| 路径参数 | `claimId`：对应 `medical_reimbursement_claims.id` |

**权限**：仅当该单 `user_id` 为当前登录用户时返回数据，否则 **`404`**。

**成功 `data`**

```json
{
  "claim": {
    "id": 1,
    "claimNo": "MXB-2026-U01-001",
    "hospitalName": "市第一人民医院",
    "visitDate": "2026-01-08",
    "submitTime": "2026-01-10 09:15:00",
    "estimatedAmount": 1850.0,
    "approvedAmount": 1820.0,
    "status": "PAID",
    "createdAt": "2026-01-10 09:15:00",
    "updatedAt": "2026-01-22 16:30:00"
  },
  "steps": [
    {
      "id": 1,
      "claimId": 1,
      "stepCode": "SUBMIT",
      "stepName": "提交申请",
      "stepStatus": "DONE",
      "stepTime": "2026-01-10 09:15:00",
      "remark": null
    }
  ]
}
```

**失败**：`401`；无权限或不存在 `404`；参数非法 `400`。

---

### 7.4 演示数据

示例插入脚本见 `docs/sql/medical_reimbursement_demo.sql`（`user_id` 1～4 各一单及节点），可用于接口联调。

若当前阶段**不实现**报销查询，可仅保留第 6 节「账户明细」；前端医保报销页可继续展示静态示意，待本节就绪后对接。

---

## 8. 电子社保卡能否申领 — 查询

**对应表**：`e_social_card_applications`、`citizen_profiles`（校验实体卡等规则）

| 项目 | 说明 |
|------|------|
| 方法/路径 | `GET /api/v1/e-social-card/eligibility` |
| 成功 data | `{ "eligible": true, "reason": null }` 或 `{ "eligible": false, "reason": "请先完善实体社保卡号" }` |

**业务规则示例**（可调整）：已申领成功、实体卡未填、黑名单等 → `eligible=false` 并给 `reason`。

---

## 9. 电子社保卡申领

**对应表**：`e_social_card_applications`

| 项目 | 说明 |
|------|------|
| 方法/路径 | `POST /api/v1/e-social-card/apply` |
| 请求体 | `{ "idNumber": "string" }`（与登录用户一致校验） |
| 业务逻辑 | 插入/更新 `e_social_card_applications`：`status=APPLIED`，`applied_at=now()`；异步或同步签发后更新 `ISSUED`、`card_no`、`issued_at` |
| 成功 data | `{ "applicationId": 1, "status": "APPLIED" }` |

---

## 10. 养老资格认证

**对应表**：`pension_qualification_records`

| 项目 | 说明 |
|------|------|
| 方法/路径 | `POST /api/v1/pension/qualification/verify` |
| 请求体 | `multipart/form-data`：`idNumber`、人脸 `faceImage`（或 `faceImageUrl`） |
| 业务逻辑 | 1）人脸与 `user_face_profiles` 或算法比对；2）写 `pension_qualification_records`：`face_image_url`、`verify_result`、`verify_time`、`next_verify_time` |
| 成功 data | `{ "verifyResult": "PASS", "verifyTime": "...", "nextVerifyTime": "..." }` |

**可选查询接口**：`GET /api/v1/pension/qualification/latest` — 返回最近一次认证记录。

---

## 11. 个人所得税 — 申报记录、缴款汇总、完税证明

**对应表**：`pit_declaration_records`、`pit_tax_payment_items`；证明 PDF 可由后者区间 `SUM` 即时生成，**不必**落库（与 `database-schema.md` 一致）。

### 11.1 申报记录分页列表

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `GET /api/v1/pit/declarations` |
| **认证** | 必填：`Authorization: Bearer <JWT>` |
| **查询参数** | `taxYearFrom`、`taxYearTo`（可选，所得年度）；`page`、`pageSize`（可选，默认 `page=1`、`pageSize=10`，`pageSize` 上限 200） |

**成功 `data`**

- `{ "list": [...], "total": n }`
- 列表项字段：`id`、`declarationNo`（库中 `declaration_no` 为空时返回字符串形式的 `id`）、`taxYear`、`incomeCategory`、`filingStatus`、`submittedAt`、`returnDetail`（由 `return_detail` 解析的 JSON 对象，可空；解析失败时为 `null`）

**失败示例**

- `400`：`taxYearFrom` 大于 `taxYearTo` 等参数错误。

---

### 11.2 已缴税款区间汇总

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `GET /api/v1/pit/payments/summary` |
| **认证** | 必填：`Authorization: Bearer <JWT>` |
| **查询参数** | `startDate`、`endDate`（必填，`YYYY-MM-DD`，闭区间，对应 `pit_tax_payment_items.payment_date`） |

**成功 `data` 示例**

```json
{
  "totalPaid": "123.45",
  "itemCount": 7
}
```

`totalPaid` 为十进制字符串（无匹配缴款时为 `"0.00"`）。

**失败示例**

- `400`：缺参、日期格式错误、`startDate` 晚于 `endDate`。

---

### 11.3 完税证明下载（PDF）

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `GET /api/v1/pit/certificate` |
| **认证** | 必填：`Authorization: Bearer <JWT>`；未登录或 Token 无效 → `401`（仍为统一 JSON 错误体） |
| **查询参数** | 同 11.2：`startDate`、`endDate`（必填） |
| **成功响应** | **非 JSON**：`Content-Type: application/pdf`，正文为 PDF 字节流；`Content-Disposition: attachment`，默认识别文件名 `pit-tax-certificate.pdf` |
| **说明** | 汇总与明细均来自 `pit_tax_payment_items`；本机需能加载常见中文字体（如 Windows `Fonts\msyh.ttc` 或 Linux `wqy-microhei`），否则可能返回 `500` 及 JSON 错误体 |

---

### 11.4 个人年度汇算查询

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `GET /api/v1/pit/annual-settlement` |
| **认证** | 必填：`Authorization: Bearer <JWT>` |
| **查询参数** | `taxYear`（必填，`YYYY`） |
| **成功 `data`** | `{ \"taxYear\": 2024, \"filingStatus\": \"SETTLED\", \"taxPayable\": \"7920.00\", \"taxPrePaid\": \"6500.00\", \"taxRefundOrDue\": \"1420.00\" }`（十进制字符串或数字均可，前端统一格式化） |
| **说明** | `taxRefundOrDue` 正=应补税额，负=应退税额；汇算结果可由 `pit_declaration_records.return_detail` 与 `pit_tax_payment_items` 按年度口径聚合得到 |

---

## 12. 增值税 — 缴纳记录查询、电子发票开具（MVP）

**对应表**：`vat_payment_records`（发票可先不落库；如需留痕/验真，可后续补 `vat_invoice_snapshots`）。

### 12.1 查询已缴增值税记录（可开票来源）

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `GET /api/v1/vat/payments` |
| **认证** | 必填：`Authorization: Bearer <JWT>` |
| **查询参数** | `startDate`、`endDate`（可选，`YYYY-MM-DD`，按 `payment_date` 过滤）；`status`（可选，如 `PAID`）；`page`、`pageSize`（可选，默认 `page=1`、`pageSize=10`，上限 200） |
| **成功 `data`** | `{ \"list\": [...], \"total\": n }`，列表项字段建议含：`id`、`taxPeriodStart`、`taxPeriodEnd`、`paymentDate`、`amountExclTax`、`taxRate`、`taxAmount`、`amountInclTax`、`taxpayerType`、`taxpayerName`、`taxpayerTaxNo`、`status` |

**失败示例**：

- `400`：日期格式错误、`startDate` 晚于 `endDate`。

---

### 12.2 开具增值税电子发票（基于缴纳记录）

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `POST /api/v1/vat/invoices/issue` |
| **认证** | 必填：`Authorization: Bearer <JWT>` |
| **请求体** | `{ \"paymentId\": 1, \"invoiceType\": \"VAT_ORDINARY\", \"buyerName\": \"...\", \"buyerTaxNo\": \"...\", \"buyerAddressPhone\": \"...\" }` |
| **业务逻辑** | 1）校验 `paymentId` 属于当前用户且状态可开票；2）按缴纳记录金额/税率生成电子发票要素（代码/号码/校验码等）；3）返回发票摘要（可选：同时生成 PDF 并持久化/缓存） |
| **成功 `data`** | `{ \"invoiceId\": \"VATINV-...\", \"invoiceType\": \"VAT_ORDINARY\", \"issueDate\": \"YYYY-MM-DD\", \"electronicCode\": \"...\", \"electronicNo\": \"...\", \"verifyCode\": \"...\", \"amountExclTax\": \"...\", \"taxAmount\": \"...\", \"amountInclTax\": \"...\" }` |

**失败示例**：

- `400`：参数缺失、`paymentId` 不存在或不属于当前用户；
- `409`：同一 `paymentId` 重复开票（若业务不允许）；
- `500`：生成 PDF/签章/字体等系统错误（返回统一 JSON 错误体）。

---

### 12.3 下载电子发票文件（PDF）

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `GET /api/v1/vat/invoices/{invoiceId}/pdf` |
| **认证** | 必填：`Authorization: Bearer <JWT>`；未登录或 Token 无效 → `401`（仍为统一 JSON 错误体） |
| **响应** | **非 JSON**：`Content-Type: application/pdf`，正文为 PDF 字节流；`Content-Disposition: attachment`，默认识别文件名如 `vat-invoice.pdf` |

---

## 13. 户籍和出入境 — 预填、预约与进度查询

**对应表**：`hukou_immigration_applications`  
**约定**：`serviceType` 取 `NEWBORN_REGISTRATION`（新生儿落户）、`HOUSEHOLD_MIGRATION`（户口迁移）、`PASSPORT_APPLICATION`（护照申办）。窗口办理进度仅通过更新 `status` 等字段体现，本系统不提供线下流程推进接口。

### 13.1 提交预填（新建申请）

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `POST /api/v1/hukou/applications` |
| **认证** | 必填：`Authorization: Bearer <JWT>` |
| **请求体** | `{ "serviceType": "NEWBORN_REGISTRATION", "prefillDetail": { ... } }`（`prefillDetail` 为对象，键与 `database-schema.md` 中示例键及前端表单一致，camelCase） |
| **业务逻辑** | 写入当前 `user_id`；`prefill_detail` ← `prefillDetail`；`status` 建议置为 `PREFILL_SUBMITTED`；可选生成 `application_no`；`submitted_at` 填当前时间 |
| **成功 `data`** | 单条申请对象：建议含 `id`、`applicationNo`、`serviceType`、`status`、`prefillDetail`、`submittedAt` 等（与库字段映射） |

**失败**：`400` 参数缺失或 `serviceType` 非法；`401` 未登录。

### 13.2 提交网上预约

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `POST /api/v1/hukou/applications/{id}/appointment` |
| **认证** | 必填 |
| **请求体** | `{ "appointmentDate": "YYYY-MM-DD", "appointmentTimeSlot": "AM", "appointmentOffice": "市政务服务中心 · 户籍窗口" }` |
| **业务逻辑** | 校验 `{id}` 属于当前用户；写入 `appointment_date`、`appointment_time_slot`、`appointment_office`；`status` 建议置为 `APPOINTMENT_BOOKED`；`appointment_submitted_at` |
| **成功 `data`** | 更新后的申请对象 |

**失败**：`404` 无此办件或无权；`409` 状态不允许再预约（按规则）。

### 13.3 我的办件列表

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `GET /api/v1/hukou/applications` |
| **认证** | 必填 |
| **查询参数** | `serviceType`（可选）、`page`、`pageSize` |
| **成功 `data`** | `{ "list": [...], "total": n }` |

### 13.4 办件详情

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `GET /api/v1/hukou/applications/{id}` |
| **认证** | 必填；仅允许查询本人办件 |
| **成功 `data`** | 单条申请对象 |

### 13.5 按受理号或办件 ID 查询（进度）

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `GET /api/v1/hukou/applications/lookup` |
| **认证** | 必填 |
| **查询参数** | `applicationNo` 与 `id` **至少填一个**（若都填，建议优先 `applicationNo`） |
| **成功 `data`** | 单条申请对象（含 `status`、`appointmentDate` 等，供前端展示进度） |
| **失败** | `404` 未找到或不属于当前用户 |

---

## 14. 住房和建设 — 公积金 / 不动产 / 保障房认证

**对应表**：`housing_fund_accounts`、`housing_fund_withdrawal_applications`、`housing_fund_loan_applications`、`real_estate_properties`、`affordable_housing_qualification_applications`

### 14.1 公积金账户查询

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `GET /api/v1/housing-fund/account` |
| **认证** | 必填：`Authorization: Bearer <JWT>` |
| **成功 `data`** | `{ "accountNo", "accountStatus", "balance", "baseCity", "monthlyContribution", "updatedAt" }` |

### 14.2 公积金提取申请与查询

| 项目 | 说明 |
|------|------|
| **申请路径** | `POST /api/v1/housing-fund/withdrawals/apply` |
| **申请体** | `{ "amount": "3000.00", "reason": "RENT", "bankCardNo": "..." }` |
| **查询路径** | `GET /api/v1/housing-fund/withdrawals/query?page=1&pageSize=20` |
| **成功 `data`** | 列表 `{ "list": [...], "total": n }`；列表项含 `withdrawalNo`、`amount`、`reason`、`status` |

### 14.3 公积金贷款申请与查询（单人仅一笔未结清）

| 项目 | 说明 |
|------|------|
| **申请路径** | `POST /api/v1/housing-fund/loans/apply` |
| **申请体** | `{ "amount": "500000.00", "years": 20, "purpose": "FIRST_HOME", "propertyAddress": "..." }` |
| **查询路径** | `GET /api/v1/housing-fund/loans/query` |
| **关键规则** | 对 `SUBMITTED/APPROVED/REPAYING` 状态做校验，若已有未结清贷款返回 `409` |

### 14.4 不动产登记

| 项目 | 说明 |
|------|------|
| **登记路径** | `POST /api/v1/real-estate/properties` |
| **登记体** | `{ "certificateNo", "cityCode", "cityName", "districtName", "address", "areaSquareMeters", "ownershipType", "acquiredDate" }` |
| **列表路径** | `GET /api/v1/real-estate/properties` |

### 14.5 保障性住房资格认证（人脸 + 规则校验）

| 项目 | 说明 |
|------|------|
| **步骤0 校验身份证号是否本人** | `GET /api/v1/auth/id-number`：取当前登录用户身份证号，与前端输入值比对；不一致则阻止进入人脸认证 |
| **步骤1 人脸认证（复用）** | 复用养老认证接口：`POST /api/v1/pension/qualification/verify`；成功时 `data.verifyResult = PASS` 视为通过 |
| **步骤2 提交资格申请** | `POST /api/v1/affordable-housing/applications`，体：`{ "idNumber": "...", "cityName": "成都市" }`（建议后端同样校验与登录用户一致；`cityCode` 可选，用于后端需要编码的场景） |
| **业务规则** | 1）**同名城市**（`cityName`）存在本人房产 ⇒ `NOT_ELIGIBLE`；2）公积金余额 \(>\) 阈值（默认 150000）⇒ `NOT_ELIGIBLE`；3）人脸认证非 `PASS` ⇒ `NOT_ELIGIBLE` |
| **申请记录** | `GET /api/v1/affordable-housing/applications` |
| **成功 `data`** | 列表项含 `faceVerifyStatus`、`propertyCheckPassed`、`housingFundBalanceSnapshot`、`housingFundThreshold`、`eligibilityResult`、`reason` |

---

## 15. 营商与工商（企业设立、我的企业、招聘公布、企业侧投递处理）

**对应表**：`enterprises`、`enterprise_user_bindings`、`job_postings`、`job_applications`（`enterprise_process_status`、`interview_at` 等）、可选 `enterprise_operation_logs`  
**说明**：与 **§16 就业和人才** 共用 `job_postings`、`job_applications`；企业端接口仅可操作本企业绑定用户有权限的数据。数据库字段命名见 `database-schema.md` §8.2～§8.6、§8.8。

### 15.1 提交企业设立登记

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `POST /api/v1/business/enterprise-registration` |
| **认证** | 必填 |
| **请求体** | `multipart/json` 与前端一致：`enterpriseName`、`enterpriseType`、`registeredCapitalWan`、`businessScope`、`registeredAddress`、`legalRepresentativeName`、`legalRepresentativeIdNumber`、`contactPhone`、`contactEmail`（可选） |
| **成功 `data`** | `{ "id", "applicationNo", "status", "submittedAt" }`；可同时返回 `unifiedSocialCreditCode`（核准后） |
| **落库** | `enterprises`；并写入 `enterprise_user_bindings`（`role=OWNER`） |

### 15.2 我的企业列表

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `GET /api/v1/business/my-enterprises` |
| **认证** | 必填 |
| **成功 `data`** | `StoredEnterpriseRecord[]`：含 `id`、`applicationNo`、`status`、`submittedAt`、`payload`（设立快照）、`unifiedSocialCreditCode`、`cancelledAt`（若有） |
| **查询逻辑** | 按 `enterprise_user_bindings.user_id = 当前用户` 关联 `enterprises` |

### 15.3 企业岗位列表（管理端：演示岗 + 已发布岗合并）

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `GET /api/v1/business/enterprises/job-postings` |
| **查询参数** | `enterpriseId`（必填） |
| **权限** | 当前用户须绑定该企业 |
| **成功 `data`** | `JobPosting[]`：`id`、`enterpriseId`、`title`、`salaryRange`、`headcount`、`city`、`publishedAt` |

### 15.4 岗位详情（含 JD）

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `GET /api/v1/business/enterprises/job-postings/{jobPostingId}` |
| **查询参数** | `enterpriseId`（必填，与路径中岗位归属一致） |
| **成功 `data`** | `JobPostingDetail`：在 `JobPosting` 基础上增加 `description`、`requirements`（字符串数组） |

### 15.5 招聘公布 — 已发布岗位（仅用户发布记录）

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `GET /api/v1/business/enterprises/published-jobs` |
| **查询参数** | `enterpriseId` |
| **成功 `data`** | `PublishedJobRecord[]`（字段与前端 `PublishedJobRecord` 对齐） |

### 15.6 招聘公布 — 发布 / 修改 / 删除岗位

| 项目 | 说明 |
|------|------|
| **新建** | `POST /api/v1/business/enterprises/published-jobs`，体：`{ enterpriseId, title, salaryRange, headcount, city, description, requirementsText }` |
| **修改** | `POST /api/v1/business/enterprises/published-jobs/update`，体：`{ id, enterpriseId, …同上表单字段 }` |
| **删除** | `POST /api/v1/business/enterprises/published-jobs/delete`，体：`{ id, enterpriseId }` |
| **落库** | `job_postings`（`status=PUBLISHED`） |

### 15.7 企业侧 — 某岗位投递人才列表

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `GET /api/v1/business/enterprises/job-postings/applicants` |
| **查询参数** | `enterpriseId`、`jobPostingId` |
| **成功 `data`** | `JobApplicant[]`：`id`、`jobPostingId`、`enterpriseId`、`name`、`phone`、`education`、`appliedAt`、`status`（映射库表 `enterprise_process_status`：`PENDING`/`APPROVED`/`REJECTED`）、`interviewAt` |
| **数据来源** | `job_applications` 按企业、岗位筛选；展示字段可 join `users` / `talent_profiles` |

### 15.8 企业侧 — 同意申请并约定面试

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `POST /api/v1/business/enterprises/job-postings/applicants/approve-interview` |
| **请求体** | `{ "enterpriseId", "jobPostingId", "applicantId", "interviewAt" }`（`applicantId` 对应 `job_applications.id`） |
| **成功 `data`** | 更新后的 `JobApplicant` 结构 |
| **落库** | `enterprise_process_status=APPROVED`，`interview_at`；**建议同步** `seeker_progress_status=INTERVIEW_SCHEDULED`，便于招聘市场「我的申请」与企业管理一致（见 `database-schema.md` §8.6） |

### 15.9 企业注销

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `POST /api/v1/business/enterprises/cancel` |
| **请求体** | `{ "enterpriseId" }` |
| **前置** | 人脸已通过（前端完成比对后再调用） |
| **落库** | `enterprises.status=CANCELLED` / `cancelled_at`；可选写入 `enterprise_operation_logs` |

---

## 16. 就业和人才（人才等级认证、招聘市场、我的申请）

**对应表**：`talent_level_certifications`、`job_postings`、`enterprises`、`job_applications`（`application_no`、`channel=JOB_MARKET`、`seeker_progress_status`、`talent_certification_id`）、可选 `talent_profiles`  
**说明**：**申请面试**前须校验当前用户存在 `talent_level_certifications` 且 `status=CERTIFIED`；招聘市场列表为已对外的 `job_postings`（及所属未注销企业）。详见 `database-schema.md` §8.1、§8.6、§8.7。  
**仿真约定**：不接入真实学信网；认证中的「学信网 PDF」仅为流程占位。**学历展示摘要 `talent_profiles.education_summary` 规划由个人中心维护**（见 `database-schema.md` §8.5）。

### 16.1 人才等级认证 — 查询当前状态

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `GET /api/v1/employment-talent/talent-level-certification` |
| **认证** | 必填 |
| **成功 `data`** | 未认证：`null`；已认证：`{ "certificateNo", "certifiedAt", "highestEducation", "highestEducationLabel", "xuexinFileName" | "xuexinVerifyFileUrl", "status": "CERTIFIED" }`（展示文件名可由存储路径截取或单独字段） |
| **落库** | `talent_level_certifications` |

### 16.2 人才等级认证 — 提交（学历 + 仿真学籍材料 PDF）

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `POST /api/v1/employment-talent/talent-level-certification` |
| **认证** | 必填 |
| **请求体** | `multipart/form-data`：`highestEducation`（枚举同前端）、`xuexinFile`（PDF，**仿真**：任意合法 PDF 即可，不做学信网验真） |
| **前置** | 人脸须已通过（复用 `POST /api/v1/pension/qualification/verify`，客户端先调） |
| **成功 `data`** | 同 §16.1 已认证结构 |
| **失败** | 已存在认证：`409` 或 `code≠0` + 明确 `message`（不可二次认证） |
| **落库** | 写 `talent_level_certifications`；PDF 存对象存储或本地静态路径，写入 `xuexin_verify_file_url`（占位归档，非真实学信网回执） |

### 16.2.1 人才档案 — 查询（talent_profiles）

**对应表**：`talent_profiles`（与 `citizen_profiles` 区分：本表偏就业/招聘展示）

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `GET /api/v1/employment-talent/talent-profile` |
| **认证** | 必填 |
| **成功 `data`** | 无记录：`null`；有记录：`{ "userId", "displayName", "phone", "educationSummary", "resumeSummary" }`（字段均可选，与库表可空列一致） |
| **失败** | `401`；未实现接口时前端可能收到 `404`，此时个人中心仍可仅依赖表单本地编辑直至后端就绪 |
| **说明** | 若 `GET /api/v1/profile` 已聚合返回 `talentProfile`，本接口仍建议保留，便于就业模块单独联调 |

### 16.2.2 人才档案 — 更新（talent_profiles）

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `PUT /api/v1/employment-talent/talent-profile` |
| **认证** | 必填 |
| **请求体** | `{ "displayName", "phone", "educationSummary", "resumeSummary" }`（均为可选字符串；未传表示不修改 **或** 传空串清空，由后端约定，需与前端对齐） |
| **成功 `data`** | 可为 `{}`；或返回更新后的人才档案对象 |
| **落库** | `user_id` 唯一：无行则 `INSERT`，有则 `UPDATE`，维护 `updated_at` |

### 16.3 招聘市场 — 岗位列表（搜索 + 薪资筛选）

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `GET /api/v1/employment-talent/job-market` |
| **认证** | 建议必填（与现网一致）；也可允许匿名浏览由产品决定 |
| **查询参数** | `keyword`（可选，匹配岗位标题、企业名称、城市）、`salaryMinK`、`salaryMaxK`（可选，月薪千元，与岗位薪资区间 **有交集** 则命中；见前端 `parseSalaryRangeToK` 规则） |
| **成功 `data`** | `JobMarketPosting[]`：`id`（岗位 id）、`enterpriseId`、`enterpriseName`、`title`、`salaryRange`、`headcount`、`city`、`publishedAt` |
| **查询逻辑** | `job_postings` JOIN `enterprises`，`job_postings.status=PUBLISHED`，企业未注销 |

### 16.4 招聘市场 — 申请面试

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `POST /api/v1/employment-talent/job-market/applications` |
| **认证** | 必填 |
| **请求体** | `{ "enterpriseId", "jobPostingId", "enterpriseName", "jobTitle", "salaryRange", "city" }`（企业名与岗位文案可由服务端反查校验，不必信任客户端） |
| **业务校验** | 1）当前用户已人才等级认证；2）`(job_posting_id, applicant_user_id)` 唯一；3）岗位仍有效 |
| **成功 `data`** | `{ "applicationNo", "enterpriseId", "jobPostingId", "enterpriseName", "jobTitle", "salaryRange", "city", "appliedAt", "status" | "seekerProgressStatus", "interviewAt", "lastUpdatedAt" }`（与前端 `MyMarketJobApplication` 对齐；`status` 可为 `seeker_progress_status` 映射） |
| **失败** | 未认证：`403`或业务码 + `message`（前端可特判提示跳转认证页） |
| **落库** | `job_applications`：`channel=JOB_MARKET`，`application_no`，`seeker_progress_status=SUBMITTED`，`enterprise_process_status=PENDING`，`talent_certification_id` 指向当前用户最新 `CERTIFIED` 记录 |

### 16.5 招聘市场 — 我的申请

| 项目 | 说明 |
|------|------|
| **方法 / 路径** | `GET /api/v1/employment-talent/job-market/my-applications` |
| **认证** | 必填 |
| **成功 `data`** | `MyMarketJobApplication[]`：`applicationNo`、`enterpriseId`、`jobPostingId`、`enterpriseName`、`jobTitle`、`salaryRange`、`city`、`appliedAt`、`status`（`seeker_progress_status`）、`interviewAt`、`lastUpdatedAt` |
| **查询逻辑** | `job_applications` WHERE `applicant_user_id` = 当前用户 AND `channel=JOB_MARKET`（若仅一种渠道可省略 channel 条件） |

---

## 与登录的关系（补充）

当前前端为「身份证号 + 姓名」登录，后端建议：

| 接口 | 说明 |
|------|------|
| `POST /api/v1/auth/login` | 请求体：`{ "idNumber", "name" }`，校验 `users` 后签发 token |

第 1 节「账号验证」可合并为登录的前半步，或独立给前端「先查是否存在」使用。

---

## 接口与表对照速查

> **库表**：营商、岗位、人才认证、统一投递的字段级定义见 **`database-schema.md` 第 8 节**；以下「序号」为本文档接口分组，不等同于该文件小节编号。

| 序号 | 接口主题 | 主表 |
|------|----------|------|
| 1 | 账号是否存在 | `users` |
| 1.3 | 更新账号姓名手机 | `users` |
| 2 | 注册 | `users`、`user_face_profiles` |
| 3 | 个人档案（GET/PUT） | `citizen_profiles`、`insurance_accounts`；GET 可选附带 `users`、`talent_profiles` |
| 4 | 缴费记录 | `medical_payment_records` |
| 5 | 就医记录 | `medical_visit_records` |
| 6 | 账户明细 | `medical_account_details` |
| 7 | 报销单/进度 | `medical_reimbursement_claims`、`medical_reimbursement_steps` |
| 8 | 电子卡可否申领 | 规则 + `e_social_card_applications` / `citizen_profiles` |
| 9 | 电子卡申领 | `e_social_card_applications` |
| 10 | 养老资格认证 | `pension_qualification_records` |
| 11 | 个税申报/完税证明 | `pit_declaration_records`、`pit_tax_payment_items` |
| 12 | 个人年度汇算 | `pit_declaration_records`、`pit_tax_payment_items` |
| 13 | 增值税缴纳/发票开具 | `vat_payment_records` |
| 14 | 户籍出入境预填/预约/进度 | `hukou_immigration_applications` |
| 15 | 住房建设（公积金/不动产/保障房） | `housing_fund_accounts`、`housing_fund_withdrawal_applications`、`housing_fund_loan_applications`、`real_estate_properties`、`affordable_housing_qualification_applications` |
| 16 | 营商与工商（§15） | `enterprises`、`enterprise_user_bindings`、`job_postings`、`job_applications`（企业处理字段）、可选 `enterprise_operation_logs` |
| 17 | 就业和人才（§16） | `talent_level_certifications`；`talent_profiles`（§16.2.1 / §16.2.2 GET/PUT）；`job_applications`（`channel=JOB_MARKET`、求职进度字段）、`job_postings`、`enterprises` |

---

*路径前缀 `/api/v1` 可按实际网关调整；字段命名可采用 camelCase（JSON）与数据库 snake_case 在 ORM 层映射。*
