# 日报字段整理

## AI 服务端工作流（2026-11-09）

- `AiChatSession`：UUID、所属 `userId`、标题、标题来源（auto/manual）、创建/更新时间；按账号索引。
- `AiChatMessage`：会话、幂等 `clientKey`、user/assistant 角色、正文、服务端时间；`requiredPermissions` 保存服务端答案所需权限，`requiresAdmin` 标记Admin来源；撤权后返回占位说明，不再把原文带入模型。客户端不能指定授权元数据。会话和 clientKey 唯一；游标按整数 ID 排序。
- `AiChatMemory`：账号、global/project/route/session 作用域、作用域键、标题、参考内容、启用状态；账号和作用域唯一。不是业务事实或授权来源。
- `AiChatJob`：账号、可空会话、幂等 requestKey、固定任务种类、状态、预览输入/版本、结果、错误、过期时间、租约令牌/期限和尝试次数。账号和 requestKey 唯一；会话删除时保留任务并置空关联。
- 任务种类：`WEEKLY_PLAN_CHANGE`、`WEEKLY_PDF`。状态：`CONFIRMATION_REQUIRED`、`QUEUED`、`RUNNING`、`SUCCEEDED`、`FAILED`、`CANCELLED`。只有用户确认端点可以从预览进入执行。
- 周计划变更结果和业务行在同一事务提交；PDF结果保存私有 FileAsset ID及是否生成，完成后返回按账号鉴权的下载链接。网页AI不连接Telegram；CodexBridge发送机制独立且不变。不保存用户Cookie或凭证。
- 字段约束、迁移、权限与验收详见 [AI业务工作流](./ai-chat-upgrade.md)。

## 气象条件（Condition météorologique）

- **用途**：记录当天 7h30、12h30、17h30 三个固定时段的天气状况与降雨量。
- **字段**
     1. `Période`：枚举，取值为 `7h30`、`12h30`、`17h30`。
     2. `Condition météorologique`：分类字段，必须从 `E (Ensoleillé)`、`C (Couvert)`、`B (Brouillard)`、`P (Pluie)` 中选择，默认选项为 `E (Ensoleillé)`（晴）。
     3. `Pluviométrie (mm)`：降雨量，单位毫米，可为小数，无降雨填 `0`。

## 工地工时（Horaires du chantier）

- **用途**：记录当日施工时间及可能的停工原因。
- **字段**
     1. `Horaires`：默认值 `7H à 12H / 13H à 17H`，如无特殊情况无需修改。
     2. `Arrêt & Cause`：可选文本字段，仅在存在停工时记录原因，默认留空。

## 日志标题信息

- **用途**：确定日报所属月度与具体日期。
- **字段**
     1. `Année du journal`：下拉选择，仅提供 `2025`、`2026` 两个候选，必填。
     2. `Journal de chantier du mois de`：下拉选择 12 个月（Janvier–Décembre，对应 1–12 月），必填。
     3. `Date`：日期字段（示例 `07/11/2025`），必填。

## 页眉标识（Logos et entités）

- **用途**：展示固定的四个机构标识，不需要动态输入。
- **组件**
     1. `MINISTERE DE L'EQUIPEMENT ET DE L'ENTRETIEN ROUTIER (MEER)`：固定 Logo。
     2. `Maitre d'ouvrage délégué`：固定 Logo。
     3. `Maitre d'œuvre`：固定 Logo。
     4. `Entrepreneur`：固定 Logo。

## 工程名称（Nom du chantier）

- **内容**：固定文本区域，显示
  `TRAVAUX DE RENFORCEMENT DE LA ROUTE BONDOUKOU - BOUNA Y COMPRIS L'AMENAGEMENT DES TRAVERSEES DE BOUNA, BONDOUKOU ET AGNIBILEKROU (MARCHE 2024 - 0 - 11 - 00 - 2 - 0560/-330)`
- **说明**：无需输入，始终展示上述内容。

## Matériel sur le chantier

- **结构**：表格包含四列——`Désignation`（占两列，包含分类及设备清单）、`Total`、`Marche`、`Panne`、`Arrêt`。
- **用途**：逐项记录各类设备在场数量及运行状态（正常/故障/停用）。
- **默认值**：每个设备行的 `Total`、`Marche`、`Panne`、`Arrêt` 读取自 `lib/data/equipment-defaults.json`（若无条目则回退为 `0`），现场可直接覆盖修改。
- **分类与明细**
     - `Camion` 1. Camion benne 4x2 2. Camion benne 6x4 3. Camion benne 8x4 4. Camion semi-remorque 5. Citerne à eau / Pulvérulent 6. Entretien / Ravitailleur Go 7. Plateau / Hyab 8. Rem. Plateau / Porte-chars / Porteur 9. Rem. 10. Répandeuse liant 11. Epandeur ciment 12. Toupie 13. Tracteur routier
     - `Compacteur` 1. Double bille 2. Monobille 3. Pied de mouton 4. Rouleaux à pneu 5. à timon
     - `Engins` 1. Bulldozers 2. Chargeurs 3. Tractopelle 4. Extrudeuse 5. Finisseur 6. Foreuse 7. Niveleuses 8. Pelle à chenille et pneu 9. Recycleuse / Malaxeuse / Raboteuse 10. Tracteur agricole / Balayeuse
     - `Industrie` 1. Centrale à béton 2. Concasseur / Reconstitution 3. Poste d'enrobage 4. Fluxage / Emulsion
     - `Levage` 1. Elevateur à fourche + BOBCAT 2. Grue mobile
     - `Logistique` 1. Bus / Camion personnel 2. Camionnette 3. Ambulance 4. Véhicule léger
     - `Matériels et accessoires` 1. Autre matériel 2. BRH / Pinces demol / Caisson / Bras 3. Compresseur 4. TC / Stations / Centrifugeuses / Potabilisation 5. Cuve à gasoil / Bitume 6. Bétonnière 7. Gravillonneur porté 8. Bitucontainer / Brûleur 9. Brûleur 10. Elargisseur accotement 11. Groupe électrogène 12. Motopompe 13. Poste de soudure 14. Pesage - Pont bascule / Pèse essieux
- **总计**：第二列共有 52 个设备条目（请核对：13 + 5 + 10 + 4 + 2 + 4 + 14）。
- **汇总**：需在表格底部提供 `TOTAL` 行，对每列（`Total`、`Marche`、`Panne`、`Arrêt`）的数量求和。

## Approvisionnement en matériaux

- **用途**：追踪关键材料的库存变化，展示上期库存、入库、出库和最新库存，帮助工地掌握物料保障情况。
- **结构**：表格包含列 `Désignation`、`Stock Préc.`（上期库存）、`Entrée`、`Sortie`、`Nouveau Stock`，所有数值字段支持小数。
- **材料列表**
     1. `Gasoil (l)`
     2. `Essence (l)`
     3. `Bitumes (t)`
     4. `Ciment (t)`
     5. `Fer à béton (t)`
     6. `GNT 0/31,5 (m³)`
     7. `Sable (t)`
     8. `Gravillons (t)`
     9. `Explosifs (t)`
- **自动逻辑**
     1. `Nouveau Stock` 由系统实时计算：`Stock Préc.` + `Entrée` - `Sortie`，界面禁用人工输入。
     2. 新建日报时，系统会回溯最近一份已保存的日报，将其中每种材料的 `Nouveau Stock` 作为本次的 `Stock Préc.` 初值（若没有历史记录则为 `0`）。
     3. 修改历史日报会触发级联回算：从被修改日期起，依次刷新后续日报的 `Stock Préc.` 与 `Nouveau Stock`，确保库存链条连贯。
- **说明**：各材料单位不同，不进行列级汇总。

## Personnel sur le chantier

- **用途**：在统一表格中记录管理层与一线岗位的到岗/缺勤人数，直观反映每日人力配置。
- **结构**：单张表包含列 `Fonction`、`Présent`、`Absent`，所有值为非负整数。
- **岗位列表（管理与支持）**
     1. Directeur de Projet
     2. Directeurs Technique
     3. Directeurs de Travaux
     4. Resp. Admin. et Compt
     5. Ingénieur planning + Ingénieur travaux
     6. Cond. de travaux
     7. Resp. Contrôle qualité
     8. Resp. Topo / BE
     9. Resp. Laboratoire
     10. Resp. Carrière / Industries
     11. Resp. Atelier
     12. Resp HSE
     13. Agent Administratif
     14. Médecins + Ambulanciers
     15. Equipe HSE (Resp Adjt + aides)
     16. Equipe qualité (Resp Adjt + Relais qualité)
     17. Chef de Chantier
- **岗位列表（现场与外协）**
     1. Chef d'Equipe
     2. Pointeurs / Pointeaux
     3. Conducteurs d'engins
     4. Chauffeurs de camion
     5. Chauffeurs de voiture
     6. Ouvriers + manœuvres
     7. Mécaniciens
     8. Equipe labo (Adjt + opérateur + aides)
     9. Equipe topo (Adjt + opérateur + aides)
     10. Cuisiniers / serveurs / femmes de ménage
     11. Soutraitants
     12. Surêté
     13. Equipe Sureté
- **统计行**：表尾包含 `TOTAL` 行汇总在岗/缺勤总计，随后单独一行 `Dont Expatrié` 用于记录外派人数（若无需统计上岗数可仅填写缺勤列），帮助区分本地与外派人力。

## Observations sûreté & environnement

- **Sûreté**：大块富文本区域，用于记录当日安全巡查、门禁及巡逻情况；允许空白，若无事件需填写“RAS”以保留留痕。
- **Environnement**：与 Sûreté 区域宽度一致的多行文本，记录环境保护、扬尘、噪音、水土措施执行情况；支持粘贴监测数据或整改计划。
- **Constatations**：自由文本区域，用于记录现场总体观察、进度异常或质量隐患；鼓励引用具体工点或编号，方便追踪。
- **Evènements particuliers**：专门记录事故、临时封路、重要来访等特殊事件；留足空间填写事件描述、时间、负责人及即时处理结果。若当日无事项可留空或写“无”。

## Travaux exécutés

