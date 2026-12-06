const fs = require('node:fs');
const { maxFileBytes, validateQuestionBank } = require('../src/question-bank.js');

try {
    const file = process.argv[2];
    if (!file) throw new Error('用法：node tools/validate-question-bank.js 文件.studyhub.json');
    if (fs.statSync(file).size > maxFileBytes) throw new Error('JSON 文件超过 24 MiB');
    const bank = validateQuestionBank(JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')));
    console.log(`${bank.subject} / ${bank.title}，共 ${bank.questions.length} 道题`);
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
}
