# Daily Report Platform Plan

## 1. 当前目标
- 用网页替代 Excel 日报：工长在线填写、保存历史。
- 通过 AI 对原始日报做润色和项目级汇总，减少人工编辑。
- 所有数据托管在 Supabase Postgres（云端托管版本），同时保留原有权限与内网导出策略。
- 新增“成员管理”模块：成员信息/角色/权限维护，主页增加 `/members` 入口，支持中法双语与导入导出。
- 新增“负责人日志”模块：记录施工负责人原始日志，支持按日查看与历史补录，作为后续 AI 汇总输入。

## 2. 技术基线
- 前端/后端：Next.js（App Router + Server Actions 或 API Routes 即可）。
- 数据库：Supabase Postgres（生产/预发共用），通过 Prisma 进行 schema 管理与迁移。
- AI：服务端调用（OpenAI/自建模型均可），在写 DB 后触发润色与汇总。
- 环境变量：`.env.local` 提供 `DATABASE_URL`（Supabase 连接池端点，对应 `POSTGRES_PRISMA_URL`）、`DIRECT_DATABASE_URL`（Supabase 非连接池端点 `POSTGRES_URL_NON_POOLING`，供 Prisma 迁移使用）、`DEEPSEEK_API_KEY`（DeepSeek Chat Key），以及 R2 存储所需的 `R2_ACCOUNT_ID`、`R2_BUCKET_NAME`、`R2_ENDPOINT`、`R2_ACCESS_KEY_ID`、`R2_SECRET_ACCESS_KEY`（可选 `R2_REGION`）。
- 包管理器：统一使用 `pnpm`，本地与 CI 均不要使用 `npm`/`yarn` 以免锁文件漂移。
- 构建约定：所有服务器/Vercel 构建在运行 `next build` 前必须执行 `prisma generate`（现由 `pnpm run build` 自动完成），以避免缓存造成的旧版 Prisma Client。
- 部署：本地/预发统一连到 Supabase；正式环境可在 Vercel/自托管 Node 上运行，仍复用 Supabase 数据库。

## 3. 待确认输入
1. 日报字段清单：包含字段名、类型、是否必填、分组（例：施工进度、安全、材料）。
2. 用户与流程：谁能填？是否需要账号/审批？是否允许修改历史日报？
3. AI 规则：润色边界、语言风格、摘要模板、是否要中英双语。
4. 汇总需求：按照项目/日期/班组展示？需不需要导出 Excel/PDF？
5. 环境信息：操作系统、Postgres 版本、现有 Next 项目与否、可用的 OpenAI Key。

> 每拿到一项信息，就更新本文件的“待确认输入”或新开“已确定”小节，保持同步。

## 4. 实施步骤（保持顺序执行）
1. **字段结构化**：把 Excel 内容整理成 JSON/表格定义，沉淀到 `/docs/schema-fields.md`（待创建）。
2. **数据库设计**：根据字段定义排出数据模型和迁移脚本。
3. **表单与接口**：Next.js 页面 + API/Server Action，支持工长录入与校验。
4. **AI 处理链路**：提交后写入 DB，并调用 AI 生成润色文本 + 项目摘要，存专表。
5. **汇总与导出**：项目视角的日报列表、搜索、导出（CSV/Excel）。
6. **验收与交付**：联调流程、QA、文档更新（本文件 + 操作指南）。

## 5. 文档协作约定
- 变更需求或决策后，优先更新本文件对应章节。
- 新增具体设计/接口，放在 `docs/` 下独立文件，并在此处加链接。
- 开发按步骤推进，每完成一大步就补充“实施步骤”的进度标记（勾/日期）。

## 6. 预期最终效果
- 工长在网页端快速填写日报，自动校验必填项。
- 系统后台自动润色、生成项目级摘要，形成可检索的日报库。
- 管理端可按项目/时间导出报表，完全替代当前 Excel 流程。

