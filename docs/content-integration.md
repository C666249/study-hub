# Study Hub — 新 AI / 新章节接入手册（正式线）

唯一正式刷题入口：https://c666249.github.io/study-hub/ 。原生 Android WebView、PWA 与浏览器读取同一正式网页；不需要为了新增题或导图构建 APK。唯一独立知图入口：https://c666249.github.io/study-hub/mindmap/ 。

## 目录职责

- 根 index.html：正式 UI、科目注册表 SUBJECT_BANKS、刷题与导图联动。不要复制新的正式入口。
- v1.2/index.html：旧链接跳转，不再开发；v1.2/data/、v1.2/src/ 是仍在使用的共享资源，严禁整目录删除。
- src/：正式页面增量模块；data/stable-xingce-image.json：正式行测内置题库。其他科目见 SUBJECT_BANKS（马原、行政法、管理学在 v1.2/data/）。
- mindmap/catalog.js：唯一正式知图目录；mindmap/chapters/<subject>/<chapter>/chapter.js 是内容，版本目录 index.html 是渲染入口。沿用现有 engine 和 hub-bridge，不要新造整套页面。
- mindmap/question-links.js：真实题目 ID → subject、chapter、node、title、pages。两个网页入口读取同一目录。
- lab/：独立实验线（部分基础题库只读共享）；fmv/、management/、study-atelier/：历史展示/实验/独立内容，不是正式刷题数据入口。不要无关修改。
- android/：原生壳和正式签名更新流程；内容更新不动 Android 版本号。studyhub-android-channel 分支只由正式 Android 发布流程维护。

## 刑诉题与知图：今后每次新增都要联动

1. 正式刷题科目名是「刑事诉讼法学」，知图学科 ID 是 `criminal-procedure`，标题是「刑事诉讼法」。使用目录里的 `bankSubject` 对应，不另建同名科目。`SUBJECT_BANKS` 支持单一网址或分卷网址数组，整组读取成功后再替换题库，避免误清已存进度。
2. 每次新增刑诉题，都必须按**解析中的决定性考点**逐题阅读并查找知图。优先选有直接论述的最具体节点，核验标题、节点 ID、页码与题目含义；在 `mindmap/question-links.js` 写入实际题目 ID 的映射。不要只按标题或关键词碰撞，也不要批量挂章节根节点。暂时没有合适节点，先查教材、法条补图；证据不够则列出缺口并明确标记待核，禁止硬连。
3. 教材图保留原书印刷页码，补充图 `past-paper-review` 按原卷题号定位，不能当教材页码使用。历史作业来自 `data/criminal-procedure-finals.json`，与已有的普通练习、知识点练习和模拟考试隔离；检索、错题、收藏和精准跳转仍可用。五套卷共 295 题，175 道选择、75 道判断、45 道主观自查。旧题不因本次添加而自动获得映射。
4. 保留历史卷参考答案，不作为现行法标准。有异议、条件不足或新旧规则变化的题在逐项解析下显示核对提示，不计分、不进错题。主观题区分原卷、错位重排和缺答补析，手动标记“已复习”，只保存进度。卷五只有 15 道判断题，原卷多列的第 16—20 个答案不生成题目。不要上传原始讲义、试卷附件或个人资料。
5. 新增数据、目录和精确链接一起提交。运行 `node tools/validate-stable-pages.js`、`node tools/validate-map-agent.js`，并在浏览器实际点击解析末尾的“查看知图”，核对目标已展开、正文和标题匹配、返回后仍是原题。检查答题、错题本、收藏和既有阅读进度不受影响。

## 接到 PPTX 时