- **用途**：提供逐类的大幅文本区域，详述当天完成的主要工序、产量、工点及资源投入。若某类无任务可保持空白或写“无”。
- **呈现**：每个模块以标题 + 多行富文本形式呈现，允许插入列表、测量数据或位置描述。
- **模块列表**
     1. `Préparation`
     2. `Terrassement`
     3. `Chaussee`
     4. `Assainissement`
     5. `Sécurité et Signalisation`
     6. `Géotechnique / Essais de laboratoire`
     7. `Divers`
- **记录建议**：在每个区块内注明工点（PK、结构物名称）、完成量、动用设备/人员以及存在的问题。无内容时无需占位文本，保持区域空白即可。

## Contrôles

- **用途**：记录当天完成的内部/外部检查、试验与验收，包括时间、责任人、结果与整改要求。
- **格式**：大块富文本区域，可附带量测数据或引用附件编号；若无检查活动可留空或写“RAS”。

## BE / Topographie

- **用途**：由设计院（BE）或测量组填写放样、复测、形变监测、断面测量等成果。
- **格式**：富文本，可插入坐标、PK、断面图描述等，支持粘贴表格编号或图纸引用。

## Carrière

- **用途**：描述采石场、取料基地或工业产线的生产、库存、运输与质量情况，以及潜在风险。
- **格式**：多行文本，可记录产量、发运批次、问题及处理措施。

## Travaux sous-traités

- **用途**：概述外包单位当天执行的任务、完成量、协调事项与待解决问题。
- **格式**：富文本，可列出分包商名称、作业面位置、进度比对等信息。

## Observations / Divers

- **用途**：补充以上区域未覆盖的其他信息，例如突发事件、资源调配、临时指令或备注。
- **格式**：自由文本，支持列表或段落；若无内容可留空。

## 成员管理（Member）

### UserExpatProfile（当地员工/外籍扩展字段）

- `team`（EQUIPE）：班组/队伍名称，字符串，可空。
- `chineseSupervisorId`（RESPONSABLE CHINOIS）：中方负责人绑定用户 ID，仅允许中国籍成员，可空。
- `contractNumber`（MATRICULE）：合同编号，字符串，可空但需唯一。
- `contractType`（TYPE DE CONTRAT）：枚举 `CTJ` / `CDD`。
- `salaryCategory`（CATEGORIE）：工资等级，字符串，可空。
- `prime`（PRIME）：奖金/补贴金额，数字，可空。
- `baseSalaryAmount` + `baseSalaryUnit`（SALAIRE DE BASE）：基础工资金额与单位；单位枚举 `MONTH` / `HOUR`（业务约束：`CDD` 必须为月单位）。
- `netMonthlyAmount` + `netMonthlyUnit`（NET MENSUEL）：实发工资金额与单位（仅月单位），可空。
- `maritalStatus`（SITUATION MATRIMONIALE）：婚姻状态，字符串，可空。
- `childrenCount`：子女数量，整数，可空。
- `cnpsNumber`（NUMERO CNPS）：CNPS 编号，字符串，可空。
- `cnpsDeclarationCode`（CODE DE DECLARATION CNPS）：申报码，字符串，可空。
- `provenance`（PROVENANCE）：属地/来源，字符串，可空。
- `bankAccountNumber`（NUMERO DE COMPTE BANCAIRE）：银行账户号码，字符串，可空；允许英文字母、数字和空格。
- `bankName`（NOM DE LA BANQUE）：银行名称，字符串，可空。
- `emergencyContactName` + `emergencyContactPhone`（EN CAS D'URGENCES）：紧急联系人姓名与电话，字符串，可空。

### TeamSupervisor（班组负责人绑定）

- `team`（EQUIPE Key）：班组稳定键，字符串，必填；创建后不应随显示名变化而修改。
- `teamFr`（EQUIPE français）：班组法语显示名，字符串，可空（法语界面优先显示）。
- `teamZh`（EQUIPE 中文名）：班组中文显示名，字符串，可空（中文界面优先显示）。
- `teamKey`：班组标准化键（由 `team` 去空格 + 小写得到），用于唯一约束。
- `projectId`：默认项目 ID，可空（用于班组联动项目）。
- `supervisorId`（RESPONSABLE CHINOIS）：绑定的中方负责人用户 ID（仅中国籍成员）。
- `supervisorName`：中方负责人快照名（`name + frenchName`），可空。

### TeamSupervisorHistory（班组负责人历史）

- `teamSupervisorId`：当前班组绑定 ID，可空；删除当前绑定后历史仍保留。
- `team` / `teamKey`：班组稳定键及其标准化键。
- `teamFr` / `teamZh`：该时间段生效的法语/中文显示名。
- `projectId`：该时间段生效的默认项目，可空。
- `supervisorId` / `supervisorName`：该时间段生效的负责人及快照名。
- `effectiveFrom`：生效开始时间。
- `effectiveTo`：生效结束时间，可空（空表示当前有效）。
- `createdAt` / `updatedAt`：时间戳。

### UserProjectAssignment（成员项目历史）

- `userId`：关联成员 ID。
- `projectId`：关联项目 ID。
- `startDate`：项目开始日期。
- `endDate`：项目结束日期，可空（空表示当前项目）。
- `createdAt` / `updatedAt`：时间戳。

### UserContractChange（合同变更历史）

- `userId`：关联成员 ID。
- `team`（EQUIPE）：班组名称，可空。
- `chineseSupervisorId`（RESPONSABLE CHINOIS）：中方负责人 ID，可空。
- `chineseSupervisorName`：中方负责人快照名（`name + frenchName`），可空。
- `position`：岗位名称，可空。
- `contractNumber`（MATRICULE）：合同编号，可空。
- `contractType`（TYPE DE CONTRAT）：枚举 `CTJ` / `CDD`。
- `salaryCategory`（CATEGORIE）：工资等级，可空。
- `salaryAmount` + `salaryUnit`（SALAIRE DE BASE）：基础工资金额与单位，可空。
- `prime`（PRIME）：奖金/补贴金额，可空。
- `startDate` / `endDate`：合同起止日期，可空。
- `changeDate`：变更执行日期。
- `reason`：变更原因，可空。

### UserPayrollChange（工资变更历史）

- `userId`：关联成员 ID。
- `team`（EQUIPE）：当时班组快照，可空。
- `chineseSupervisorId`（RESPONSABLE CHINOIS）：中方负责人 ID，可空。
- `chineseSupervisorName`：中方负责人快照名（`name + frenchName`），可空。
- `salaryCategory`（CATEGORIE）：工资等级，可空。
- `salaryAmount` + `salaryUnit`：工资金额与单位，可空。
- `prime`（PRIME）：奖金/补贴金额，可空。
- `baseSalaryAmount` + `baseSalaryUnit`：基础工资金额与单位，可空。
- `netMonthlyAmount` + `netMonthlyUnit`：实发工资金额与单位，可空。
- `changeDate`：变更执行日期。

### PayrollRun（工资发放批次）

- `year` / `month`：发放月份（两次发放都落在同一月）。
- `sequence`：发放序号（1 = 当月第 1 次，2 = 当月第 2 次）。
- `payoutDate`：发放日期（可根据实际发放日调整）。
- `attendanceCutoffDate`：考勤截止日期（用于判断离职人员是否需要发放）。
- `note`：批次备注，可空。

### UserPayrollPayout（工资发放记录）

- `userId`：关联成员 ID。
- `runId`：关联发放批次 ID（同一批次内每人最多一条记录）。
- `team`（EQUIPE）：当时班组快照，可空。
- `chineseSupervisorId`（RESPONSABLE CHINOIS）：中方负责人 ID，可空。
- `chineseSupervisorName`：中方负责人快照名（`name + frenchName`），可空。
- `contractNumberSnapshot`：工资保存时固化的合同编号快照，可空，用于历史导出与银行转账单。
- `payoutDate`：发放日期。
- `amount`：发放金额。
- `currency`：币种（默认 `XOF`）。
- `note`：备注，可空。

## 负责人日志（LeaderDailyLog）

- **用途**：记录“施工负责人”每日现场日志（原始文本），作为后续 AI 汇总与模板结构化的原始数据来源。
- **来源**：负责人列表来自角色 `施工负责人`；班组信息写入正文，不再结构化绑定。
- **字段**
     1. `logDate`：日志日期（YYYY-MM-DD），必填。
     2. `supervisorId`：负责人用户 ID，必填。
     3. `supervisorName`：负责人姓名快照（`name + frenchName`），必填。
     4. `contentRaw`：现场日志原文（文本，需写明涉及班组），必填。
     5. `createdById` / `updatedById`：创建/更新用户 ID，可空。
     6. `createdAt` / `updatedAt`：创建/更新时间戳。
- **约束**
     1. `logDate + supervisorId` 组合唯一，确保每位负责人每天仅一条日志。
     2. 权限复用 `report:view` / `report:edit`，但保存时需后端校验本人或 Admin。
     3. `supervisorId` 使用 `ON DELETE RESTRICT`。有原始日志的负责人不能删除（成员接口返回 409），离职时保留账号和日志，更新就业状态。创建人和更新人外键仍为 `SET NULL`。

## 道路进度元数据（RoadSection）

- **用途**：由管理员维护道路起终点信息，作为报检与分项工程配置的归属入口。
- **字段**
     0. `slug`：路由标识（仅小写字母/数字/连字符，唯一），创建时指定，用于路段详情 URL，例如 `bondoukou-university`。
     1. `name`：路段名称，文本，必填。
     2. `startPk`：起点标识，文本，支持 `PK0+000` 或交叉口描述，必填。
     3. `endPk`：终点标识，文本，必填。
     4. `projectId?`：关联 `Project`，用于按项目筛选 BoqItem，可空。
     5. `createdAt` / `updatedAt`：系统维护的时间戳，用于审计与排序。

## 道路标准横断面（RoadCrossSection）

