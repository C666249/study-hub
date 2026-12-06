# Study Hub JSON 题库导入规范 v1

把本页链接和 DOCX、PDF、截图、题目文本或 OCS 导出的 `.ocs.json` 一起交给 AI。让 AI 返回一份 UTF-8 编码的 `题库名.studyhub.json`，以及一份可选的待核对清单。网页与 Android 使用同一种题库文件。

## 给转换 AI 的要求

1. 按原有题序整理题干、选项、判定条件和共用材料。跨页、双栏、扫描件、表格和公式要对照页面视觉和文本层核对。必要图表、公式可用原图或裁图。
2. 有老师给出的答案时按题号对齐。OCS 文件中优先按 `correctOptionTexts` 与最终选项原文对位，并核对原 `options` 与 `answer`。检查 `captureDiagnostics.dropped` 和每题的 `needsReview`。
3. 为每道正式题提供可复习的 `explanation`，说明正确答案的依据。原资料有解析时保留。选择题可逐项说明，完整推导可写在 `detail`。判断题应指出题干的成立条件或错误位置。简答和填空可使用 `short`，以参考答案复习。
4. 原始答案缺失、冲突或看不清时，把题号、来源页码、疑点和建议答案放入独立待核对清单，待确认后再进入成品题库。题量要与原件对账，列明待核对题和未读到的题。
5. 保持题库 ID 和题目 ID 稳定。修订解析、标题或补图时沿用原 ID。新题库使用新的题库 ID。可选的 `answerSource` 可写 `teacher`、`platform`、`ai-confirmed` 或 `user-confirmed`，供你回查。

## JSON 接口

最外层为对象。固定 `format: "studyhub.question-bank"`、`version: 1`。必填 `id`、`title`、`subject`、`questions`。JSON 最大 24 MiB，每份 1–5000 道题。ID 长度 1–80 个字符，以英文字母或数字开头，允许英文字母、数字、点、下划线和短横线。

| 题目字段 | 规则 |
| --- | --- |
| `id` | 题库内唯一，修订时保持一致 |
| `type` | `single` 单选、`multiple` 多选、`judge` 判断、`short` 参考答案复习 |
| `homework` | 作业、章节名称，或正整数 |
| `tags` | 知识点字符串数组，允许空数组 |
| `question` | 题干文字。含图时也写文字回退 |
| `options` | 选择题用对象，如 `{"A":"甲","B":"乙"}`。无选项的题省略或填 `null` |
| `answer` | 单选一个字母，多选为连续字母，如 `AC`。判断用 `对` 或 `错`。`short` 写参考答案 |
| `explanation` | 每题必填，写解题依据 |
| `detail` | 可选的完整推导或延伸说明 |

图题在题库外层增加 `media`。键为图片 ID，值为 Base64 的 `data:image/png;base64,…`、`data:image/jpeg;base64,…` 或 `data:image/webp;base64,…`，每个编码字符串最多 4 MiB。题干可用 `questionContent`、选项可用 `optionContent`（按选项字母组织）、解析可用 `explanationContent` 和 `detailContent`。内容块的结构为 `{"type":"text","text":"…"}` 或 `{"type":"image","src":"diagram","alt":"图形说明"}`。图片的 `src` 填 `media` 的键。纯图片选项也要保留选项字母，文本可留空。

## 样例与校验

- [文字题样例](examples/intro.studyhub.json)
- [本地图片题样例](examples/diagram.studyhub.json)
- [机器可读 JSON Schema](question-bank.schema.json)。答案字母与选项对位、题目 ID 唯一性、图片对应关系由运行校验器进一步检查。
- 拿到文件后运行 `node tools/validate-question-bank.js 文件.studyhub.json`。校验器与网页使用同一套规则。
- 在 Study Hub 首页点击「导入题库」，确认科目和题数后保存。每个设备分别存储导入文件。重复导入同一题库会提示更新。同一题目 ID 的原学习记录可继续使用。
- OCS 提供待转换的作业文件。参见 [OCS 本地作业题库](https://github.com/C666249/ocs-ai-answer#本地作业题库)。
