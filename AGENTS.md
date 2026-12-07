# Study Hub 开发入口

用户指定网页 Stable 的唯一长期固定网址：https://c666249.github.io/study-hub/ 。
- 后续 Stable UI 与交互更新修改仓库根目录 `index.html`，不创建新的 Stable URL。当前页面使用 `<base href="./v1.2/">` 复用现有题库、脚本和样式；History API 显式使用当前路径，避免返回旧入口。
- `/v1.2/` 保留迁移时旧 HTML 入口及现有资源，Android 使用路径不自动更改。修改共享资源前检查旧入口和 Android 的兼容性。
- `/lab/` 与 `/mindmap/` 独立；用户未明确要求不修改。保留本机存储键、题库 ID 和题目 ID。