- **用途**：按“道路 + 桩号区间”保存标准横断面和宽度口径，作为后续工程量计算的道路宽度来源；不再把宽度写入分项实例名称、备注或临时公式输入。
- **字段**
     1. `id`：唯一标识。
     2. `roadId`：关联 `RoadSection`（必填），表示该横断面属于哪条道路。
     3. `startPk` / `endPk`：适用桩号区间，数值，单位按道路桩号口径理解；`endPk` 不得小于 `startPk`。
     4. `profileCode`：横断面编号或口径名称（如 `PT-2B`、`2B 标准横断面`），必填。
     5. `carriagewayWidthM`：车行道宽度，单位 m，必填。
     6. `leftShoulderWidthM?` / `rightShoulderWidthM?`：左右路肩宽度，单位 m，可空；如果图纸只给合并路肩，可在备注说明分配口径。
     7. `totalWidthM`：用于工程量计算的总宽度，单位 m，必填。
     8. `status`：枚举 `APPROVED` / `ASSUMED_FROM_REFERENCE` / `NEEDS_CONFIRMATION` / `SUPERSEDED`。
     9. `sourceDocumentId?`：关联 `ReceivedDocumentLedger`，指向标准横断面或道路图纸台账记录，可空。
    10. `sourcePage?` / `sourceVersion?`：来源页码、图纸版本或版本补充说明，可空。
    11. `referenceRoadId?`：参照的 `RoadSection`，用于记录“本路无独立图纸但按另一条路横断面执行”的口径，可空。
    12. `note?`：备注，可记录 2C/2D/2E/2F 按 2B 执行、待补图纸等说明。
    13. `createdAt` / `updatedAt`：系统维护的时间戳。
- **状态规则**
     - `APPROVED`：已有明确标准横断面图或已确认的正式口径。
     - `ASSUMED_FROM_REFERENCE`：没有独立横断面页，但按 `referenceRoadId` 对应道路执行。
     - `NEEDS_CONFIRMATION`：已录入临时口径，仍需图纸或负责人确认。
     - `SUPERSEDED`：旧版本口径保留审计，不再作为默认工程量口径。

## 分项定义（PhaseDefinition）

- **用途**：全局的分项模板库，用于跨道路复用分项名称、展示方式及默认的层次/验收内容。
- **字段**
     0. `id`：唯一标识（自增或 UUID）。
     1. `name`：分项名称（如“土方”），与 `measure` 组合唯一，必填。
     2. `measure`：枚举 `LINEAR` / `POINT`，必填。
     3. `pointHasSides`：布尔，仅对 `POINT` 有意义；为 `true` 时单体分项在展示/报检时按左右侧分别呈现，默认 `false`（单行展示）。
     4. `allowLevelCrossingBoth`：布尔，仅对 `POINT` 有意义；为 `true` 时允许平交路口区间/报检选择 `levelCrossingSide=BOTH`，默认 `false`。
     5. `defaultLayers`：字符串数组，模板级默认层次列表，可为空。
     6. `defaultChecks`：字符串数组，模板级默认验收内容列表，可为空。
     7. `isActive`：布尔，控制是否可被新实例选择，默认 `true`。
     8. `createdAt` / `updatedAt`：系统时间戳。

## 分项名称（PhaseItem）

- **用途**：为每个分项模板维护一个或多个“分项名称”（如涵洞的混凝土、模板、钢筋部分），用于绑定工程量清单条目与计量公式。单价字段继续保留用于现有 `/value/prices` 维护与过渡期参考，产值计量将逐步迁移为以绑定的 `BoqItem` 单价为准。
- **字段**
     1. `id`：唯一标识。
     2. `phaseDefinitionId`：关联 `PhaseDefinition`（必填）。
     3. `name`：分项名称（如 “涵洞混凝土”），便于界面展示，必填。
     4. `spec?`：可选规格，用于与进度中 `spec` 字段匹配，默认留空表示面向整个分项。
     5. `measure`：枚举 `LINEAR` / `POINT`，默认继承分项的计量方式，也可重新指定。
     6. `unitString?`：计价单位（如 `m³`、`m²`），仅在 UI 上展示。
     7. `description?`：可填写计价依据、构成组件等说明文字。
     8. `unitPrice?`：金额（decimal，西非法郎），可空，用于现有价格维护与过渡期参考。
     9. `isActive`：布尔，控制此条是否参与列表与产值计算，默认 `true`。
    10. `createdAt` / `updatedAt`：时间戳。

## 分项计量公式（PhaseItemFormula）

- **用途**：为单个分项名称维护一条计量公式（1:1），用于产值计量时计算工程量。
- **字段**
     1. `id`：唯一标识。
     2. `phaseItemId`：关联 `PhaseItem`（唯一）。
     3. `expression`：公式文本（如 `length * width * thickness`）。
     4. `inputSchema?`：JSON 形式的输入参数定义（字段名、单位、提示等）。
     5. `unitString?`：公式输出单位，仅用于展示。
     6. `createdAt` / `updatedAt`：时间戳。

## 分项-清单绑定（PhaseItemBoqItem）

- **用途**：将分项名称与工程量清单条目绑定，支持同一分项名称按项目绑定实际清单条目（`ACTUAL` + `ITEM`）。
- **字段**
     1. `id`：唯一标识。
     2. `phaseItemId`：关联 `PhaseItem`（必填）。
     3. `boqItemId`：关联 `BoqItem`（必填）。
     4. `isActive`：布尔，控制是否参与计价。
     5. `createdAt` / `updatedAt`：时间戳。

## 分项计量输入（PhaseItemInput）

- **用途**：按分项区间录入基础参数（如宽度、厚度、数量等），供公式计算工程量；同时记录手动修订值并用于差异标记。
- **字段**
     1. `id`：唯一标识。
     2. `phaseItemId`：关联 `PhaseItem`（必填）。
     3. `intervalId`：关联 `PhaseInterval`（必填）。
     4. `values`：JSON 形式的输入参数值。
     5. `computedQuantity?`：公式计算结果。
     6. `manualQuantity?`：手动调整值。
     7. `createdAt` / `updatedAt`：时间戳。

## 工程量清单条目（BoqItem）

- **用途**：存储项目级工程量清单条目，支持合同清单与实际清单两类，并保留章节/小计/汇总层级信息，方便后续做计量与月产值统计。
- **字段**
     1. `id`：唯一标识。
     2. `projectId`：关联 `Project`（必填）。
     3. `sheetType`：枚举 `CONTRACT` / `ACTUAL`，区分合同清单与实际清单，默认 `CONTRACT`。
     4. `contractItemId?`：可选，指向合同清单条目，用于建立实际清单与合同清单的映射关系。
     5. `code`：条目编号（如 `100`、`101a`、`TOTAL HTVA`），必填。
     6. `designationZh` / `designationFr`：中法双语名称，必填。
     7. `unit?`：计量单位，可空。
     8. `unitPrice?` / `quantity?` / `totalPrice?`：金额或数量（decimal），允许为空以支持章节标题/汇总行。
     9. `tone`：枚举 `SECTION` / `SUBSECTION` / `ITEM` / `TOTAL`，用于控制显示层级与汇总呈现。
    10. `sortOrder`：排序权重，默认 `0`，用于保持原始清单顺序。
    11. `isActive`：布尔，软删除开关，默认 `true`。
    12. `createdAt` / `updatedAt`：时间戳。

## 工程量计量（期次明细，BoqMeasurement）

- **用途**：记录每期完成工程量，用于生成实际工程量清单、计量单与产值统计。
- **字段**
     1. `id`：唯一标识。
     2. `projectId`：关联 `Project`（必填）。
     3. `boqItemId`：关联 `BoqItem`（必填）。
     4. `period`：期次标识（日期类型，按期次顺序编码存储）。
     5. `quantity`：本期完成量（`Decimal(38,18)`），保留原始工程量小数；单价及金额仍按金额精度存储。
     6. `unitPrice?`：可选月度单价（用于临时调整/变更价）。
     7. `amount?`：本月产值金额（可选，允许前端或报表计算后回写）。
     8. `note?`：备注。
     9. `createdAt` / `updatedAt`：时间戳。

## 签字账单版本（BoqBillRevision）

- **用途**：按项目和整数期次保存已经核对的签字账单文档快照。它与可编辑的 `BoqMeasurement` 编制计量各有来源；正式页面只读取选中的签字版本，不能把两套数相加。
- **身份与状态**：`projectId`、`periodIndex`（1–10000，期0预付款另存）、`revision`；`status` 为 `DRAFT` / `SIGNED`；`isCurrent` 表示本期正式展示版本。`projectId + periodIndex + revision` 唯一，SQL 部分唯一索引确保每期最多一个当前版本。草稿不能成为当前正式版。
- **原件金额**：`currency`（默认 `XOF`），`grossHt`、`netHt`、`vatAmount`、`netTtc` 为可空 `Decimal(30,10)`。归档签字版必须填写原件四项总额；不以工程数量、全局清单价或统一取整公式覆盖它们。签认净应付不表示实际收款。
- **文档内容**：`linesJson` 保存源价号、说明、单位、当期价格和前期/本期/累计的量、额及证据定位；十进制以字符串保留精度，空白为 `null`，允许冲销负量。`rowType` 区分工程行、小计和注释，避免重复汇总。`adjustmentsJson` 保存预付款扣回、质保金扣留、质保金退还、材料扣减、明确其他调整及其正负影响；计算取整差仅为诊断结果，不能凭空作为扣款。
- **累计与证据**：`summaryJson` 保存所选原单的前期/累计金额、税率和是否包含期0等说明；后期重列的历史口径不能覆盖旧原单。`sourceJson` 保存文件 ID、SHA256、页码/工作表/单元格、原始金额文本和核查范围。`signedPdfFileId`、`calculationFileId` 直接引用既有 `FileAsset`，不复制文件；其他证据通过已有文件关联复用。
- **核查与追溯**：`signedAt` 是可空原件日期（`Date`），不能由上传日或文件名推定。`createdAt/createdById`、`verifiedAt/verifiedById`、`activatedAt/activatedById`、`changeReason` 记录归档、签章核查与选版。`contentSha256` 为同一期内容幂等键。
- **不可覆盖**：数据库触发器禁止修改文档字段或删除版本，只允许切换 `isCurrent` 及选版元数据。修订创建新版本。按项目期次加事务锁、校验 `expectedCurrentRevisionId` 后原子切换，历史版本只供查阅，不再次进入正式统计。
- **与旧模块关系**：`ValueBillReview/Record` 仍是道路算量核查；其 `CONFIRMED` 不代表签章。`FinanceLedgerCase` 的原台账金额、发票、支票及流程日期保留，正式签认金额另从当前签字版本关联展示。

