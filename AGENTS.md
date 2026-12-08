# Study Hub — AGENTS.md

唯一正式入口：https://c666249.github.io/study-hub/ 。所有新 AI 开工前必须阅读 [内容接入手册](docs/content-integration.md)。
- 网页正式开发只修改根 index.html 与明确的活动资源；v1.2/index.html 是兼容跳转，v1.2/data/ 和 v1.2/src/ 仍被引用，严禁整体删除。
- 根 index.html 中 SUBJECT_BANKS 是正式内置题库唯一注册表。知图统一使用 mindmap/catalog.js、chapters/ 与 question-links.js；新增科目/章节/题目不能建立平行站点。
- 先读原课件与现有实现，沿用 FMV 设计原则；新图谱必须能从刷题答案解析精确定位节点。
- 保持 Lab、历史演示和 Android 壳独立。保留用户数据存储键及已有题目 ID，不任意改变目录与签名。内容发布不构建 APK。
- 推送 master 前执行 node tools/validate-stable-pages.js；等待实际 Pages 成功再声称上线，旧入口只跳转到正式根地址。详见手册。

- UI 默认遵循 FMV 全局规范（https://github.com/C666249/FMV/blob/pro/design/shared/default-ui-contract.md）：对勾局部笔画绘制，输入框沿用本项目柔和渐变立体材质，业务弹窗自定义；系统强制安全确认保留。纯网页改动只部署 Pages，不递增 APK 版本。
- 独立非 Study Hub 网页默认发布 C666249/pages；不向本仓库新增无关项目。

- 当前默认试用 FMV Pro（https://github.com/C666249/FMV/tree/pro），先读 pro/README.md、pro/constitution/README.md；已有知图引擎和确认样式不随库升级替换。
