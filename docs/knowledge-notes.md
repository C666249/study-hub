# 知识笔记

- **从答疑整理**：打开一道题，点「整理成笔记」，或直接说「刚才比较的这几个概念，帮我收进学习笔记」。草稿可以编辑，须点「保存到知识笔记」。题库答案、原解析及同一道题的近期追问和 AI 回复单独保留，归纳内容不冒充教材原文或现行法。笔记里可以回到原题。
- **从截图整理**：「我的 → 知识笔记 → 从图片收录」，选图、识别、对照原图校对，再选学科与章节后保存。可手动录入。OCR 以简体中文为主，首用需下载本站托管的组件（约 6 MB）；图片在 Web Worker 本机处理，不发给模型、不保存原图，只存你确认的文字。删线、标色、表格逻辑及复杂排版需要人工核对。
- **存放位置**：笔记保存在当前浏览器或 Android WebView 的 IndexedDB 内，跟答题进度隔离。原有答题备份不包含笔记；清除本站数据或卸载应用可能丢失，暂不跨端同步。
- **工具边界**：参考 [Nexa Agent 核心](https://github.com/C666249/Nexa/blob/stable/ui/nexa-agent-core.js) 的真实工具结果与 [Personal Agent Harness 0.3](https://github.com/C666249/Personal-Agent-Harness/blob/main/docs/contract.md) 的目标、授权、证据分离。个人 Agnes 3.0 Flash / DeepSeek Chat 路线通过原生函数调用生成草稿；其他路线只接受一份完整的结构化草稿，不解析自然语言为写入。普通聊天沿用原上下文，最多提出「准备笔记」意图，宿主再单独发送当前题及同题追问来生成内容，旧题对话不参与成稿。分科、章节与题号由宿主题库或用户界面决定，不接受模型自行指定；真正写入需要用户点击，提交后独立查询并核对对象才报告成功。刑诉分类沿用 25 个正式专题。
- **构建与验证**：Pages 使用 `npm ci --ignore-scripts --prefix tools/knowledge-notes-ocr` 和 `node tools/knowledge-notes-ocr/prepare.cjs` 复制锁定的 Tesseract 运行时和语言库，再跑 `node --test tests/knowledge-notes.test.js`、`node tools/validate-knowledge-notes.js`。浏览器测试走实际 Study Hub 页面、真实存储和 OCR，AI 响应为协议替身，不调用班级或个人账号。

## FMV 交互

答疑里的笔记手绘图标在当前题信息行，不占独立工具栏，不抢键盘焦点。图片收录是独立的轻雾底部面板：前景入场、反向收回；上传仍调用系统照片选择器，但学科、章节在应用内选择。先选图，识别或主动录入后才打开编辑区。选择抽屉沿用 FMV 的测高、有限错峰、反向收起语义；返回先关选择，再关面板。搜索、标题、正文沿用 Study Hub 的软渐变单层材质。参考：[FMV 默认 UI](https://github.com/C666249/FMV/blob/7597afadd5f6591e9530eabe8ebe1c194afaf30e/design/shared/default-ui-contract.md)、[连续动效](https://github.com/C666249/FMV/blob/7597afadd5f6591e9530eabe8ebe1c194afaf30e/design/shared/continuous-motion-contract.md)。