## 签字账单修改记录（BoqBillRevisionEvent）

- `revisionId` 关联版本；`kind`、`reason`、`payload` 记录创建与选版（包括上一版本和新选版本）；`actorId`、`createdAt` 记录操作人及时间。
- 记录只追加，数据库触发器禁止更新或删除。版本主要原件的文件外键使用 `Restrict`；文件删除接口也拒绝移除已被版本来源引用的其他证据，避免归档后失去依据。
- `GET/POST /api/value/signed-bills` 分别需要 `value:view` / `value:update`；`PATCH /api/value/signed-bills/[id]/activate` 需要 `value:update`。归档已有签字原件不是电子签署流程。

## 清单剩余范围计划（BoqWorkPlan / Scope / Binding / Allocation / Event）

- **隔离与初始状态**：五张新表独立保存用户未来逐项核定的待计量范围，不修改签字账单、计算底稿、编制计量、原清单价或财务数据，也不把普通合同工作存为现场变更。读取无计划时返回 `UNCONFIRMED`，数量与金额为空；GET 不创建计划或默认完成事实。
- **稳定身份**：`BoqWorkPlan` 以 `projectId + anchorRevisionId + anchorLineKey` 唯一定位源项目；`boqItemId` 可空，价号可重复或空白。源成员为签字 `ITEM` 行及经项目、期次、SHA256 验证的计算明细 manifest 补充模板叶子，不按价号字符串匹配。`BoqWorkBinding` 以 `signedRevisionId + lineKey` 唯一，明确关联计划与原单。
- **未定价原件事项**：`SOURCE_ACTIVITY` 只从同一已验证原件底稿中，包含未映射 `DETAIL` 的真实 `ITEM_HEADER` 派生；以原记录 `recordId` 定位并返回关联 `sourceRecordIds`。原件价号、签认量、单价和金额保留为空，单位仅取原记录。独立显示为待核事项，只能暂存草稿，禁止确认、确认无剩余或核销；不创建虚构清单项，也不写入编制计量。GET 不创建记录，签字原件和既有基线保持原样。
- **范围与量价**：`BoqWorkScope.id` 为稳定 UUID；道路必须属于同一项目，PK、侧别、规格、说明及数量依据独立保存。`completionState` 为已完成/未完成/未知；`scopeBasis` 为原合同/已批变更/待批范围，已批变更需批准依据。`quantity Decimal(38,18)` 可空，`quantityConfirmed` 独立于 `priceJson.confirmed`；数量非负，不自动换算单位或采用全局价。未知单位可存草稿，不能确认。
- **原签字单价默认值**：保存原合同范围时，计划价缺省、空白或与本签字行同价但未确认，自动沿用所选版本精确 `lineKey` 的 `sourceUnitPrice`，保存为 `confirmed=true / ORIGINAL` 并记录版本、价号和条目依据。不同自定义价、变更/暂定价和范围独立价不覆盖；补充模板行、无原签字价或跨价号均不自动补价。原合同计划价不能自动计入已批或待批变更范围。GET 不写入或追认价格，签字账单量价保持原样。
- **确认版本**：`version` 用于乐观锁；`draftJson` 与 `confirmedSnapshotJson` 分开，草稿不替换上次确认。`confirm` 可确认已核部分，但 `scopeComplete=false` 时最终预计量额仍为空；`confirm-none` 必须明确版本、基线、范围完整且空清单。备注选填，未填时按实际操作记录审计说明，逐行数量确认独立保留。历史只读期保留当时确认累计与摘要，并标识历史；当前原单、源修正或 manifest 基线变化时显示 `NEEDS_REVIEW`，不沿用最终预计值。
- **预计口径**：原合同及已批变更的剩余量，与待批范围分别列示。预计最终工程 HT＝签字项目行累计工程金额原值＋经独立确认的适用价格×剩余量；不把历史累计量按新价重算，不用本期净应付代替累计工程金额。未确认数量、价格或完整性不补零；部分完成可拆成不同范围行。
- **只读核销预审**：`BoqWorkAllocation` 预留有正负号的精确增量、来源 Binding、稳定范围、版本及反向关联，本阶段无新增核销接口。`match-preflight` 始终 `written=false`、`matched=false`；后续真实账单绑定流程尚未开放，非空匹配明确返回暂不支持，不能解释为核销已验证。基线期及更早期不能重复核销；负向冲回缺原关联、范围完成事实未确认均返回待核。已有核销的范围不能删除或改写。
- **审计与接口**：`BoqWorkEvent` 每次保存追加前后草稿/确认快照、原因、用户和版本；事件与核销表有禁止修改/删除的触发器。新表外键删除限制，更新级联。`GET /api/value/signed-bills/[id]/work-plans` 需 `value:view`；单项 POST 及 `/work-plans/match-preflight` POST 需 `value:update`。仅项目最大正式期次的当前签字版本可编辑；事务比较 `baselineHash + expectedVersion`，冲突返回409。

## 计量明细（BoqMeasurementDetail）

- **用途**：独立记录计量明细行（按项目、期次、分项清单、路段），用于追踪“每条计量来自哪个路段、多少工程量”，并支持和主计量表做累计核对。
- **字段**
     1. `id`：唯一标识。
     2. `projectId`：关联 `Project`（必填）。
     3. `boqItemId`：关联 `BoqItem`（必填，必须是实际清单条目）。
     4. `roadId`：关联 `RoadSection`（必填）。
     5. `period`：期次标识（日期类型，沿用计量期次编码）。
     6. `startPk?`：起点桩号（文本，可空）。
     7. `endPk?`：终点桩号（文本，可空）。
     8. `side?`：侧别（`BOTH` / `LEFT` / `RIGHT`，可空）。
     9. `quantity`：明细工程量（`Decimal(38,18)`），与本期汇总量使用相同精度。
    10. `manualAmount?`：手填金额（decimal，可空）；为空时前端按 `quantity * BoqItem.unitPrice` 自动计算展示金额。
    11. `note?`：备注。
    12. `createdAt` / `updatedAt`：时间戳。

## 层次与验收内容定义（LayerDefinition / CheckDefinition）

- **用途**：去重存储全局可选的层次/验收内容，供分项模板或分项实例选择与继承，避免同名条目分散为孤立字符串。
- **字段（两类结构一致）**
     0. `id`：唯一标识。
     1. `name`：名称（唯一，不区分大小写），必填。
     2. `isActive`：布尔，可停用旧条目避免继续被选择。
     3. `createdAt` / `updatedAt`：系统时间戳。

## 道路分项实例（RoadPhase）

- **用途**：某条道路上实例化的分项工程，绑定一个分项定义，并允许对默认层次/验收内容进行覆盖或扩展。
- **字段**
     0. `id`：唯一标识。
     1. `roadId`：关联 `RoadSection`。
     2. `phaseDefinitionId`：关联 `PhaseDefinition`（必填）。
     3. `name`：显示名称，默认继承模板，可在实例层重命名。
     4. `measure`：枚举，默认继承模板；如与模板不同则以实例为准。
    5. `intervals`：区间列表 `{ startPk, endPk, side, locationRoadId?, levelCrossingSide?, spec?, billQuantity? }`，实例必填（设计量由此计算）。
        - `spec`：规格，针对边沟、路缘石、过道涵等同一路段存在多种规格的结构物，选填；与层次/验收内容一样绑定在分项上，并在报检弹窗展示。
        - `billQuantity`：计量工程量，选填，无单位。用于结算口径，独立于现场延米/单体展示量。
     6. `pointHasSides`：布尔，仅当 `measure=POINT` 时生效；为 `true` 时单体分项前端按左右侧分开展示点位，默认 `false`。
     7. `layerIds`：引用 `LayerDefinition` 的 ID 列表，实例可选；为空时使用模板默认层次。
     8. `checkIds`：引用 `CheckDefinition` 的 ID 列表，实例可选；为空时使用模板默认验收内容。
     9. `resolvedLayers` / `resolvedChecks`：派生字段（API/视图用），规则为“若实例有绑定则使用实例列表，否则使用模板默认值”。
    10. `designLength`：数值，按区间与侧别计算。
    11. `createdAt` / `updatedAt`：系统时间戳。

> 继承与覆盖规则：路段下新建分项实例时选择一个模板，初始层次/验收内容取模板默认值；实例可新增/删除候选，保存后 `layerIds`/`checkIds` 记录实例实际选中的定义集合。报检弹窗展示与提交时使用 `resolvedLayers`/`resolvedChecks`。

## 分项区间（PhaseInterval）

- **用途**：记录每条区间/点位的起终桩号、规格、层次和计量信息。
- **字段**
     0. `id`：唯一标识。
     1. `phaseId`：关联 `RoadPhase`。
     2. `startPk` / `endPk`：区间起止桩号。
    3. `side`：区间侧别（`BOTH` / `LEFT` / `RIGHT`）。
    4. `locationRoadId?`：真实路段（平交路口时必填；普通路段默认等于 `roadId`）。
    5. `levelCrossingSide?`：平交路口自身侧别（`LEFT` / `RIGHT` / `BOTH`）；`BOTH` 仅当模板 `allowLevelCrossingBoth=true` 且 `measure=POINT` 时可用。
    6. `spec?`：规格文字。
    7. `layers`：字符串数组，记录当前区间可选层次名称，来自提交时 `PhasePayload.intervals.layers`。
    8. `layerIds`：整数数组，对应 `LayerDefinition.id`，由当前区间的层次名称映射为模板的定义 ID，用于区分每条区间各自的层次集合。
    9. `billQuantity?`：计量工料值。
   10. `createdAt` / `updatedAt`：时间戳。

> 说明：保存时会根据模板 `defaultLayers` 里的 `LayerDefinition` 名称做名称 → ID 映射，若某个名称不属于模板则报错；该映射结果记录在 `layerIds`，使每个区间都能各自声明层次 ID 而不会只用分项级的 `layerIds`。

