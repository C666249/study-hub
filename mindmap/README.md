# 知图 Knowledge Maps

专用网站：https://c666249.github.io/study-hub/mindmap/

- `index.html` + `catalog.js`：实时科目/章节目录；新增内容只更新索引。
- `engine/v1/map.css`、`engine/v1/map.js`：从用户认可的 V12 原样抽取的通用引擎，数据与表现分离。后续改引擎必须新建版本，不覆盖 v1。
- `chapters/<subject>/<chapter>/chapter.js`：版本独立的章节数据、正文/标题关键词标注；发布后冻结，内容订正另建版本数据文件。新章节复制薄 HTML 壳，调整返回链接、标题及数据文件即可；不得复制引擎。
- `chapters/management/chapter-03/v1/index.html`：第一章档案入口，原 V12 页面保持不变。

## 新课件导入约定
逐页读原文/图片图表；保留原定义、流程、分类、重难点、讨论、页码。树节点 {t,p,d,c,tag}，c 为子节点数组；tag 为课件原标重点/难点（非推断）；标题强调 titleTerms 与正文 studyTerms 使用稳定树路径 root-0-… 且必须为原字符串子串。导入后比较标题及正文重构文本完全一致，验证首屏仅一级，展开/收起、搜索路径、双指缩放、脚注避让、手机横竖屏和 PC。章节数据必须与原文核对，禁止为了版式压缩定义。不要直接套用管理学数据或编造新学科。历史版本 URL 永不重定向。

## 来源
首个章节源：`management/chapter-03/v12/index.html`（blob 5c8ddb3330d53b5ee0a4260f81a6e82d849740e8）。

## V12.1 点击反馈修正
实时目录切换到独立 v2 章节及 engine/v2；旧 v1 冻结。鼠标/触屏禁用 tap highlight 和残留焦点框，节点不再保留普通点击 selected 底色，仅保留短暂按压、搜索高亮和键盘焦点。后续新增章节默认采用 v2 或更新引擎。