## 7. 财务模块（记账）草案
- 目标：提供项目级别的流水记账，支持序号自动生成与基础筛选，为后续财务报表做准备。
- 核心字段（单行记录）：序号（自动）、项目选择、事由、分类、金额、单位、支付类型、支付状态、支付日期、备注、TVA 税费。
- 需求范围：一条记录即一行，支持增删改查；分类、支付类型需可维护；金额含税标记依赖 TVA 字段。
- 入口：在首页增加“财务记账”入口链接至 `/finance`，作为第三个核心模块。

## 8. 成员管理模块草案
- 目标：集中维护用户共享字段 + 中方扩展字段、角色与权限映射，支持导入/导出与审计；沿用现有 RBAC（用户-角色、角色-权限多对多，权限为资源-动作编码）。
- 页面：成员信息（列表/筛选/详情/编辑，中方扩展字段可选）、角色管理（角色定义 + 关联用户/权限）、权限管理（权限名称/描述/编码维护）、工资发放（每月两次批次录入 + 月度报表）。
- 数据与规则：国籍、岗位自由填；手机号数组不区分主次；在职状态为在职/离职/休假，离职需记录日期与原因（详情展示）；红皮书年限与累计出国年限按年自动递减/递增；中法双语 UI；国籍列表可由管理员 CRUD。
- 入口：主页新增“成员管理”卡片指向 `/members`；详情及字段定义详见 `docs/member-management.md` 与 `docs/schema-fields.md`。

## 9. 产值计量模块草案
- 目标：结合进度分项的设计/完成量与单位价格，为财务与项目管理提供实时的产值进度看板，并辅以完成率参考值。
- 数据与规则：基于 `progress` 聚合数据（分项名称、设计量、完成量、单价与完成百分比），后续若新增字段请同步更新 `docs/schema-fields.md`。
- 入口：主页“入口卡片”新增“产值计量”模块，链接 `/value`，与其他核心入口保持同样的视觉与权限体验（需“进度查看”权限）。
- 价格维护：新增 `/value/prices` 页面，允许按分项定义录入多个“可报价分项名称”（如涵洞的混凝土/模板/钢筋），每个名称绑定规格、计价说明与单价。界面支持增删改查：多规格但同价的分项可只维护默认价（`spec` 为空），需要拆分构件/规格（如涵洞）则创建附加条目，产值统计优先匹配 `phaseDefinitionId+spec`，再回退默认价格，需“进度编辑”权限。
- 2026-10-23 剩余工程确认：在签字账单的价号展开区分别查看原计量细行、已完成待计量和未完成待计量。采用独立的草稿、确认快照、范围和核对记录；初始均为未确认，后续逐价号确认数量。原合同范围默认沿用所选签字行的原单价，无需重复确认；特殊价与变更价单独填写。不改现有签字账单或自动录入推算数量。数据结构、接口和验收要求见 [remaining-work-plans.md](./remaining-work-plans.md)。

## 11. 文档管理模块（提交单/Bordereau Phase 1）

- 范围：仅做提交单线上填充/保存/筛选/导出 PDF（其他文档类型先占位）。
- 现状适配：
  - 报检绑定：报检记录仅存 `documentId`（兼容 `submissionId` 别名），可选 `submissionNumber` 查 Submission 取 `documentId` 绑定；未提供则留空，不再自动创建 Document/Submission。
  - 模板：已存在 `/module/bordereau.html` + `/module/bordereau.css`，但内部值是硬编码（无 `{{ }}` 占位符）；同时保留旧版 `module/index.html`（含 `{{ NUMERO }}` 等占位符）。建议以 `/module/bordereau.html` 为源，补齐占位符并复制到正式的模板存储（如 `app/documents/templates/bordereau.html`），同时保留原文件以便回溯。
  - 导出：已有 `InspectionModule/generate-pdf.mjs` 可抽成组件重用，优先导出 PDF，暂不新增浏览器打印路由。
  - 审计：沿用 `createdBy/updatedBy/createdAt/updatedAt`，暂不新增事件表。