## 报检记录（InspectionRequest）
- **用途**：记录分项的报检预约与提交信息。
- **字段**
     0. `roadId` / `phaseId`：关联路段与分项。
    1. `locationRoadId?`：真实路段（平交路口时必填；普通路段默认等于 `roadId`）。
    2. `levelCrossingSide?`：平交路口自身侧别（`LEFT` / `RIGHT` / `BOTH`）；`BOTH` 仅当模板 `allowLevelCrossingBoth=true` 且 `measure=POINT` 时可用。
    3. `side`：枚举 `BOTH` / `LEFT` / `RIGHT`（主路段侧别）。
    4. `startPk` / `endPk`：起讫桩号。
    5. `appointmentDate`：预约报检日期（日期粒度）。
    6. `submittedAt` / `submittedBy`：报检提交时间与提交人。
    7. `status`：枚举 `PENDING` / `SCHEDULED` / `SUBMITTED` / `IN_PROGRESS` / `APPROVED`。
    8. `updatedAt` / `updatedBy`：最近更新时间与更新人。
    9. `layers` / `checks` / `types`：数组字段，记录层次、验收内容、报检类型。
   10. `submissionOrder`：提交单编号（历史字段，已弃用），数字，可空；新绑定以 `InspectionEntry.documentId` → `Submission.submissionNumber` 为准。
   11. `remark`：多行备注。

## 财务记账字段（FinanceEntry）

- **用途**：记录项目级财务流水，分类依赖 `lib/data/finance-cost-categories.json` 的树状分类。
- **字段**
     0. `id`：唯一标识（UUID）。
     1. `sequence`：自增流水号，按创建顺序生成。
     2. `projectId`：关联项目（必填，独立于道路 `RoadSection`，用于在同一系统下管理不同项目的财务，不与道路进度绑定）。
     3. `reason`：事由（文本，必填）。
     4. `categoryKey`：所选分类叶子节点的 key（必填，对应分类树的 `key`）。
     5. `parentKeys`：字符串数组，从根到父节点的 key，便于快速还原路径/面包屑与筛选（保存时写入）。
     6. `amount`：金额（decimal，必填）。
     7. `unitId`：关联金额单位字典（必填，可维护列表，初始包含“西法”“美金”“人民币”）。
     8. `paymentTypeId`：关联支付方式字典（必填，可维护列表，初始包含“现金”“现金支票”“转账支票”“办事处代付”“无票据支出”）。
     9. `paymentDate`：支付日期（日期，必填；待支付时可作为预计支付日期）。
    10. `paymentStatus`：支付状态（枚举 `PENDING`/`PAID`，分别为“待支付/已支付”，默认 `PAID`）。
    11. `tva`：税费（decimal，可空，默认为 0）。
    12. `remark`：备注（可空）。
    13. `isDeleted`：布尔，软删标记，默认 `false`。
    14. `deletedAt`：软删时间（可空）。
    15. `deletedBy`：关联 User（可空，软删操作者）。
    16. `createdAt` / `updatedAt`：时间戳。
    17. `createdBy`：关联 User（记录填报人）。

## 财务台账字段（FinanceLedger）

- **用途**：按 `projectId + periodIndex` 建立唯一票据跟踪主记录，并通过阶段事件持续补录流程节点。

### FinanceLedgerCase（主记录）

1. `id`：自增主键。
2. `sequence`：台账流水号（自增，唯一）。
3. `projectId`：项目 ID（必填）。
4. `periodIndex`：账单期数（必填，和 `projectId` 组成唯一键）。
5. `sectionId?`：路段/Section（可选，关联 `RoadSection`）。
6. `status`：枚举 `IN_PROGRESS` / `DONE` / `BLOCKED`。
7. `currentStage?`：当前阶段（枚举 `FinanceLedgerStage`）。
8. `enteredCurrentStageAt?`：进入当前阶段时间，用于 aging。
9. 金额快照：`accountAmount?`、`invoiceAmount?`、`advanceAmount?`、`chequeAmount?`（decimal）。
10. 票据字段：`invoiceNumber?`、`receiptChequeNumber?`、`remark?`。
11. 施工字段：`constructionStartedAt?`、`constructionFinishedAt?`（可空，按台账主记录维护）。
12. 阶段日期快照：
   - `ptoSiteSignedAt?`
   - `ptoHqBillReceivedAt?`
   - `ptoBeConfirmedAt?`
   - `ptoBeDeliveredAt?`
   - `ptoHqInvoiceReceivedAt?`
   - `chequeIssuedAt?`
   - `chequeReceivedAt?`
13. 软删与审计：`isDeleted`、`deletedAt?`、`deletedBy?`、`createdBy?`、`updatedBy?`、`createdAt`、`updatedAt`。
14. 约束：`@@unique([projectId, periodIndex])`、`@@unique([sequence])`。

### FinanceLedgerEvent（阶段事件）

1. `id`：自增主键。
2. `caseId`：关联 `FinanceLedgerCase.id`（必填）。
3. `stage`：阶段枚举，唯一约束为 `@@unique([caseId, stage])`，同阶段仅一条事件。
4. `occurredAt`：阶段发生日期（必填）。
5. `payloadJson?`：该阶段附加快照（金额/票据号/备注等）。
6. `note?`：阶段备注。
7. `createdBy?` / `updatedBy?`、`createdAt` / `updatedAt`：审计字段。

### FinanceLedgerSla（时效配置）

1. `projectId?`：可选项目维度；为空表示全局默认 SLA。
2. `fromStage` / `toStage`：阶段转换。
3. `maxDays`：该转换允许的最大天数。
4. `active`：是否生效。
5. `createdAt` / `updatedAt`：审计字段。

### FinanceLedgerStage 枚举顺序

`SITE_SIGNED -> HQ_BILL_RECEIVED -> BE_CONFIRMED -> BE_DELIVERED -> HQ_INVOICE_RECEIVED -> CHEQUE_ISSUED -> CHEQUE_RECEIVED`

## 财务主数据

- **Project（财务项目）**：`id`、`name`、`code?`、`isActive`、`createdAt`、`updatedAt`；初始 7 个项目：邦杜库市政路项目、邦杜库边境路项目、邦杜库供料项目、铁布高速项目、阿比让办事处、丹达市政路项目、阿尼比莱克鲁市政路项目。
- **FinanceUnit（金额单位）**：`id`、`name`、`symbol?`、`isActive`、`sortOrder`、`createdAt`、`updatedAt`；默认包含“西法”“美金”“人民币”。
- **PaymentType（支付方式）**：`id`、`name`、`isActive`、`sortOrder`、`createdAt`、`updatedAt`；默认包含“现金”“现金支票”“转账支票”“办事处代付”“无票据支出”。
- **FinanceCategory（分类树）**：存储自定义/扩展后的财务分类节点，字段含 `key`（唯一）、`parentKey`、`label.zh`、`label.en?`、`label.fr?`、`code?`、`isActive`、`sortOrder`、`createdAt`、`updatedAt`。

## 机物管理（Resources）

### MachineAsset（机械台账）

- **用途**：承接财务 Excel 的机械资产台账，支持导入、筛选与导出；资产编号 `assetNumber` 全局唯一且稳定，用于导入时的 upsert（新增/更新同一资产）。
- **财务字段（Excel 同步）**
  1. `assetCategoryName`：资产类别名称（可空）。
  2. `assetNumber`：资产编号（必填，唯一）。
  3. `manufacturer`：生产厂家（可空）。
  4. `assetName`：资产名称（可空）。
  5. `assetStatusName`：资产状态名称（可空）。
  6. `specModel`：规格型号（可空）。
  7. `registrationDate`：登记日期（date，可空）。
  8. `originalValue`：资产原值（decimal，可空）。
  9. `usedMonths`：使用月份（int，可空）。
  10. `currentValue`：资产现值（decimal，系统计算优先）：`originalValue * remainingMonths / usedMonths`（缺少必要字段时回退到导入值）。
  11. `depreciatedMonths`：已提月份（int，系统计算优先）：`当前月份 - 登记月份`，且不超过 `usedMonths`（缺少登记日期时回退到导入值）。
  12. `remainingMonths`：剩余月份（int，系统计算优先）：`max(usedMonths - depreciatedMonths, 0)`（缺少登记日期/使用月份时回退到导入值）。
- **运营字段（系统维护，可选导入）**
  - `equipmentTypeKey?`：设备类型键（受控枚举，用于机械日志按“设备类型”分组与统计；建议在台账中维护，避免依赖名称猜测）。
  - `usageStatus?`：使用状态（如在用/停用/维修等，字符串，可空）。
  - `alias?`：别名（字符串，可空）。
  - `plateNumber?`：车牌（字符串，可空）。
  - `photoLinks`：照片链接数组（string[]）。
  - `meta?`：JSON 扩展字段（用于临时字段兜底，不建议长期依赖做筛选统计）。
- **审计字段**
  - `createdById?` / `updatedById?`：操作用户（可空）。
  - `createdAt` / `updatedAt`：时间戳。
- **导入约定**
  1. Excel 导入必需包含“财务基础字段（9 列）”：资产类别名称/资产编号/生产厂家/资产名称/资产状态名称/规格型号/登记日期/资产原值/使用月份。
  2. `currentValue`（资产现值）/`depreciatedMonths`（已提月份）/`remainingMonths`（剩余月份）可选导入：系统会优先按“当前年月 + 登记日期 + 使用月份”进行自动计算并随月份更新；当缺少必要字段无法计算时，会回退使用导入值。
  3. 月份口径按 `DW_LEDGER_TIMEZONE`（默认 `Africa/Abidjan`，科特迪瓦时间）；如需伦敦夏令时口径可设置为 `Europe/London`。
  4. 运营字段列可选（使用状态/别名/车牌/照片链接）。当 Excel 中包含运营字段列且单元格有值时会同步；缺列或空值不会触发覆盖（在 `ignoreBlanks` 开启时）。
  5. 支持 `ignoreBlanks`：开启后，Excel 空值不会覆盖数据库中已有值（避免财务表缺值导致冲空）；关闭后空值会覆盖为 `null`（数组字段会清空为 `[]`）。

### MachineDailyLog（机械日志：每日记录）