1. 阅读全部实际幻灯片、图表、图像及文字，按原课件层级归纳，不编造知识点；保留原页码、概念表述、易混辨析和重点词。
2. 先打开现有 catalog.js 和 chapter-03、chapter-05 的 chapter.js 及对应 HTML，按其真实结构生成新章节。当前数据结构 window.KnowledgeChapter={schema:1,id:'subject/chapter',subject:'中文科目',chapter:'第X章',title,source,release,studyTerms,titleTerms,data:{t,p,d,c,tag}}；以实际参考章节字段为准。节点 t=标题、p=课件页码、d=正文、c=子节点数组；节点地址由树路径 root-0-1 生成，不能随意改变已有树顺序。
3. 复用当前已注册章节的 HTML 壳和相匹配的 engine 版本，更新标题、章号、节点数、提示；保留 hub-bridge.js 与原版脚注式层级、生长曲线、连线同步、关键词高亮、搜索定位、展开/收起、横屏拖拽缩放。不得仅生成一张静态导图或新网页孤岛。FMV 参考仓库：https://github.com/C666249/FMV/tree/pro （当前试用 Pro，先读 pro/README.md 和 pro/constitution/README.md；保留已确认设计）。新 AI 应先读 FMV 的 README、组件目录及对应 motion 规范，理解并迁移，不机械抄动画。
4. 在 mindmap/catalog.js 的对应学科 chapters 追加真实 id、number、label、title、pages、nodes、href、sourceVersion；新学科注册 subject id/name/color。已有章节不重复注册。
5. 如有题库，读取根 index.html 的 SUBJECT_BANKS 定位正确文件，追加或更新该章节题目，保留旧题 ID、题库及其他科目；每道客观题提供真实答案、逐项 optionAnalysis（逐项理由）、explanation、detail（详细原理/易混辨析）。图题按现有 questionContent、optionContent、detailContent 的图片块格式，资源放 v1.2/data/media/ 对应独立目录，来源许可合规。个人题源只允许个人导入的，不公开转载。
6. 将真正关联的题目写入 mindmap/question-links.js；必须使用实际存在的题目 ID、目录 subject/chapter ID、树节点地址和完全一致的节点标题。例：读取现存 mgmt2026-ch3-single-1 对应链接作为结构示例。题目与节点语义不对应时不要硬链。其他科目也允许联动，只要 catalog 的中文 name 与刷题科目一致。更新树结构时重新核验已有链接，不可仅凭章节标题猜测。
7. 执行 node tools/validate-stable-pages.js，并在浏览器实际验证：正式首页题库数量、知图列表新增章节、打开导图、答案解析的「查看知图」跳到正确节点并展开祖先、高亮、返回后保持原刷题状态。新数据与目录/链接同一提交，推 master，不另开 Pages 地址。
8. 查看 Pages Actions 的成功状态；它会校验题库 ID、注册章节、文件和链接，并为活跃脚本/样式及题库 URL 绑定发布版本。网页与 App 内「我的 → 刷新网页内容」重新加载即可。GitHub CDN 生效可能有短暂延迟。不要声称尚未验收的手机效果已经通过。
9. 不改变原有 localStorage/IndexedDB 键、题目 ID、包名、固定签名。个人下载题库、进度、收藏不会自动跨设备同步；本地备份恢复另走既有流程。

## 新会话最短指令

“读取 C666249/study-hub 仓库根目录 AGENTS.md 和 docs/content-integration.md，按正式线接入我上传的 PPTX：生成知图章节、注册同一目录、匹配现有刷题题目并补充精确节点链接；必要时增加题库但保留其他科目，执行验证并推送 master，确认 Pages 部署。保持唯一正式网址，不新建版本 URL，不改 Lab 或 Android 壳。”


## 2026-12-08 接入记录：管理学第1、2、4章

- 第1章 管理导论：76页课件、86节点、30条题目联动。
- 第2章 管理理论的历史演变：59页课件、82节点、29条题目联动。
- 第4章 环境分析与决策：79页课件、71节点、30条题目联动。

第二章原题中管理理论丛林提出者、霍桑实验与行为科学相关题在本批课件未充分覆盖，暂不硬链接；题目解析原样保留。第一章第2道单选链接第二章《科学管理原理》节点（1911年）。仅新增知图及准确链接，未改题库、Android、Lab、已有第三五章。第四章例题数字按课件记载，提示与题设可能有差异。

## 正式知图视觉验收（2026-12-09）