- 设计落地：字段定义见 `docs/schema-fields.md` 的“文档管理”章节；计划在 Prisma schema 新增 `DocumentTemplate`（或 `SubmissionTemplate`）并扩展 `Submission`。
- 近期任务：解析/存储 HTML 模板、自动生成表单、保存 `Submission.data`、生成/缓存渲染 HTML + PDF 导出；列表筛选基于 `Submission.status`/更新时间。

## 13. 大宗物资周计划模块（Weekly Delivery Plan）

- 目标：在 `/resources/weekly-plans` 提供大宗物资周计划录入、状态流转跟踪、Excel / PDF 双导出与代付费用计算，逐步替代当前手工 Excel/PDF 模板。
- 页面结构：
  - 列表页：按项目查看周计划届次，显示 `M/S` 标识、项目、计划周期、审批/编制人与条目数。
  - 详情页：维护计划头信息（开始日期、结束日期、审批人、编制人）与明细表；通过 `planned / in_transit / arrived` 三个状态跟踪执行进度，并在同一页补录到货数量、单价与收货单附件。
- 计划头规则：
  - `month` / `session` 继续保留，用于沿用 `M3S3` 这种届次表达。
  - `weekStartDate` 手工输入，`weekEndDate` 由系统按 `weekStartDate + 7 天` 自动计算。
  - `approver` / `editor` 改为从中方人员名单中选择，数据库保存 `User` 关联，同时落一份名称快照用于 Excel 导出和历史兼容。
- 明细规则：
  - `goodsName` 手工输入，不做硬编码固定列表。
  - `model` 为 JSON 结构，按维度数组保存（维度名 / 数值 / 单位），前端展示时拼成 `6m*5cm*5cm*5mm` 之类文本。
  - `Contact` 实际语义为车牌信息，拆成 `headPlateNumber`（车头车牌）+ `tailPlateNumber`（车尾车牌，可空）；导出时再拼成单列。Prisma 字段通过 `@map` 兼容已存在数据库列。
  - `status` 用于页面内部流转，默认 `planned`；货物出发后改为 `in_transit`，到货后改为 `arrived` 并补录收到数量；若计划作废则改为 `cancelled`。
  - `supplier`、`goodsName`、`unit`、`transporter`、`headPlateNumber`、`tailPlateNumber`、`phone` 保持可手输，同时读取同项目历史记录并去重后形成下拉建议，方便复用。
  - `unitPrice` 录入后会同步刷新“最新历史价”；同货物名 + 同规格使用最新价格，旧价格归档。
  - 到货后可在业务弹窗里直接上传收货单图片或 PDF；文件通过 `FileAsset + FileAssetLink` 绑定到具体周计划明细，支持查看、删除与后续核对。
- 历史价策略：
  - 新建 `WeeklyMaterialLatestPrice` 保存当前最新价。
  - 新建 `WeeklyMaterialPriceHistory` 归档旧价格记录。
  - 当没有历史价时，单价为空；一旦出现记录，后续相同“货物名 + 规格”默认带出最新价，允许人工覆盖。
- 导出：
  - 保留计划版导出，提供 `Excel` 与 `PDF` 两种格式选择。
  - `status`、收到数量、单价与代付费用用于页面跟踪，不写入导出列；`cancelled` 状态的行不会参与导出。
  - 若关联项目中包含 `邦杜库市政路项目`，则 `Nom/Le temps` 按 `BDK/YYYYMMDD` 输出，而不是直接导出 ISO 日期。
  - `Nom` 列优先根据 `goodsNameKey` / 货物字典输出法语名（例如 `柴油 -> Gasoil`、`水泥 -> Ciment`）；未命中字典时回退原始录入值。
  - Excel 导出保留空白签字位，不渲染签名图片；PDF 导出通过 `UserSignature` 渲染审批人与编制人的图片签名，若没有已激活签名则保持空白，不回退为文字署名。