- **用途**：按“机械 × 日期”记录每天的运行/绑定/油耗/折旧等信息。机械可能每天归属不同项目/队伍/负责人，因此这些字段必须落在每日表里以形成历史轨迹。
- **唯一约束**：`@@unique([machineId, logDate])`，同一台机械同一天只允许 1 条记录。
- **核心字段（可空）**
  1. `logDate`：日期（按日口径，建议存 `YYYY-MM-DDT00:00:00.000Z` 的 UTC midnight）。
  2. `machineId`：关联 `MachineAsset.id`。
  3. `team` / `teamKey`：队伍/班组快照与标准化键（用于筛选/分组）。
  4. `chineseSupervisorId` / `chineseSupervisorName`：中方负责人绑定与快照名（选队伍后可根据 `TeamSupervisor` 自动带出）。
  5. `projectId`：当天所属项目（可随天变化，必须落库）。
  6. `operatorId` / `operatorName`：当天绑定的具体成员（可选，来自成员管理）。
  7. `workContent`：当天工作内容（可选文本）。
  8. `fuelRemainingEnd`：当日结束时剩余油量（收盘值，单位建议 L）。
  9. `dailyDepreciation`：每日折旧数额（系统自动计算，只读）：`当月折旧金额 / 当月天数`；其中 `当月折旧金额 = originalValue / usedMonths`（直线法）。当缺少 `originalValue` 或 `usedMonths` 时返回 `null`；若存在 `registrationDate`，则不在折旧期（早于登记月份或超过 `usedMonths`）时为 `0`。
- **油耗口径（计算值，不落库）**
  - `dailyFuelConsumed = 上一日剩余 + 当日加油 − 当日剩余`
  - 其中“上一日剩余”取上一天 `MachineDailyLog.fuelRemainingEnd`；“当日加油”取当天 `MachineFuelEvent.amount` 求和；“当日剩余”取当天 `fuelRemainingEnd`。
- **审计字段**
  - `createdById?` / `updatedById?`、`createdAt` / `updatedAt`。

### MachineFuelEvent（机械日志：加油流水）

- **用途**：支持“一天多次加油”，每次加油必须记录来源（油罐/加油车）与加油量。
- **字段**
  1. `dailyLogId`：关联 `MachineDailyLog.id`（同一天同一机械的加油记录归集到该日记录下）。
  2. `fuelSourceId`：关联 `FuelSource.id`（加油来源）。
  3. `amount`：当次加油量（decimal）。
  4. `note?`：备注（可空，如单据号/异常说明）。
  5. `createdAt`：时间戳（用于追溯，不要求精确到加油时刻时可只用创建时间）。

### FuelSource（加油来源：油罐/加油车）

- **用途**：统一管理加油来源，支持固定油罐 + 多辆加油车。
- **字段**
  1. `type`：枚举 `TANK` / `TRUCK`。
  2. `code`：全局唯一，用于稳定引用与幂等 upsert（示例：`TANK_1`、`TANK_2`、`TRUCK:{machineId}`）。
  3. `name`：显示名称（油罐名/加油车名）。
  4. `machineId?`：当 `type=TRUCK` 时绑定 `MachineAsset.id`（允许多辆加油车来自机械台账）。
  5. `isActive`：是否启用（停用后不再出现在下拉中，但历史流水仍保留）。

### FuelSourceDailyLog（加油来源：每日库存/日结）

- **用途**：记录油罐/加油车的日结剩余量，结合机械加油流水汇总出库，便于掌握柴油库存与计划补给。
- **唯一约束**：`@@unique([fuelSourceId, logDate])`。
- **字段**
  1. `logDate`：日期（按日口径）。
  2. `fuelSourceId`：关联 `FuelSource.id`。
  3. `received?`：当日入库/补给（可空，默认按 0 处理）。
  4. `remainingEnd?`：当日结束剩余（收盘值，可空）。
- **可对账计算（不落库）**
  - `dispensedToday = sum(MachineFuelEvent.amount by fuelSourceId, date)`
  - `expectedEnd = prevRemainingEnd + received - dispensedToday`
  - `delta = remainingEnd - expectedEnd`（用于快速发现漏记/误记）。

### 物资台账（规划）

- **目标**：先覆盖大宗材料（柴油、汽油、水泥、钢筋、沥青、润滑油），后续补齐小类（标号/类型/包装）与出入库流水。
- **说明**：物资库存建议以“出入库流水”聚合计算，避免单字段库存导致后期对账困难。

### 大宗物资周计划（WeeklyDeliveryPlan）

- **用途**：记录每一届大宗物资周计划的头信息，对应 Excel/PDF 模板中的 `M3S3` 与计划时间范围。
- **字段**
  1. `projectId`：关联项目。
  2. `month`：月份编号（M）。
  3. `session`：届次编号（S）。
  4. `title`：标题快照，格式如 `M3S3`。
  5. `weekStartDate`：计划开始日期（手工录入）。
  6. `weekEndDate`：计划结束日期（系统按开始日期 + 7 天计算）。
  7. `approverUserId` / `editorUserId`：关联 `User`，审批人与编制人必须从中方人员名单中选择，可空。
  8. `approverName` / `editorName`：审批人与编制人名称快照，可空；用于导出、历史展示与兼容旧数据。
  9. `createdById` / `updatedById`、`createdAt` / `updatedAt`：审计字段。
- **约束**
  1. `@@unique([projectId, month, session])`：同一项目同一届次唯一。
  2. `approverUserId` / `editorUserId` 通过外键指向 `User.id`，并限制为中方人员数据来源。

### 周计划明细（WeeklyDeliveryPlanItem）

- **用途**：按行记录周计划中的单笔运输/送货安排，并在同一条记录上跟踪计划、在途、到货状态。
- **字段**
  1. `planId`：所属周计划。
  2. `sortOrder`：表格行顺序。
  3. `deliveryDate`：计划到货日期，前端使用日期选择框录入，按 `YYYY-MM-DD` 保存。
  4. `supplier`：供应商。
  5. `goodsName` / `goodsNameKey`：货物名称原文与标准化键（用于价格匹配）。
  6. `model`：规格，按维度数组保存：`[{ label, value, unit? }]`。
  7. `modelKey`：规格标准化键，用于绑定最新单价。
  8. `unit`：单位。
  9. `status`：执行状态，取值 `planned` / `in_transit` / `arrived` / `cancelled`，默认 `planned`，仅用于页面内部跟踪。
  10. `plannedQty`：计划数量。
  11. `transporter`：承运方。
  12. `headPlateNumber`：车头车牌（Prisma 字段映射到数据库列 `tractorPlateNumber`）。
  13. `tailPlateNumber`：车尾车牌，可空；散装水泥等可只填车头（Prisma 字段映射到数据库列 `trailerPlateNumber`）。
  14. `phone`：电话，可空。
  15. `actualQty`：收到数量，仅在状态切换到 `arrived` 后补录，可空。
  16. `unitPrice`：参考/结算单价，可空；若存在相同“货物名 + 规格”的历史价，则默认带出最新价。
  17. `note`：备注，可空。
  18. `createdAt` / `updatedAt`：时间戳。
- **附件规则**
  1. 收货单图片/PDF 不直接存到 `WeeklyDeliveryPlanItem` 字段里，而是通过 `FileAssetLink` 绑定到对应明细行。
  2. 绑定规则：`entityType=weekly-plan-item`、`entityId=明细ID`、`purpose=receipt`。
  3. 文件分类使用 `weekly-plan-receipt`；支持图片与 PDF，用于后续查看、核对与追踪。
- **导出规则**
  1. 模板里的 `Contact` 列由 `headPlateNumber` 与 `tailPlateNumber` 拼接生成；若车尾为空则只导出车头车牌。
  2. `status` 不导出；导出始终保持原计划版结构，`cancelled` 状态的行自动排除。
  3. 若关联项目中包含 `邦杜库市政路项目`（项目 code：`project-bondoukou-city`），则 `deliveryDate` 在导出中显示为 `BDK/YYYYMMDD`；否则默认保持 `YYYY-MM-DD`。
  4. `goodsName` 在导出时可通过货物字典解析为稳定 key，再输出法语标签；若没有匹配项则回退原始录入值。
  5. `supplier`、`goodsName`、`unit`、`transporter`、`headPlateNumber`、`tailPlateNumber`、`phone` 在前端可从同项目历史记录中去重后形成建议下拉，但仍允许手动输入新值。
  6. `代付费用` 不单独存字段，按 `actualQty * unitPrice` 即时计算，用于页面展示。

### 周计划导出说明

- `Excel`：保留可编辑表格结构，签字区域仅保留空白签字位，不渲染图片签名。
- `PDF`：使用打印模板输出；审批人与编制人通过 `WeeklyDeliveryPlan.approverUserId / editorUserId -> UserSignature` 获取当前生效签名图片，未配置签名时保持空白，不回退为文字署名。

### 最新历史价（WeeklyMaterialLatestPrice）

- **用途**：保存“同货物名 + 同规格”的最新价格记录，供周计划录入时自动带出单价。
- **字段**
  1. `goodsName` / `goodsNameKey`：货物名称原文与标准化键。
  2. `model` / `modelKey`：规格与规格标准化键。
  3. `unitPrice`：当前最新单价。
  4. `sourceItemId`：来源周计划明细 ID，可空。
  5. `createdAt` / `updatedAt`：时间戳。
- **约束**
  1. `@@unique([goodsNameKey, modelKey])`：每组货物+规格只保留一条当前最新价。

### 历史价归档（WeeklyMaterialPriceHistory）

- **用途**：归档被最新价覆盖的旧价格，保留价格变更轨迹。
- **字段**
  1. `goodsName` / `goodsNameKey`：货物名称原文与标准化键。
  2. `model` / `modelKey`：规格与规格标准化键。
  3. `unitPrice`：归档时的旧单价。
  4. `sourceItemId`：来源周计划明细 ID，可空。
  5. `archivedAt`：归档时间。
  6. `createdAt`：原记录创建时间快照。

## 权限与账户模型

