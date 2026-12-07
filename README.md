# Study Hub

[打开 Study Hub Stable（永久入口）](https://c666249.github.io/study-hub/) · [Android 发布](https://github.com/C666249/study-hub/releases) · [题库 JSON 导入规范](docs/question-bank-import.md) · [网页版本](VERSIONS.md)

在底部「我的」可以导入题库、备份或恢复学习记录、切换主题和检查 Android 更新。

把 DOCX、PDF、截图或 [OCS 作业 JSON](https://github.com/C666249/ocs-ai-answer#本地作业题库) 连同导入规范交给 AI。AI 整理题目、核对答案并补写解析，生成一份 `.studyhub.json`。在网页或 Android App 首页点「导入题库」，即可在当前设备刷题。

提供 [文字题样例](docs/examples/intro.studyhub.json)、[图题样例](docs/examples/diagram.studyhub.json) 和 [JSON Schema](docs/question-bank.schema.json)。可以用 `node tools/validate-question-bank.js 文件.studyhub.json` 提前校验。同一题库更新时沿用题库和题目 ID，以保留原进度。

Android 编译、正式渠道签名和更新流程见 [Android 发布文档](docs/android-build.md)。把题库作为公共内置科目发布的流程见 [内置科目文档](docs/add-subject.md)。

网页 Stable 的长期固定入口为 `/study-hub/`，开发入口为根目录 `index.html`；目前继续复用 `v1.2/` 内的题库、脚本和样式。旧 `/v1.2/` HTML 入口保留，不是独立的最新版开发线。Lab、知图及 Android 发布渠道保持独立。