## 待处理任务
- [ ] API 尚未添加鉴权/多角色保护，后续需要接入登录与访问控制。
- [ ] 编写 Prisma/接口层的自动化测试与数据校验（含输入 schema 校验、防止脏数据）。

## 10. Prisma 迁移策略（操作约束）
- 已有库升级：核对目标、备份和待执行 SQL，使用 `pnpm exec prisma migrate deploy`。不要重排、重命名或修改已执行的迁移。新增 `20261230103000_protect_leader_daily_logs` 仅将负责人外键由级联删除改为限制删除，不改日志数据。低流量时执行，若 3 秒内无法取得锁，事务会回滚；先核对约束和迁移状态再处理失败记录。
- 全新离线库：早期目录排序与依赖顺序不同，不能直接从空库跑全量 deploy。先 `pnpm exec prisma generate`，显式设置 `DAILYWORK_BOOTSTRAP_URL`（非连接池直连、空的 public schema），再运行一次 `pnpm run db:bootstrap`。命令分批部署原始迁移，最后使用完整目录部署并检查状态。该命令不接入启动、构建或常规升级。
- 首批历史迁移包含预置账号，初始化期间必须隔离数据库。首批完成后，脚本用 `DAILYWORK_BOOTSTRAP_PASSWORD` 覆盖原密码；不传则随机生成且不输出，适用于自动化测试。初始化失败时不要开放该库，也不要对已有库强制重试。新库未包含线上业务数据，不能代替备份恢复。
- 验证：为专用的本机空库 `dailywork_bootstrap_test` 设置 `DAILYWORK_BOOTSTRAP_TEST_URL`，运行 `node --import tsx --test tests/bootstrapEmptyDatabase.test.ts`。测试会写入该空库，核对迁移校验值、不可变触发器、负责人日志保护和重复初始化拒绝。其他数据库测试使用另一独立库 `dailywork_ai_test`。
- 旧库可能保留 `20251201010000_add_positions` 和 `20260402100000_add_team_daily_logs` 的迁移记录；后续迁移已移除 Position，现行日志使用 LeaderDailyLog。不要为消除差异修改 `_prisma_migrations` 或删除 TeamDailyLog。清理前另行确认外部依赖、数据及恢复方案。
- **禁止**在本地/任何环境直接执行 `npx prisma migrate dev`，因为项目依赖的 Supabase 数据库已集中托管，命令会尝试连接 CI/产线的 pooling 端点导致失败或数据不一致。  
- 要应用 schema 变更，请在受控脚本中编写 SQL migration 并由运维在目标数据库上执行，或以 `prisma migrate deploy` + 预先生成的 migration 文件形式在 CI/production 中同步。  
- 本地可以使用 `prisma db pull` 观察结构，但请不要以 `migrate dev` 形式写入远端；所有由我们提交的 schema 变动必须经过复核并在文档中记录（见本文件 Section 8/9 的规则）。