- **Permission**：`code`（唯一标识，如 `road:manage`、`report:edit`）、`name`、`status`（`ACTIVE`/`ARCHIVED`，默认 `ACTIVE`）、`createdAt`、`updatedAt`；当前权限编码覆盖：
  - 成员/角色：`member:view`、`member:create`、`member:update`、`member:delete`、`role:view`、`role:create`、`role:update`、`role:delete`、`permission:view`、`permission:update`（保留 `member:edit`、`member:manage`、`role:manage` 作为兼容）
  - 签名：`signature:view`、`signature:use`、`signature:upload`、`signature:delete`
  - 文件管理：`file:view`、`file:upload`、`file:update`、`file:delete`、`file:manage`
  - 道路/进度/报检：`road:view`、`road:manage`、`progress:view`、`progress:edit`、`inspection:create`
  - 日报：`report:view`、`report:edit`
  - 文档管理（提交单/模板）：`submission:view`、`submission:create`、`submission:update`、`submission:delete`、`submission:manage`、`template:view`、`template:create`、`template:update`、`template:delete`
  - 财务：`finance:view`、`finance:edit`、`finance:manage`
  - 工资发放：`payroll:view`、`payroll:manage`
  - 产值计量：`value:view`、`value:create`、`value:update`、`value:delete`
  - 机物管理：`machine:view`、`machine:create`、`machine:update`、`machine:delete`、`machine:manage`；`material:view`、`material:create`、`material:update`、`material:delete`
  - 机械日志与油料来源：`machine-log:view`、`machine-log:create`、`machine-log:update`、`machine-log:delete`；`fuel-source:view`、`fuel-source:create`、`fuel-source:update`、`fuel-source:delete`
  - 开发路线：`roadmap:view`、`roadmap:create`、`roadmap:update`、`roadmap:delete`
  - AI 对话：`ai-chat:view`、`ai-chat:debug`
- **备注**：`status=ARCHIVED` 表示归档权限，不再参与鉴权，也不允许继续绑定角色。
- **Role**：`name`（唯一，如 `Admin`、`Employee`）、`permissions`（多对多）、`createdAt`、`updatedAt`。
- **User**：账号/权限字段包含 `username`（唯一）、`passwordHash`（salt + hash）、`roles`（多对多）、`createdAt`、`updatedAt`；个人资料字段见下方“成员管理字段”。
- 默认角色与权限：
  - Admin：拥有全部权限。
  - Employee：`road:view`、`progress:view`、`inspection:create`、`report:view`、`report:edit`、`finance:view`。
- 默认账号：`GanXing`（密码 `Admin888`，角色 `Admin`，拥有全部权限）、`User1`（密码 `use1`，角色 `Employee`，只有填写日报/修改权限）。

## 成员管理字段

### User（主表/共有字段）
- `id`：自增整型。
- `name`：姓名，必填（默认空字符串）。
- `gender?`：枚举（男/女）。
- `nationality`：受控下拉（中/法双语标签），候选见下方“国籍列表”。
- `phones`：字符串数组，不区分主次、不强制国家码。
- `tags`：成员标签数组（大小写不敏感去重）。
- `joinDate`：入职日期（date，创建成员默认当天）。
- `birthDate`：出生日期（date，必填；中方可由身份证解析补全，身份证号仍可选）。
- `position`：岗位名称，来源于现有成员岗位去重下拉，可手动新增。
- `project`：当前所属项目（由 `UserProjectAssignment` 中 `endDate` 为空的记录决定）。
- `employmentStatus`：枚举，`ACTIVE`（在职）、`TERMINATED`（离职）、`ON_LEAVE`（休假）。
- `terminationDate?` / `terminationReason?`：离职日期与原因（仅详情展示，不在列表列出）。
- `username` / `passwordHash`：账户名与哈希密码（复用现有认证流程）。
- `roleIds`：多对多角色关联。
- `createdAt` / `updatedAt`：自动时间戳。
- `createdBy` / `updatedBy`：操作用户（审计）。

### UserChineseProfile（中方扩展）
- `userId`：关联 `User`。
- `frenchName?`：法语名。
- `idNumber?`：身份证号。
- `passportNumber?`：护照号。
- `educationAndMajor?`：毕业院校与专业。
- `certifications`：资格证书数组（名称列表）。
- `domesticMobile?`：国内手机号。
- `emergencyContactName?` / `emergencyContactPhone?`：紧急联系人及电话（单个）。
- `redBookValidYears?`：红皮书有效年限（整数，手动输入，每个自然年末自动减 1，至 0 停止）。
- `cumulativeAbroadYears?`：累计出国年限（手动输入，自 2025-12-31 起每年自动加 1）。
- `birthplace?`：籍贯。
- `residenceInChina?`：国内常住地。
- `medicalHistory?`：既往病史。
- `healthStatus?`：健康状况。

### UserExpatProfile（外籍扩展）
- `userId`：关联 `User`。
- `team?`：班组/队伍名称。
- `contractNumber?`：合同编号（可空但需唯一）。
- `contractType?`：枚举 `CTJ` / `CDD`。
- `contractStartDate?`：合同开始日期（非中国籍成员默认等于入职日期）。
- `contractEndDate?`：合同结束日期（非中国籍成员默认等于入职日期 + 1 年）。
- `salaryCategory?`：工资等级。
- `prime?`：奖金/补贴金额。
- `baseSalaryAmount?` + `baseSalaryUnit?`：基础工资金额与单位（单位枚举 `MONTH` / `HOUR`，`CDD` 必须为月单位）。
- `netMonthlyAmount?` + `netMonthlyUnit?`：实发工资金额与单位（仅月单位）。
- `maritalStatus?`：婚姻状态。
- `childrenCount?`：子女数量（整数）。
- `cnpsNumber?`：CNPS 编号。
- `cnpsDeclarationCode?`：CNPS 申报码。
- `provenance?`：属地/来源。
- `bankAccountNumber?`：银行账户号码（允许英文字母、数字和空格）。
- `bankName?`：银行名称。
- `emergencyContactName?` / `emergencyContactPhone?`：紧急联系人及电话。

### FileAsset（非结构化文件）
- `id`：自增整型。
- `category`：文件分类（初始枚举：`signature`、`inspection-receipt`、`inspection-acceptance`、`attendance-sheet`、`letter-receipt`、`face-photo`、`site-photo`、`machine-photo`、`weekly-plan-receipt`、`received-document`、`attachment`、`other`）。
- `storageKey`：存储桶对象键（唯一）。
- `bucket`：存储桶名称。
- `originalName`：原始文件名。
- `mimeType`：文件类型（MIME）。
- `size`：文件大小（字节）。
- `previewStorageKey?`：预览图对象键（图片生成小图时填充）。
- `previewMimeType?`：预览图 MIME。
- `previewSize?`：预览图大小（字节）。
- `checksum?`：可选校验值。
- `ownerUserId?`：可选绑定成员 ID。
- `createdById?`：上传人 ID。
- `createdAt` / `updatedAt`：自动时间戳。

### FileAssetLink（文件关联）
- `id`：自增整型。
- `fileId`：关联 `FileAsset`。
- `entityType`：关联对象类型（如 `user`、`document`、`inspection`、`actual-boq-item`、`received-document-ledger`、`weekly-plan-item`）。
- `entityId`：关联对象 ID（字符串，兼容数值 ID）。
- `purpose?`：用途标识（如 `receipt`、`acceptance`、`attendance`）。
- `label?`：前端展示用名称（可选）。
- `meta?`：结构化扩展字段（JSON）。
- `createdById?`：上传人 ID。
- `createdAt`：创建时间。

### UserSignature（签名版本）
- `id`：自增整型。
- `userId`：关联 `User`。
- `fileId`：关联 `FileAsset`。
- `version`：版本号（同一用户递增）。
- `isActive`：是否当前生效版本。
- `createdById?`：上传人 ID。
- `createdAt`：上传时间。

### 国籍列表（中文 / Français）
- 中国 / Chine
- 西非：科特迪瓦 / Côte d’Ivoire、塞内加尔 / Sénégal、几内亚 / Guinée、马里 / Mali、布基纳法索 / Burkina Faso、尼日尔 / Niger、贝宁 / Bénin、多哥 / Togo、毛里塔尼亚 / Mauritanie、佛得角 / Cap-Vert、加纳 / Ghana、冈比亚 / Gambie
- 中非：喀麦隆 / Cameroun、乍得 / Tchad、刚果（布）/ Congo、刚果（金）/ RDC、中非共和国 / Centrafrique、加蓬 / Gabon、赤道几内亚 / Guinée équatoriale、卢旺达 / Rwanda
- 东非：吉布提 / Djibouti、科摩罗 / Comores、塞舌尔 / Seychelles、马达加斯加 / Madagascar、毛里求斯 / Maurice
- 南部非洲：刚果（金） / RDC、刚果（布） / Congo、布隆迪 / Burundi、莫桑比克 / Mozambique

## 开发路线（RoadmapIdea）

- **用途**：把首页扩展空间升级为可进入的开发路线，集中记录新增模块/想法，状态留痕可追溯。
- **字段**
     1. `title`：必填，想法/模块标题。
     2. `details?`：可选，补充验收标准、接口需求、上线时间等备注。
     3. `priority`：1-5，优先级，默认 3。
     4. `importance`：1-5，重要度，默认 3。
     5. `difficulty`：1-5，难度，默认 3。
     6. `status`：枚举，`PENDING`（待开发）、`DONE`（已完成）。切换为 `DONE` 时写入完成时间，重新打开时清空。
     7. `completedAt?`：完成时间戳。
     8. `createdBy?` / `updatedBy?`：操作用户（可为空）。
     9. `createdAt` / `updatedAt`：自动时间戳。
- **交互**：首页入口跳转 `/roadmap`，可新增想法、查看待开发与已完成列表，并在列表中直接切换状态。

## 文档管理（提交单/Bordereau Phase 1）

- 适配说明：仅覆盖提交单；保留现有报检关联与 `Submission` 存量数据；导出优先使用 PDF（复用 `InspectionModule/generate-pdf.mjs`），暂不做浏览器打印路由；审计依赖 `createdBy/updatedBy/createdAt/updatedAt`。
- 模板来源：现有文件 `/module/bordereau.html` + `/module/bordereau.css`（内容为硬编码值，无 `{{ }}` 占位符），以及旧版 `/module/index.html`（含 `{{ NUMERO }}` 等占位符）。建议以 `/module/bordereau.html` 为源，补充占位符并复制到正式模板目录，同时保留原文件以便回溯。

