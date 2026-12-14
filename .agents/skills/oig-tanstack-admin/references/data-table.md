# DataTable 开发规范

## 目录

- [目录与依赖边界](#目录与依赖边界)
- [团队代码风格](#团队代码风格)
- [Hook 选型](#hook-选型)
- [列定义 DSL](#列定义-dsl)
- [可编辑单元格](#可编辑单元格)
- [跨页草稿与持久化](#跨页草稿与持久化)
- [DSL 筛选契约](#dsl-筛选契约)
- [Toolbar 筛选视觉契约](#toolbar-筛选视觉契约)
- [表头本地列值筛选](#表头本地列值筛选)
- [页面组合](#页面组合)
- [分页、选择与虚拟化](#分页选择与虚拟化)
- [表格操作](#表格操作)
- [可访问性语义](#可访问性语义)
- [回归测试](#回归测试)
- [审计字段列](#审计字段列)

## 目录与依赖边界

- 完整目录图与组件归属规则见 [项目结构与组件归属](project-structure.md)。
- Shadcn Table 原语固定保留在 `src/components/ui/table.tsx`；完整 DataTable 子系统固定放在 `src/components/data-table/`。
- DataTable 内部按职责使用 `actions/`、`cells/`、`columns/`、`core/`、`dnd/`、`editing/`、`expand/`、`export/`、`feedback/`、`filters/`、`selection/`、`toolbar/`、`virtualization/`。
- DataTable 内部类型归属到对应领域的 `types.ts`，纯判断、归一化和类型 helper 放同领域 `model.ts`；`src/types/data-table.ts` 只保留业务调用方兼容导出，内部实现禁止继续把它当作类型仓库。
- `columns/` 根目录只保留稳定列入口、列标签和对应契约测试；`columns/dsl/` 放列构建、options、formatter 和 type registry，`columns/header/` 放列头与 resize handle。
- 单元格编辑统一收敛在 `editing/`：adapter、codec、时区、编辑导航和 editable cell 必须在该子域内闭环；choice 值模型、展示、编辑器、远程 label 与 option 查询统一收敛在 `editing/choice/`，cell 文件只保留三态路由门面；跨页草稿、错误、提交与 session 状态机统一收敛在 `editing/runtime/`，并共享同一个 revision store；禁止重新放回 `columns/`、通用 `cells/` 或共享 hooks 实现。
- 单元格区域选择统一收敛在 `selection/`：range model、owner 仲裁、pointer/keyboard、剪贴板、填充和自动滚动必须在该子域内闭环；`core/` 只负责装配。
- `core/data-table-body.tsx` 只负责 status、empty、普通表体和虚拟表体路由；共享 cell、普通/虚拟 body 放 `core/body/`，行虚拟化和 header 测量统一放 `virtualization/`。
- `cells/` 只放与列 DSL、编辑器无关的通用 cell 展示组件。业务 feature 只能从 `columns/data-table-column-factory` 消费列能力，禁止直接导入 `columns/dsl/`、`columns/header/` 或 `editing/` 实现。
- 跨目录引用使用 `@/components/data-table/<layer>/<file>`；同目录实现与测试可以使用相对路径。禁止新增 flat barrel、旧路径 alias、兼容转发或新旧路径双写。
- 共享状态编排和服务端 DSL 查询组合统一放在 `src/hooks/use-data-table/`，并从 `@/hooks/use-data-table` 公开；对外兼容类型由 `src/types/data-table.ts` 聚合，特性配置放在 `src/config/data-table*.ts`，无 UI 算法和持久化放在 `src/lib/data-table/`。
- 禁止 `src/components/data-table/` 反向导入 `src/features/`。只服务单一业务域的 cell、操作或详情组件必须留在对应 feature。
- `src/features/` 和 `src/routes/` 中的业务表格必须统一组合共享 `DataTable`，禁止直接导入 `@/components/ui/table`、调用 `useReactTable()` 或渲染原生 `<table>` / 自建 `<Table>`。
- 允许创建 `XxxDataTable` 这类 feature 业务包装组件，但内部必须通过列 DSL、`useDataTable()` / `useDslDataTable()` 和共享 `DataTable` 完成装配；禁止复制表头、表体、分页、选择、状态或虚拟化运行时形成平行实现。
- 共享 `DataTable` 暂不支持的业务表格能力必须先扩展共享契约和测试，禁止通过 lint disable、局部白名单或新建 `SimpleDataTable` / `BasicDataTable` 等替代实现绕过边界。

## 团队代码风格

- 业务页面只通过列 DSL、`useDataTable()` / `useDslDataTable()` 和公开组件组合 DataTable；禁止直接写 `ColumnMeta`、`TableMeta` 或复制内部状态机。
- 新增行为先确定唯一职责层：列声明进 `columns`，展示/编辑进 `cells`，表格生命周期进 `core` 或 hook，纯算法进 `lib`；禁止以“方便”为由跨层堆入 `data-table.tsx`。
- 优先扩展既有稳定契约。只有多处复用且语义稳定时才扩展 DSL、type registry 或 runtime；一次性业务行为留在 feature 的 `custom` cell。
- 使用判别联合、typed key 和显式状态表达语义；禁止依赖展示字符串、DOM 顺序或隐式 truthy/falsy 区分业务状态。
- 保持用户输入、候选值、已提交草稿和服务端数据边界清晰；任何自动归一化都必须有测试，禁止静默四舍五入或改变领域单位。
- 将性能成本收敛到使用点：候选值、虚拟列表和派生数据按需计算；禁止在关闭的浮层或未启用的能力上执行全量扫描。
- 测试与实现同层放置；纯算法优先单测，跨 hook/组件状态补集成测试，虚拟化、焦点、Popover 和真实指针竞争补 Playwright 回归。
- 表头点击/拖拽共面、交互目标排除和浮层 pointer 竞争必须遵循 [拖拽与 Pointer 交互规范](drag-and-pointer-interactions.md)。

## Hook 选型

- 完整本地数组的列筛选使用 `filteringMode: 'client'`，在排序和分页之前执行；默认 `server` 保留服务端查询行为。枚举多选需提供与字符串数组值协议匹配的 `filterFn`。
- 完整本地数组需要分页时，使用 `useDataTable({ paginationMode: 'client' })`，先筛选完整数组，再由表格排序、分页；页长偏好复用 `useDataTablePageSize`。默认 `server` 模式不改变既有行为。
- 标准 DSL 服务端分页表格统一使用 `useDslDataTable`。
- `useDslDataTable` 负责 DSL request 组装、`useQuery` 生命周期、`keepPreviousData`、页长偏好和默认表格 UX 选项。
- `useDslDataTable` 固定使用服务端排序，调用方不得覆盖排序执行模式；表头 sorting state 必须序列化为后端 DSL sort 后重新查询。
- `useDslDataTable` 默认启用斑马纹；仅在明确需要纯色表体时传 `enableZebraStriping: false`。`useDataTable` 不隐式启用斑马纹。
- `useDataTable` 只用于本地数组、非分页接口、多接口拼装、自定义卡片列表或 mock REST demo 等特殊场景。
- `useDataTable` 的 `sortingMode` 默认 `'client'`，对传入的完整 `data` 前端排序。非标准服务端分页必须显式传 `sortingMode: 'server'`，禁止对单个服务端分页结果做当前页前端排序。
- 非标准分页响应必须在 `useDslDataTable` 调用处显式传入 `mapQueryData`，禁止把适配逻辑散回页面。
- `useDataTable` 默认状态不得依赖 router search / URL search params；需要可分享 URL 的 route 必须单独设计 route-specific search adapter。

## 列定义 DSL

- 业务页面列定义统一使用 `createDataTableColumnDsl<T>()` 生成 `ColumnDef<T>`；页面层只直接使用 `columnDsl.field`、`columnDsl.editableField`、`columnDsl.badge`、`columnDsl.badgeList`、`columnDsl.actions`、`columnDsl.custom`。
- 旧入口 `dataTableColumns.*`、`columnDsl.text`、`columnDsl.longText`、`columnDsl.filterableText` 已删除，禁止恢复 alias、兼容 adapter 或新旧双写。
- 普通字段列使用 `columnDsl.field('fieldName', '列标题', options)`；单值徽标使用 `columnDsl.badge`；后端数组字段的多徽标使用 `columnDsl.badgeList`；行操作列使用 `columnDsl.actions`；一次性业务 cell 或复合 accessor 使用 `columnDsl.custom`。
- 多处复用的展示行为必须优先进入 `type` registry 或新增稳定 DSL 方法；`custom` 只用于一次性、交互特化、复合搜索或尚未证明可复用的 cell。
- `filter` 必须是扁平字段：`false | 'text' | 'select' | 'remoteSelect' | 'multiSelect' | 'date' | 'dateRange' | 'number' | 'numberRange' | 'boolean'`。禁止 `filter: { variant: 'text' }` 对象 API。
- `filterPlaceholder`、`filterOptions`、`filterRemoteOptions`、`filterMin`、`filterMax`、`filterUnit` 必须作为列 option 的扁平字段传入；后端字段名、operator、序列化函数不得塞进 filter option。
- 后端 DSL 查询语义只能放在 `dsl`：`filterNodeType`、`filterField`、`sortField`、`filterOperator`、`serializeFilter`。强类型枚举字段使用 `filterNodeType: 'enum'`，字符串 code 字段继续使用默认 `text`；禁止 `dsl.filter`、`serializeFilter: false`、`serializeSort: false`。
- `type` 负责默认展示组合：`text`、`longText`、`number`、`int`、`decimal`、`money`、`percent`、`date`、`dateTime`、`boolean`、`enum`、`select`、`remoteSelect`、`fileSize`；`type` 不隐式开启筛选。
- DSL 的通用列宽优先直接传 `size: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl'`，factory 必须在生成 `ColumnDef` 前解析为数值；特殊布局可继续传精确数字，禁止为了套用预设改变既有视觉宽度。
- `field` / `badge` / `custom` 业务列默认启用排序；服务端不支持排序的字段必须显式传 `enableSorting: false`，字段名不一致时通过 `dsl.sortField` 映射，禁止向后端发送不存在的排序字段。
- `badgeList` 默认不排序；只有后端明确支持数组字段排序时才可显式开启并通过 `dsl.sortField` 映射。
- 数组字段需要逐项表达标签语义时使用 `badgeList`：`formatItem` 格式化单个元素，`variant` 可按元素返回 Badge 样式，`maxVisible` 控制直接展示数量（默认 2）。超出项统一折叠为 `+N`，完整内容由 DataTable 单例 Tooltip 展示；业务页面禁止重复手写逗号拼接或每个 Badge 一个 Tooltip。
- 标准表头文字默认居中；列级通过 `headerAlign: 'left' | 'center' | 'right'` 覆盖。表头对齐不得复用单元格 `type.align`；筛选按钮必须使用表头右侧的独立固定槽位，文字在剩余空间内按 `headerAlign` 对齐。
- 自定义列类型只能通过 `createDataTableColumnDsl({ customTypes })` 注册，且不得覆盖内置 type key。无 `renderCell` 时统一走 `formatValue + text cell` fallback。
- `field` / `badge` / `custom` 默认进入列显示面板并允许面板内拖拽；`actions` 默认不进入列显示面板，且默认关闭 hiding / resizing / sorting / filtering。
- `columnDsl.actions` 与 `useDataTable` / `useDslDataTable` 的 `rowActions` 必须统一消费 `DataTableRowAction<TData>`：使用 `onClick(row)`，并共享 `disabled`、`hidden`、`confirmDelete` 与 `Sheet` 能力；禁止恢复 `DataTableRowActionOption`、`onSelect` 或两套并行行操作契约。
- 行操作不支持 `danger` 布尔开关。确需危险操作视觉语义时，应先在共享渲染层设计显式 `variant` 并补齐 Button、菜单和可访问性测试，禁止业务页面单独透传无效字段。
- 列面板只额外读取 `columnPanelVisible` 与 `columnPanelReorder`。隐藏能力仍以 TanStack `getCanHide()` / `enableHiding` 为准，禁止新增 `capabilities.hide/sort/filter/resize` 这类重复 TanStack 原生字段。
- 预留但未实现的入口包括 `columnDsl.group`、`columnDsl.link`；需要新增时必须先补共享契约和测试。

## 可编辑单元格

- `columnDsl.editableField()` 支持 `text`、`enum`、`select`、`remoteSelect`。`text` 默认生成 input editor；`enum` / `select` 必须提供标准化的 `valueOptions: { value, label, disabled? }[]`；`remoteSelect` 必须提供 `remoteOptions.loadOptions`。
- 静态单选可通过 `edit: { control: 'switch', checkedValue, uncheckedValue }` 生成二态 Switch。Switch 直接点击或在选中 cell 上按 Enter/F2 即提交 `selection` 变更，不进入浮层编辑态；label 默认复用 `valueOptions`。
- 单选字段值只能是 `string | number | null`；多选字段值只能是 `Array<string | number>`，并显式传 `edit: { selectionMode: 'multiple', maxSelected? }`。`edit.allowEmpty` 默认 `true`；设为 `false` 时必须隐藏清除入口，并同时阻止单选清空和多选移除最后一项。row 只保存 value，禁止保存完整 Option。
- `maxSelected` 仅属于多选且必须是正整数。多选值按选择顺序去重；静态 option 找不到 value、远程解析缺失或失败时必须展示原始 value。
- `remoteOptions.loadOptions` 和 `resolveOptions` 都必须消费 `AbortSignal`。远程查询统一经 React Query 与 `useRemoteComboboxState` 管理；query key 必须包含 `tableId + columnId + keyword + pageNo + pageSize`。
- `resolveOptions` 按当前页和列聚合 value 后批量加载，禁止每个 cell 单独请求。首次解析显示 Skeleton；已有缓存时后台刷新保留 label；失败回退原始 value。
- 普通单击仍用于范围选择；input/choice 通过双击、Enter、F2 进入编辑，单选 choice editor 进入编辑态时自动展开选项。Escape 取消，Enter 完成，Tab 完成后再尝试移动到相邻可编辑 cell。
- 只读单元格继续支持选择和复制，但纯只读或混合选区不得显示填充控制点；只有选区内全部单元格均可编辑时才允许发起填充。
- `commitMode: 'blur'` 在失焦或选择其他 cell 时提交合法值；`commitMode: 'selection'` 只由有效选择动作提交；`commitMode: 'explicit-confirm'` 只能由 Enter、Ctrl/Cmd+Enter 或 Tab 主动提交，blur、点击其他 cell、浮层关闭和虚拟卸载都必须回滚且不得触发业务 `onChange`。
- 普通单击只进入 `selected`；无论 cell 原本是否选中，双击都直接进入 `editing`。Escape 取消或 blur 完成/回滚后进入该 cell 唯一的 `edit-ready`；选择其他 cell 必须结束旧 session 并清除旧 `edit-ready`。同一表格在任一时刻只能有一个 range focus、一个 `edit-ready` 或一个 `editing` 目标，三种交互态对当前目标互斥。
- 每次 `editing` 必须拥有独立 session。editor 的完成、取消、blur 和浮层关闭只能作用于创建它的 session，旧 editor 的延迟事件不得结束或取消新 editor。
- Tab 导航只能基于确定的相邻 editable cell 执行；列虚拟化启用时必须 fail-closed，提交仍可完成，但禁止通过当前 DOM 猜测或跳过未渲染列。
- choice editor 进入编辑态后必须接管完整 cell：cell 取消 padding、切换为 `background` 表面并提供克制的编辑外阴影；trigger 使用轻微圆角、主色边框和 focus ring，禁止保留独立表单控件的默认阴影和外层间距。
- editor 的 active value 必须同步进入 table 级 store。禁止把 cell 局部 state 作为唯一草稿源，否则虚拟行卸载会丢值；active value 只用于当前表格展示，不得在完成编辑前进入业务 `getSnapshot()` / `hasChanges()`。
- 数值 `maxFractionDigits` 必须对 canonical 数值结果计数：允许 `12.340` 在两位精度下归一化为 `12.34`，拒绝 `12.345`，且禁止为了通过校验自动四舍五入。

## 跨页草稿与持久化

- `useDslDataTable()` 使用可编辑列时必须显式提供稳定 `rowId`；index fallback 会在开发环境 warning 并关闭编辑。
- 同一 filter、sorting、baseCondition、pageSize 组成一个编辑 scope；仅 pageNo 改变时累积已加载页。scope 改变前，业务页面负责通过 `editing.hasChanges()` 提示保存或放弃。
- hook 返回的 `editing.getSnapshot()` 包含按页排序的 `rows`、`changedRows`、字段级 `changes` 和 `loadedPages`。refetch 只更新未修改字段，草稿字段优先。
- DataTable 不执行持久化。自动保存由 `editing.onChange` 发起 mutation，成功后调用 `editing.acceptChanges(changes, serverRows?)`；手动保存先读取 snapshot，成功后确认 changes。
- `acceptChanges()` 只确认传入 change 的已提交值。保存期间同一字段产生的新编辑不得被旧响应覆盖；放弃当前 scope 全部草稿使用 `editing.discardChanges()`。

## DSL 筛选契约

- `useDslDataTable` 自动序列化的筛选 variant 统一以 `DATA_TABLE_DSL_SUPPORTED_FILTER_VARIANTS` 为准：`text`、`select`、`multiSelect`、`date`、`dateRange`。
- `number`、`range`、`boolean` 仍可用于非 DSL / 本地 `useDataTable` 表格 UI，但不得被 `buildDataTableDslRequest()` 静默序列化为后端 DSL 请求。
- 标准 DSL 表格列使用不支持的 filter variant 时，开发环境必须按 `tableId + columnId + variant` 去重 warning，提示该 variant 不支持自动 DSL 序列化。
- 页面层禁止分散编写 DSL variant 兼容补丁；新增后端筛选能力必须先扩展共享 DSL 序列化测试。

## Toolbar 筛选视觉契约

- Toolbar 内所有筛选控件的外层触发器统一使用 `DataTableFilterTrigger`，由共享组件固定管理高度、虚线边框、默认图标、激活态、清除入口、分隔线和选择摘要。
- 服务端远程单选使用 `filter: 'remoteSelect'` + `filterRemoteOptions`。业务只提供分页 `loadOptions` 和可选文案；Toolbar 统一选择 `DataTableRemoteSelectFilter`，并按标准 `select` 值协议和 DSL 语义序列化。
- 远程筛选的 `loadOptions` 必须消费 `AbortSignal`，query key 必须包含 `tableId + columnId + keyword + pageNo + pageSize`。远程筛选默认不生成当前页 `localFilter`。
- `remoteSelect` 只用于产品或后端明确限制为单值的远程候选；远程多选需要先设计共享 variant 与序列化契约，禁止用业务私有控件绕开。
- feature 只负责筛选内容、数据加载和文案，不得给 `DataTableFilterTrigger` 透传 `className` 或重新组合 Button、Badge、Separator。
- 表单型 Combobox、页面局部 Popover 和表头筛选不属于 Toolbar 筛选触发器，不得为了视觉相似复用 `DataTableFilterTrigger`。
- `DataTableToolbarFilterConfig.renderFilter` 自定义筛选器的 trigger 仍必须复用 `DataTableFilterTrigger`；仅 Popover 内容允许由 feature 自定义。

## 表头本地列值筛选

- `filter*` 只描述 DataTableToolbar / 服务端 DSL 筛选；`localFilter*` 只描述表头对当前已加载数据的 Set Filter。两套状态必须隔离，表头筛选不得写入 TanStack `columnFilters` 或后端 request。
- `field`、`editableField` 和 `badge` 由 column type 推导默认 `localFilter`；`badgeList` 固定默认为 `multiSelect`，并复用 `formatItem` 格式化候选文案。业务只在需要覆盖候选项、候选文案或单独关闭时传 `localFilterOptions`、`localFilterFormat` 或 `localFilter: false`，禁止直接手写 `meta.localFilter`。
- 本地筛选只消费当前浏览器已加载且已合并编辑草稿的数据；pagination、sorting、服务端 `columnFilters` 或 editing scope 改变时必须清空本地条件，禁止让旧页选择静默污染新 scope。
- 候选项必须按原始类型生成 typed key；字符串 `"1"`、数字 `1`、boolean、Date 和空白值不得合并。数组 cell 按任一元素命中，空数组按空白处理。
- 数组 cell 的 `format` 负责格式化整个单元格，`localFilterFormat` 只格式化单个数组元素；两者必须保持独立。Set Filter 应将数组元素展开为去重候选，同列选中多个候选时按 OR 匹配，禁止把整数组 formatter 复用于单个候选值。
- 多列条件使用 AND；计算某列候选项时应用其他列条件但排除本列条件，使级联候选保持可恢复。`undefined` 表示全选/未筛选，空 `selectedKeys` 是有效条件并表示不匹配任何行。
- 搜索框只收窄候选列表，不直接修改表格数据；勾选立即生效，全选只作用于当前可见候选，搜索后 Enter 使用当前匹配项替换该列选择。
- 候选值只在 Popover 打开时收集，长列表必须虚拟化。禁止在每次表格 render 或浮层关闭时扫描整列、创建全部 option DOM。
- 可排序表头的标题区域单击必须直接推进 TanStack sorting state，默认顺序为升序、降序、无排序，并保留 Shift 多列排序；禁止用整个标题区域打开列显隐菜单。列显隐和面板内重排统一由 `DataTableViewOptions` 承担。
- 表头漏斗入口必须独立于排序按钮和列显示面板，使用固定尺寸且不得挤压标题到不可读；active 状态必须同时提供视觉提示和 `aria-pressed`。

## 页面组合

- 查询表格可用 `createDataTableQueryStatus` 分别展示查询失败、普通空结果和筛选无匹配，并保留表格筛选及刷新入口。

- 展开面板关闭只通知 `onExpandedRowKeyChange(null)`；受控 `expandedRow` 确认关闭后才清空活动页签，等待确认或取消关闭时保留当前内容。
- 标准后台表格页面使用 `Card` + `DataTable` + `DataTableToolbar`。
- `DataTable` 默认展示列显示面板按钮；纯展示表格可传 `showViewOptions={false}` 关闭入口。该开关只控制按钮渲染，不得改写列的 `enableHiding`、显隐状态或持久化契约。
- 数据层统一由 `useDslDataTable` 驱动。
- 页面侧至少优先消费 `table`、`queryState` 和 `refreshProps`；只有其他业务展示确实需要总数时才额外消费 `total`。
- 服务端总数由 `useDslDataTable` 写入 TanStack Table 的 `rowCount`，`DataTable` 统一通过 `table.getRowCount()` 消费；页面禁止重复传递总数。
- 刷新能力优先通过 `{...refreshProps}` 透传给 `DataTable`，不要重复包装刷新按钮或 `refetch`。
- Loading 状态可将 `queryState.isFetching` 传给 `DataTable` 的 `isLoading`。
- `DataTable` 的 loading / empty / error(status) 必须有稳定 DOM 兜底：普通空数据使用 `emptyMessage`，业务空态或错误态通过 `getStatusConfig` 返回 `DataTableStatus`，不得让表体空白。
- `error` status 必须保留表头和当前 sorting state；存在活动排序时，DataTable 自动追加“清除排序并重试”恢复动作，通过清空 sorting 重新回落到 `defaultRequestSort`。业务页面不得用整表替换错误态移除该恢复入口。
- `getStatusConfig` 会收到 `{ rows, totalCount, hasFilters, isLoading }`；页面需要避免 loading 闪烁时，应基于 `isLoading` 延迟返回 empty/onboarding status，而不是在页面层替换表格主体。
- `DataTable` 会基于当前 table state 自动重新计算 `getStatusConfig`，页面层不需要额外维护状态依赖数组。

## 分页、选择与虚拟化

- DataTable 标准表体行高统一为 48px；普通渲染、默认虚拟行、loading skeleton 和单元格选择滚动 fallback 必须复用 `DATA_TABLE_ROW_HEIGHT_PX`，禁止散落重复数值。
- 多行内容按需使用 `virtualization={{ measureRowHeight: true }}`，仅在行虚拟化生效时测量，最小高度仍为标准行高。提供稳定的行 ID，未测量的行使用 `estimateRowHeight`。配合列虚拟化时只测量已挂载的单元格，若横向滚动时行高必须稳定，请固定决定高度的列或关闭列虚拟化。
- 48px 是普通表体的标准基线，复杂内容在非虚拟模式下允许自然撑高以避免裁剪。双行审计列可以容纳在 48px 内，不得仅因双行展示覆盖高度。
- 虚拟表格的单元格内容确实需要超过 48px 时，调用方必须显式传入匹配内容布局的 `virtualization.estimateRowHeight`（例如 56），禁止依赖普通表格的自然撑高语义。
- 页面层一般不要手写虚拟化 gate。
- 默认行缓冲为 16，示例与业务页面优先复用 `DATA_TABLE_VIRTUAL_PRESET`；`core/body/rows.tsx` 独立订阅行窗口，避免滚动触发上层选区重渲染。Activity 恢复后清理过期滚动态，跨轴无位移不触发通知。
- `DataTable` 的行、列虚拟化默认均为 `auto`：行默认达到 100 行启用，列默认达到 20 个可见非固定列启用；隐藏列和固定列不计入列阈值，固定列始终渲染。按具体页面测量结果通过 `virtualization` 覆盖阈值或 `columnVirtualizationMode: 'on' | 'off'`，不要把业务页面专属阈值改成全局规则。
- `virtualization={false}`、`mode: 'off'` 或旧 API `enabled: false` 继续关闭行列虚拟化；分组表头、colSpan、行内明细等结构性回退保持有效。
- 表体单元格分两层复用：内容以 `cell` 和 `table.options` 快照失效，外框以稳定 services 和标量布局/尺寸复用。TanStack 的 table、row、cell 对象会复用，不得仅比较这些引用就忽略状态、数据、meta 或列渲染器变化；滚动窗口对象和临时 style 对象不得作为 memo 外框的 props。
- 行选中背景与固定列底色即时更新，不添加 `transition-colors`；单元格选区 outline/box-shadow 过渡保留。行操作只复用按钮/Tooltip 展示，动态 getLabel/hidden/disabled/reason 每次在父层解析，行数据或回调变化必须更新点击行为。
- 虚拟化公共解析入口统一收敛在 `useDataTableVirtualization`，表体内部的行 virtualizer、测量和运行时回退可拆为 `virtualization/` 下的私有 hook；页面层只通过 `virtualization` 配置调整阈值、overscan 或显式关闭。
- 浏览器级虚拟化回归必须覆盖 `e2e/data-table-regression.smoke.spec.ts --grep @workspace-v2`，验证首屏非空、横向/纵向滚动、固定列可见和 header/body 基础对齐。
- 分页响应、总数字段映射等差异必须收敛在 `mapQueryData`。
- 非 DSL 场景直接使用 `useDataTable` 接入服务端分页时，优先传 `totalCount`，不要手算 `pageCount`。
- 页面层一般不要显式传 `selectedRowCount`。
- 仅在跨页批量操作等全量计数场景传 `selectedRowCount`；此时分母自动切换为 `table.getRowCount()`。
- 默认选择语义是当前已加载页：`selectedRows`、`selectedRowIds` 和 `getSelectedRows()` 都不得表达跨页全量选择。
- 启用 `showSelectColumn` 时必须优先提供稳定 `rowId`；开发环境检测到 index fallback row id 时必须 warning，提示当前选择是 page-scoped 且不适合跨页批量。
- `rowId` key 与 `rowId` function 的解析必须复用 `resolveDataTableRowId()`；TanStack `getRowId` 由共享 runtime 统一装配，禁止页面层复制或覆盖行 ID 解析逻辑。
- 展开分屏生命周期和尺寸逻辑统一收敛在 `useDataTableExpandPanel`；列拖拽状态和 handler 统一收敛在 `useDataTableColumnDnd`，新 hook 只供 `DataTable` 内部装配。点击/拖拽共面的 sensor 统一复用顶层 `useDndClickDragSensors`。

- 单元格选区至少包含两个 cell 时，在底栏左侧展示选区汇总。横向布局中分页区按内容宽度保持不压缩，两区间距 32px，汇总区占据剩余宽度，统计项整体换行；容器不足以并排容纳两区时底栏分行。关闭分页时汇总区使用全部可用宽度；清空选区恢复原有行数文案。
- 汇总的“选中”计入选区内全部 cell（包含空值），合计、平均、最小值、最大值仅使用有限数字及通过与数值 codec 共享的语法校验的字符串；平均以有效数值数量为分母，展示和复制在最终输出时四舍五入到最多三位小数，不补尾零，计算过程不得提前舍入。无有效数字时只显示选中数量。统计统一使用独立配置的 `decimal.js`，从归一化后的十进制字符串构造 Decimal，按求和所需位数扩展精度；展示和复制不得转回 `number`。输入保持原有有限 Number 范围与下溢为零规则，合计可以超过 Number 上限；接口已经返回的 `number` 无法恢复此前丢失的精度。必须从选区数据模型取值，不能解析 DOM 展示或剪贴板文案；点击统计项复制不带分组分隔符的数值，保持原选区。

## 表格操作

- 通用启停文案及配套行图标使用 `createEnableDisableRowAction`。权限、可执行性和确认操作由调用页面提供。

- `DataTableRowAction.getLabel(row)` 可按行调整同一操作的显示文案（如“编辑／继续编辑”），行内按钮提示、更多菜单与可访问名称保持一致；`id` 或静态 `label` 仍作为稳定操作标识，不得随记录状态改变。未提供 `getLabel` 时继续使用静态 `label`。

- 对于已向用户提供的行内操作、更多菜单和常规工具栏操作，必须保持可见、顺序稳定；不得按记录状态、业务前置条件、服务能力或请求进度使用 `hidden`、条件数组或条件 JSX 移除操作。
- 业务操作当前不可执行时使用 `disabled`，并提供 `disabledReason`。原因应说明具体限制或恢复方式，例如“请先停用任务，再删除”；有后端不可用原因时优先直接消费，不在前端推导另一套业务规则。
- `DataTableRowAction.disabledReason` 支持字符串或按行解析的函数；`DataTableAction.disabledReason` 支持字符串或按选择上下文解析的函数。原因只在禁用时展示，不得替代 `disabled` 判断。
- 行内按钮复用共享原因提示：鼠标悬停及键盘聚焦均可读取；更多菜单的禁用项直接展示原因并保持键盘可达。禁用项不得触发回调、确认框或 Sheet，也不得因点击而关闭菜单。异步 `onClick` / `callback` 必须返回 Promise（不要用 `void` 丢弃），由共享组件在等待期间禁用并阻止重复执行。
- 共享组件保留 `hidden` 契约以兼容既有调用。按钮权限或对象类型不适用时，可按接入项目的明确规则隐藏；不得把记录状态或业务前置条件当成权限。
- 未选择记录时的选择态操作整体隐藏，是下面明确保留的选择交互，不属于业务条件隐藏。菜单、页面权限、功能模块开关、展开面板与表单选项不因本条规范改变。

- 依赖行选择的操作必须声明为 `DataTableSelectionAction`，通过 `kind: 'selection'` 表达语义。
- 选择态操作由 `DataTableActionsBar` 统一在未选中行时隐藏；页面禁止重复编写 `selectedRows.length === 0` 显隐判断。
- 顶层选择态操作由共享组件稳定排列在常规操作之后；页面只负责组合操作，不得依赖数组拼接顺序实现排序。
- 选择态操作存在额外业务前置条件时必须使用 `disabled`，不得通过 `hidden` 隐藏。例如仅特定状态可执行的批量操作，应在选中一条数据后显示但按状态禁用。

## 可访问性语义

- sortable header 必须在 `<th>` 暴露 `aria-sort`，按排序状态输出 `none`、`ascending` 或 `descending`。
- selected data row 必须在数据行 `<tr>` 暴露 `aria-selected="true"`；未选中行不得伪造 selected 状态。
- 选择列控件继续使用 checkbox 语义：`role="checkbox"` + `aria-checked`，全选半选态使用 `aria-checked="mixed"`。
- 可展开行的点击边界必须排除 checkbox、button、link、input、select、textarea、menuitem 等行内交互控件；键盘等价路径不得触发行内控件双重动作。
- 单元格跨 cell 拖选（含拖回起点）与 Shift 扩选结束产生的 click 不得触发行展开或切换详情；按本次 Pointer 手势判定，不用延时器拦截。后续普通单击及键盘行操作保持可用。
- 不得为了虚拟化把所有行强行加入 tab order；键盘 tab stop 只覆盖可交互 / 可展开行或明确的行内控件。

## 回归测试

新增或修改 DataTable 能力时按职责选择验证层：

- `columns` / codec / adapter / 纯算法必须补同目录单测。
- hook 状态、scope reset、跨页草稿和本地筛选必须补 `src/hooks/use-data-table/` 测试。
- 表头、Popover、键盘焦点、虚拟化和 pointer 竞争必须补真实浏览器测试；禁止仅凭 jsdom 判断交互已正确。
- 迁移目录或公共入口后至少运行 `pnpm lint`、`pnpm typecheck`、`pnpm vitest run src/components/data-table src/hooks/use-data-table` 和 `pnpm build`。

新增服务端表格 feature 还必须至少补一组页面级回归测试，覆盖以下项目中的核心路径：

- 总数文案
- 空态
- 关键筛选
- 关键操作

## 审计字段列

所有包含 `createTime`、`createBy`、`updateTime`、`updateBy` 的表格列定义，必须使用列 DSL 的 `audit()` 宏，禁止手写内联列：

```tsx
import { createDataTableColumnDsl } from '@/components/data-table/columns/data-table-column-factory';

const columnDsl = createDataTableColumnDsl<XxxRecord>();

export const xxxColumns: ColumnDef<XxxRecord>[] = [
  // ...其他列
  ...columnDsl.audit(),
];
```

`columnDsl.audit()` 返回 `创建信息`、`更新信息` 两列：

- 人员在上，使用 `text-muted-foreground`。
- 时间在下。
- 整列使用 `text-xs`。
- 列 ID 固定为 `createInfo` 和 `updateInfo`。

记录类型必须满足：

```ts
interface AuditFields {
  createById?: number | null;
  createByName?: string | null;
  createTime?: string | null;
  updateById?: number | null;
  updateByName?: string | null;
  updateTime?: string | null;
}
```

后端统一返回审计人 ID 和翻译后的姓名；共享审计列优先展示姓名，姓名缺失时回退展示 ID。调用点禁止用类型断言掩盖契约差异。

- Activity 隐藏会清理 effect；行列 virtualizer 必须使用响应式 viewport 节点恢复订阅，保留滚动位置，尺寸缓存仅在实际行高或列布局改变时失效。

- 普通服务端列表默认排序由后端统一维护（createTime DESC, id DESC）；前端不重复指定，只有明确业务顺序时才使用 defaultRequestSort。

## 树形行、行内明细与对象选择

- 树形表格通过 `tree: { columnId }`、同步 `getSubRows` 与全树唯一 `rowId` 配置；只处理已加载节点，不隐式请求子节点。树列必须是唯一业务叶子列且保持可见。
- 树形选择不级联；全选只操作当前页筛选后可选择的节点（含折叠子节点），不得清除其他页或筛选外的选择。分页总数按根记录计数，选择数量按节点计数。
- 树形表格暂不支持单元格编辑，使用行操作编辑；本地筛选保留匹配节点的祖先，并在清除筛选后恢复展开状态。
- `rowDetail: { columnId, canExpand?, render }` 用于按需挂载行内详情，必须配置稳定 `rowId`；与 `tree`、`getSubRows`、`expandConfig` 互斥。详情不计入数据行与分页；启用时主表关闭行列虚拟化。
- 轻量明细表格使用 `DataTableDetail`（`components/data-table/row-detail/data-table-detail`），复用列 DSL 和共享表头表体；不要自建 `<table>`。树与明细纯算法放 `lib/data-table`，展开状态编排放 `hooks/use-data-table`。
- `ObjectPicker<T>` 位于 `components/object-picker`；调用方提供完整受控 `selectedItems` 和稳定 key，通过 `renderTable` 对接受控 `rowSelection`。当前页勾选只改变传入的 `pageItems`，确认后是否保存由调用方负责。

## 远程筛选与受控查询

- 列使用 `filter: 'select' | 'multiSelect'` 配合 `filterRemoteOptions.loadOptions({keyword, pageNo, pageSize, signal})` 声明远程选项；返回 `{items, total?}`，选项使用稳定 value。支持分页、取消与 `maxSelected`，禁止在业务层另写筛选弹层。
- 固定单多选统一复用 ChoiceCombobox，支持 keywords、icon 和 count。必选查询使用受控 `value/onValueChange` 与 `clearable={false}`。
- Toolbar 的 `leadingFilters` 放前置查询控件；`onResetFilters` 只定义重置动作，不控制按钮显隐。默认按列筛选和高级搜索条件判断；自定义搜索或恢复默认查询范围时，页面通过 `canResetFilters` 提供完整可重置状态，禁止通过条件传入回调控制显隐。
- 普通确认操作使用 `rowActions.confirm`，title/description 可按行计算；`confirmDelete` 保持兼容。状态徽标只读，状态变更使用带确认的操作入口。

## 缓存列顺序升级

- 恢复非空列顺序缓存时，新增列按声明顺序以前一个已存在列为锚点回填，保留已有列的用户相对顺序；没有前置锚点时插入开头。
- 回填只处理列顺序，不清除列宽、显隐和排序偏好；业务列应提供稳定的 `id` 或 `accessorKey`。

## 高级搜索与个人查询方案

- DSL 页面在 `useDslDataTable` 中声明 `sceneCode` 即可启用高级搜索和个人方案；字段、类型、操作符、枚举标签及条件限制来自 `POST /api/system/query-scene/metadata`，无需手写 `advancedSearchFields`。
- metadata 返回所有场景的 `Record<sceneCode, { fields, limits }>`；`/query-scheme/list` 仅返回当前用户在指定场景下保存的方案。
- `_app` 在 IAM 鉴权完成后预取 metadata；应用内只挂载一个 `QuerySceneMetadataBootstrap`，共享 React Query 查询键，缓存 5 分钟后自动刷新，未订阅缓存保留 30 分钟。窗口重新激活或网络重连会刷新过期数据，后台失败保留已有字段。
- 首次业务查询等待 metadata 和默认方案恢复完成，避免先请求未筛选列表；metadata 首次失败使用表格错误态和刷新入口重试。
- 最终条件为 `baseCondition AND 快捷条件 AND 高级条件`。方案仅保存快捷/高级条件，不保存业务范围、分页和排序；重置不能清除 `baseCondition`。切换字典类型等业务上下文时范围仍由页面提供。
- 高级搜索 UI 与类型在 `components/data-table/advanced-search`，纯条件算法在 `lib/data-table/advanced-search.ts`，缓存订阅与状态编排在 `hooks/use-data-table`。保留树表格、远程筛选、业务重置回调等原有能力。
- 查询字段使用可搜索单选，支持字段名称与后端标识；有选项的 `EQ/NE` 条件使用可搜索单选并保留标量值，`IN/NOT_IN` 保留可搜索多选与完整数组。比较方式、AND/OR 和布尔值继续使用普通单选；搜索只过滤候选项，点击“应用”后才提交条件。
- 退出 IAM 会话时清除各场景个人方案缓存，防止下次登录恢复上一用户的方案。没有 `sceneCode` 的原有列表保持原行为，IAM 兼容分页接口不自动启用高级搜索。

最简接入（列标签、日期展示和选项继续复用列 DSL）：

```tsx
const { table, queryState, refreshProps } = useDslDataTable({
  tableId: 'export-center',
  sceneCode: 'mdm.export.record.page',
  columns,
  queryOptions: pageMyExportRecordsQueryOptions,
  rowId: 'recordId'
});
```

## 通用导出操作

`useDataTableExportActions` 组合选中、全部、区间及打包导出。调用方提供现有生成 API 的提交函数和请求构造，hook 兼容直接返回下载地址或导出中心异步记录。异步任务每秒查询同一记录，成功后获取下载地址并自动下载；单次最长等待 10 分钟，页面隐藏清理或卸载时中止等待。等待中阻止重复提交，下载成功后才清理选中项；超时或失败提示到导出中心继续查看，不会重新生成文件。

下载 helper 位于 `src/lib/browser/download-file.ts`；导出中心旧路径保留兼容转导出。不要将 feature 的下载实现反向引入共享 hook。