所有正式章节 HTML 必须在原 engine/v2 或 v3 的 map.css 之后加载 engine/stable-palette.css。新章节标题关键词不可直接沿用深色支线色叠在深色卡片；根卡片白字，一级主线明快低饱和纯色填充与白字（深浅主题一致），二级以下与所属一级主线共享同一色相：浅色模式二级12%、三级7%、更深4%分支色，深色模式16%、10%、6%；普通选中仅增加3个百分点，说明卡片浅色2%、深色3%分支色，概述脚注不填充，连接线同步色相；搜索命中仍使用高对比定位色，标题与高亮文字、页码及星标均需对比度至少 4.5:1。`node tools/validate-map-contrast.js` 用 Chromium 检查两个引擎六色与深浅主题、搜索态和选中态。不要为调色改变节点 ID、布局引擎、拖拽、搜索或生长路径。历史入口不强制替换。

## 正式 AI 答疑连接（2026-12-09）

默认 Agnes 3.0 Flash，用户从答疑面板服务商按钮配置专用 Key、地区、模型与线路。国际站仅在请求建立阶段发生网络错误或超时时尝试同服务备用域名一次；中国站独立凭据，不跨区尝试。HTTP 错误直接分类，不自动重复付费请求；流式响应中断保留正文，不自动重放。Key 仅留在本设备网页存储，不写源码；历史版本已公开的旧 Key 应由所有者撤销。连接测试会发送一条极短请求，可能消耗额度。CI `node tools/validate-ai-client.js` 采用模拟响应，不发送真实账号请求。真实服务连通性仍需用户在设备测试。

### AI 交互补充

答疑标题服务商按钮单击立即切换 Agnes / DeepSeek，长按 500ms 打开连接设置（键盘 Alt+Enter）；设置的服务商、地区、线路及模型一律使用自定义展开选择器，不用原生 select/prompt。Agnes 未选择地区时默认中国站（个人 Key 使用中国站独立接口）；显式保存的国际站配置保持不变。班级免 Key 服务仍由既有服务端代理提供，其上游地区须在代理端单独核实；公开入口不内置 Key。用户在设置输入 Key 后可复制私密配置链接，接收者打开后导入到本设备存储；已有同地区 Key 不覆盖。链接片段含密钥，仅私下分享，非一次性凭据，不能发布到公开仓库。

### AI 设置容器动效

长按或缺少 Key 时复用原答疑容器，实测起始高度，底部锚定并连续生长至可视区上限（正常屏幕约55%）；420ms 几何过渡、设置项逐级显现、关闭逆序退出后恢复原聊天实测高度。顶部标题与底部保存/测试固定，中部设置独立滚动。键盘出现时按 visualViewport 收敛高度；系统返回先关闭设置再退出答疑。页面切换即时清理，减少动态效果时直接切换。只改显示层，不修改 AI 凭据、模型或历史记录。

## 知图 Agent（正式线）

所有注册章节在原引擎与 hub-bridge 之后加载共享 AI client/controls、agent-core.js、agent-ui.js 和独立 agent.css。Agent 读取当前 KnowledgeChapter 全树（包括折叠节点），与刷题共享同源本地 AI 配置。模型通过 JSON 指令调用 search_nodes、read_nodes、compare_nodes、chapter_outline、focus_node；不执行模型代码，校验 ID、限制调用次数、只开放只读数据与视图定位。focus 复用实际 choose(index.get(id))，关闭助手后原有搜索定位动画移动画布；回答引用按钮可逐个跳转。跨分支语义联系由模型推断，树距离由工具计算，不写回课件或添加虚构连线。添加章节必须沿用同一 Agent 资源。CI 使用模拟模型验证全部注册章节和工具；真实模型、Android WebView 手势仍需真机验收。

## 知图屏幕利用与沉浸模式

正式章节复用 map-chrome.css/js：竖屏保留原工具区，横屏画布占满网页视口，标题隐藏，返回键与紧凑工具悬浮于两侧，右上放大镜向左展开原搜索。空白处单指短按切换沉浸，拖动、双指缩放、长按、节点和按钮不触发；沉浸收起工具、搜索、缩放 HUD、Agent 入口，恢复时连续渐显。保留原节点数据、渲染与定位。原生 WebView 现有 bridge 在打开知图时使用中性底色，退出恢复原主题；Android 容器预留的物理安全区无法由 Pages 改变，未更改 APK。CI 检查两代引擎的竖横屏布局与交互。

## 通用学习问答与聊天消息操作