### 枚举（计划新增）
- `DocumentType`：`SUBMISSION` / `LETTER` / `MINUTES` / `SUPPLY_REQUEST` / `DAILY_REPORT`（`LETTER` 已用于函件管理）。
- `TemplateStatus`：`DRAFT` / `PUBLISHED` / `ARCHIVED`。
- `SubmissionStatus`：`DRAFT` / `FINAL` / `ARCHIVED`。

### SubmissionTemplate（新表）
- `id`：字符串（cuid）。
- `name`：模板名称。
- `type`：`DocumentType`，默认 `SUBMISSION`。
- `version`：整数，默认 1。
- `status`：`TemplateStatus`，默认 `DRAFT`（仅 `PUBLISHED` 可用于创建）。
- `language`：字符串，默认 `fr`。
- `html`：长文本，存储模板源码。
- `placeholders`：JSON，占位符清单，结构 `{ key, label, inputType, required, path, defaultValue?, options? }`。
- `createdById?` / `updatedById?`：关联 `User`。
- `createdAt` / `updatedAt`：时间戳。
- 索引：`(type, status)`、`name`。

### Submission（扩展字段，保持与报检兼容）
- 保留：`id`（自增）、`code`（唯一）、`files`（JSON，默认 `[]`）、`remark?`、`createdAt`、`updatedAt`，报检通过 `InspectionEntry.documentId`（兼容别名 `submissionId`）关联提交单；提交单编号统一使用 `Submission.submissionNumber`，`InspectionRequest/Entry.submissionOrder` 仅做历史兼容。
- 新增/调整（可空以兼容存量数据）：
     1. `type`：`DocumentType`，默认 `SUBMISSION`。
     2. `templateId?`：关联 `SubmissionTemplate.id`。
     3. `templateVersion?`：整数，记录创建时的模板版本。
     4. `status`：`SubmissionStatus`，默认 `DRAFT`。
     5. `title?`：用于列表展示的标题。
     6. `data?`：JSON，结构见下方 `SubmissionData`。
     7. `renderedHtml?`：长文本，缓存渲染结果（便于直接导出 PDF）。
     8. `createdById?` / `updatedById?`：关联 `User`。
- 迁移约束：新增字段需有默认值或可空，先批量回填 `type=SUBMISSION`，再接入模板/数据写入，既有 `documentId` 关联不变，`submissionNumber` 用于反查 Submission → Document.id。

### SubmissionData（用于 `Submission.data`）
- `documentMeta`：
     1. `projectName`：字符串。
     2. `projectCode`：字符串。
     3. `contractNumbers`：字符串数组。
     4. `bordereauNumber`：数字。
     5. `subject`：字符串。
- `parties`：
     1. `sender`：`{ organization: string; date: string; lastName: string; firstName: string; signature?: string; time?: string }`
     2. `recipient`：结构同上。
- `items`：数组，元素 `{ designation: string; quantity?: number; observation?: string }`。
- `comments?`：字符串。
- 默认值示例：`projectName`/`projectCode`/`subject` 可使用当前模板中的固定法文文案作初始值。
- 占位符映射（建议写入 `/module/bordereau.html`，示例采用 `{{path}}` 形式；列表字段由渲染函数循环生成）：
     1. 页眉中部：`{{documentMeta.projectName}}`
     2. 页眉右侧：`{{documentMeta.projectCode}}`
     3. 合同号行：`{{documentMeta.contractNumbers}}`（渲染时用 `ET` 连接）
     4. 标题 “Fiche de Bordereau N°…”：`{{documentMeta.bordereauNumber}}`
     5. OBJET 行：`{{documentMeta.subject}}`
     6. Emetteur/DESTINATAIRE 组织：`{{parties.sender.organization}}` / `{{parties.recipient.organization}}`
     7. Emetteur/DESTINATAIRE 日期：`{{parties.sender.date}}` / `{{parties.recipient.date}}`
     8. 姓/名：`{{parties.sender.lastName}}` / `{{parties.sender.firstName}}`；`{{parties.recipient.lastName}}` / `{{parties.recipient.firstName}}`
     9. 时间：`{{parties.sender.time}}` / `{{parties.recipient.time}}`
    10. 签名占位：`{{parties.sender.signature}}` / `{{parties.recipient.signature}}`（可为空或图片地址）
    11. 明细表：`items` 数组，每行渲染为 `designation`/`quantity`/`observation`；不足 12 行自动补空白以保持版式。
    12. 页脚备注：`{{comments}}`
    13. 如需页码水印，可保持 “第 1 页”为静态或替换为 `{{pageNumber}}`。

## 函件（Letter）

- **用途**：正式管理新增分项的函件（含签收件），每条函件对应一个 `Document`（`type=LETTER`），并绑定具体工程量清单条目（`BoqItem`）。
- **字段**
     1. `id`：唯一标识。
     2. `documentId`：关联 `Document`（必填，`type=LETTER`）。
     3. `projectId`：关联 `Project`（必填）。
     4. `boqItemId?`：可选关联 `BoqItem`（不强制绑定分项）。
     5. `letterNumber`：项目内递增序号（必填）。
     6. `subject`：函件标题/主题（必填）。
     7. `senderOrg?` / `recipientOrg?`：发/收函单位（可选）。
     8. `issuedAt?` / `receivedAt?`：发函/签收日期（可选）。
     9. `remark?`：备注（可选）。
    10. `createdAt` / `updatedAt`：时间戳。
- **关联规则**：
     - `Document.status` 作为函件状态来源（`DRAFT`/`FINAL`/`ARCHIVED`）。
     - 附件通过 `FileAssetLink` 绑定至 `Document`（`entityType=document`，`entityId=Document.id`），签收件使用 `letter-receipt` 分类。
     - 函件正文写入 `Document.data.content`，收/发件人姓名可写入 `Document.data.senderName` / `Document.data.recipientName`。

## 文件收件台账（ReceivedDocumentLedger）

- **用途**：在文档管理中按“分类 + 项目 + 路段”维护已收文件台账，逐行补录元数据并上传对应 PDF。
- **字段**
     1. `id`：唯一标识。
     2. `category`：收件分类（`ROAD_DRAWING`、`STRUCTURE_DRAWING`、`GEOTECH_SURVEY`、`APPROVAL_CERTIFICATE`、`METHOD_STATEMENT`、`OTHER_TECHNICAL_FILE`）。
     3. `projectId`：关联 `Project`（必填）。
     4. `roadSectionId?`：关联 `RoadSection`（可空，支持非路段级文件）。
     5. `structureName?`：结构名称（可空）。
     6. `sizeSpec?`：规格/尺寸（可空）。
     7. `versionTag?`：版本标签（如 `Ind 02`，可空）。
     8. `documentName`：图纸/文件名称（必填）。
     9. `documentCode?`：文件编号或图号（可空）。
    10. `coverageScope?`：覆盖范围（如 `P01-P131` / `PK` 区间，可空）。
    11. `sourceOrg?`：来源单位（可空）。
    12. `receivedAt`：接收日期（必填）。
    13. `receivedById?`：接收人（关联 `User`，可空）。
    14. `receivedByText?`：接收人文本（用于外部人员，`receivedById` 可空时填写）。
    15. `status`：台账状态（`RECEIVED` / `PENDING_COMPLETION` / `LATEST_VERSION` / `VOID`）。
    16. `remark?`：备注（可空）。
    17. `createdById?` / `updatedById?`：操作人（可空）。
    18. `createdAt` / `updatedAt`：时间戳。
- **关联规则**：
     - 行级 PDF 通过 `FileAssetLink` 绑定（`entityType=received-document-ledger`，`entityId=台账ID`）。
     - 主文件推荐使用 `purpose=main-pdf`，文件分类使用 `received-document`。
     - 道路标准横断面口径通过 `RoadCrossSection.sourceDocumentId` 关联到本台账；台账只保存文件证据，宽度数值写入 `RoadCrossSection`。
     - 删除台账时，仅清理该台账对应的 `FileAssetLink` 关联，不直接删除底层 `FileAsset`。

## 日志抽取配置（LogExtractionConfig）

- **用途**：保存“日志抽取”模块的当前提示词（无历史版本）。
- **字段**
     1. `key`：配置键，默认 `daily-report-extractor`，仅一条记录。
     2. `promptText`：当前生效的抽取提示词，中文为主。
     3. `updatedById`：最近更新用户 ID，可空。
     4. `createdAt` / `updatedAt`：创建与更新时间戳。

## 负责人提示词（LeaderLogPrompt）

- **用途**：为每位“施工负责人”维护一条专属提示词，用于日志抽取时叠加个人日报风格说明。
- **字段**
     1. `supervisorId`：负责人用户 ID，唯一。
     2. `promptText`：负责人专属提示词（文本，可为空字符串）。
     3. `updatedById`：最近更新用户 ID，可空。
     4. `createdAt` / `updatedAt`：创建与更新时间戳。
- **约束**
     1. `supervisorId` 唯一，确保每位负责人仅一条提示词。

## Signed bill calculation companion (2026-10-22)

No new tables or columns. `ValueBillReview` identifies the imported project/period/Excel checksum; `ValueBillReviewRecord.data` preserves raw source cells and exact decimal strings, with `note` reserved for manual remarks and `updatedAt` used for optimistic concurrency. Source notes stay in `data`. `FileAssetLink` purpose `calculation-review` on `signed-bill-revision` stores the manifest (dataset key, project/period/checksum, template leaves, coverage), reusing the original Excel asset. `BoqBillRevisionEvent` additionally accepts `CALCULATIONS_IMPORTED` and `DETAIL_NOTE_UPDATED`; the latter records old/new remarks and actor. Frozen `BoqBillRevision` content does not change. See `signed-bill-calculation-details.md` for API and completion-evidence boundaries.

`ValueBillReview.key` remains globally unique. Dataset uniqueness is `(projectCode, attachmentNumber, sourceSha256)`, allowing a different source workbook for the same project and period without replacing the legacy dataset or its records. The migration only replaces the compound unique index and does not modify rows. `sourceSha256` remains nullable for legacy records; PostgreSQL allows separate null-checksum rows, so new companion imports must provide the verified non-null source checksum and a distinct key.