## 12. AI 对话模块（可拔插）
- 目标：提供一个可复用的 AI 对话引擎，支持意图识别、工具调用、权限校验与多轮回答。
- 约束：通用 API 工具维持只读；周计划专用工具只生成操作预览，用户在对话内确认后由固定业务服务执行。工具必须基于权限放行；输出不暴露思维链。
- 位置：核心在 `lib/ai-chat/`，项目适配在 `lib/ai-chat/adapters/dailywork/`，入口为 `/ai-chat` 与 `app/api/ai-chat`。
- 模型网关：设置 `AI_CHAT_PROVIDER=responses`、`AI_CHAT_BASE_URL`、`AI_CHAT_MODEL`、`AI_CHAT_API_KEY` 可使用 OpenAI Responses 兼容网关；未设置时继续使用 DeepSeek。当前服务器的统一 CLIProxyAPI v8 网关运行于本机 8320 端口，模型为 `gpt-6.1-sol`，并保留本地转写和向量接口。密钥只保留在服务端环境变量中，不传到浏览器。模型可用性必须通过实际推理请求验证，不能只依赖 `/v1/models` 列表。
- 数据检索：API 目录由 `scripts/generate-api-docs.ts` 生成；问答仅开放 `readPolicy.ts` 明确批准的业务 GET 端点，新增路由默认不可用。AI 层补齐目录缺失的权限要求，调用时仍由原业务路由二次鉴权；拒绝重定向和非 JSON 响应。成员完整接口含身份证、医疗、银行及薪酬字段，不提供给 AI，改用最小字段的成员工具。成功调用的相对业务 URL 作为答案来源。新增路由需复核语义、权限、GET 写副作用与响应字段后才可加入批准清单。
- 财务分类：原 `/api/finance/categories` GET 会初始化分类，故不允许 AI 调用；`list_finance_categories` 仅用 Prisma 查询已存在的启用分类，需 `finance:view`，不执行初始化或写库。
- 权限感知提示：财务统计和领导日志的强制查询提示仅对具备相应当前权限的用户启用；无财务权限时不强制重复调用不可用的财务接口。
- 请求保护与追踪：两个 AI 问答入口先鉴权、获取单进程请求额度，再限量读取 JSON 请求体（最多 512 KiB）。默认每用户每分钟最多 8 次、同时最多 2 次，全局同时最多 16 次；可用 `AI_CHAT_REQUESTS_PER_MINUTE`、`AI_CHAT_CONCURRENT_PER_USER`、`AI_CHAT_CONCURRENT_GLOBAL` 调整。超限返回 429 与 `Retry-After`。响应和不含问题正文的服务日志记录同一个 `X-AI-Request-ID`，并记录模型调用次数及 token 使用量。流式连接取消后会中止执行并释放占用。多实例部署前须改用共享存储实现全局限流与持久化用量配额，当前机制不能视为分布式企业配额。
- 会话与记忆：新增按当前账号鉴权的服务端会话、幂等消息和个人记忆。原浏览器按用户 ID 分库的数据保留，仅导入已归属当前账号的旧记录；无归属的 `dailywork-ai-chat` 数据不自动迁移。个人记忆不作为业务数值或授权依据。
- 2026-11-09 业务 AI 升级：完整 Amorce 查询保留全部记录和来源，明确部分结果；周计划使用有时效的预览、版本冲突检查、事务和写后回查；PDF任务持久化，普通/签字PDF生成后只返回私有下载链接，不接入Telegram，CodexBridge机制保持独立。AI入口与业务权限分别校验，撤权后旧业务答案脱敏。保留原聊天入口。实施范围、权限、迁移和隔离验收见 [ai-chat-upgrade.md](./ai-chat-upgrade.md)。
- 2026-11-10 业务 AI 性能修正：Amorce 与周计划专用工具使用自身的范围、覆盖率和预览契约，不再被通用 API 的字段名猜测反复触发重规划；普通 API 的显式证据要求、部分结果提示及用户确认保持不变。工具执行、缓存命中及最终输出前复查完整角色与数据范围，保留接口层的输出前权限检查。回归覆盖中法查询、空计划、多计划、部分结果和 PDF 预览，不以提前结束多目标任务换取速度。
- Prompt：`app/ai-chat/prompt.md` 记录对话协议与工具调用格式。
- API 目录生成：运行 `npx tsc scripts/generate-api-docs.ts --module commonjs --target es2020 --outDir .tmp --esModuleInterop --skipLibCheck`，然后 `node .tmp/generate-api-docs.js`，最后 `rm -rf .tmp`，产物写入 `lib/ai-chat/adapters/dailywork/apiCatalog.ts`。