知图 Agent 优先自然语言回答，不强制每轮 JSON 或工具调用。当前章节优先，课外补充明确标注；普通文本直接接受，工具指令仍需严格 JSON 校验、ID 白名单与次数限制。采用与刷题相同的流式 API，收集完整结果再解析工具。`src/chat-message-actions.js/css` 为共享长按消息菜单：500ms、8px 移动取消、复制、用户消息编辑回输入框（保留历史、不自动发送），菜单以实际气泡位置锚定、每个独立渐变胶囊间隔70ms逐联生长并逆序收起（不使用共用背景框），深色与减少动态效果适配。刷题答疑、恢复历史、知图 Agent 共享组件。真实服务仍须真机测试。

## Android 1.2.7：知图详情独立 Edge-to-Edge

只在打开具体章节的 overlay 时通过 `StudyHubChrome.setMapEdgeToEdge(true)` 取消原生 content padding，画布实际获得整个 WebView 窗口。退出、主文档重载、启动及离线恢复关闭该模式并恢复原首页/答题安全区算法。原生回传物理 cutout/可见系统栏及底部手势避让范围（CSS px），只影响知图工具、搜索、助手和加载返回键，不约束画布。旧 APK 无此接口时保留原布局；需覆盖安装 1.2.7 后才有真实原生边到边效果。知图 HUD 和 AI 入口统一高度与底边，竖屏 48px、横屏 38px，图标相应缩小。保留原引擎、题库、数据、包名、签名、发布渠道。浏览器检测含模拟安全区，Android 实际 cutout 仍需设备验收。

## Android 1.2.8：知图底部紧凑工具与独立横竖屏

知图底部工具栏与 AI 按钮以小尺寸统一：竖屏40 CSS px、横屏34 CSS px，底部4px加真实 cutout/当前可见系统栏避让，隐藏导航栏时不重复保留 mandatory gesture inset。原生普通页面固定竖屏；仅活动知图章节可通过当前 iframe 的方向按钮调用受限 setMapLandscape 布尔接口，不改系统自动旋转设置。退出、重载与离线恢复走 setMapMode(false) 并恢复竖屏。Activity 已处理 orientation/screenSize 配置变化，不主动重建 WebView。浏览器使用可用的 Screen Orientation API，必要时进入浏览器全屏，不支持时提示手动旋转，退出主动释放锁；旧 APK 明确提示升级。节点数据、主题、学习记录和签名保持不变。实际设备旋转/导航条与手势仍须真机验收。

## 知图 Agent FMV 表现层

复用 FMV-AGENT-UI-001 固定提交 d4527d76 的 presentation core（classic script adapter），真实 SSE delta 在正文逐批渲染，不做假流式；JSON 工具协议缓冲校验，answer/think 包装剥离，普通 Markdown 用安全 DOM renderer；composeview 仅白名单 table/cards/steps/bar 数据结构，不执行 HTML/代码，未知结构提供文字回退。轻量九格计时与实际工具事件绑定，测高逐联、逆序收纳、可点击节点引用、原消息长按保留。普通问答不强制工具。无改动原生 APK、画布或题库。实际第三方模型输出、长文本与 WebView 真机仍需验收。

### 知图 AI 答疑开合防闪

刷题 AI 与知图共用容器，但前者用共享字标转场，后者既有正式站内嵌章节，也有独立章节页。旧补丁只在非知图模式固定了面板和遮罩的合成层；知图旧样式在打开类切换时同时改变了透明度及移动端面板的宽度、底部位置。后续改动不要把这两条入口当成一条验收。

知图开合只移动同一块不透明的面板：先在不可见时确认尺寸与停靠位置，面板从屏幕底下滑入、沿原路径收回，遮罩独立变暗；不在开关类上改变宽度、圆角或底边。快速反向沿当前位置继续；减少动态效果时直接到终态。键盘引起的布局变化仍由原视口逻辑负责。不要用延时遮挡、隐藏图谱 iframe 或更换背景来掩盖首帧。

`node tools/validate-map-agent-motion.js` 读取正式入口的真实 HTML/CSS/JS，检查内嵌与独立入口、竖横屏、减少动态效果、反向开合、每帧不透明与尺寸稳定，以及内嵌图谱和返回层级保持。Pages 已有的 Agent 浏览器回归会执行它。浏览器验证不等于 Android 实体手机验证。
