# 添加新科目 / 新题库 — 正式发布

最新完整流程请阅读 [内容接入手册](content-integration.md)。个人题库仍按 [本地导入规范](question-bank-import.md) 使用，不需公开发布。

正式公共内置科目由根 index.html 的 SUBJECT_BANKS 唯一注册。现有科目在注册表指定路径更新，不要默认将题目写入根 data/。新增科目在 v1.2/data/新科目.json 建立数据并将绝对站内路径 /study-hub/v1.2/data/新科目.json 加入 SUBJECT_BANKS。沿用同一学科名称和题目 ID；保留其他科目及本地记录。逐项解析使用 optionAnalysis，详细解析使用 detail，参照当前管理学题库真实结构。图题遵循现有图片块结构和资源路径。发布前运行 node tools/validate-stable-pages.js，推 master 后由 GitHub Pages 发布。不要新开网页地址，不再使用旧版 Netlify 流程。
