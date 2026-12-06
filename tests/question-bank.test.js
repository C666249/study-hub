const test = require('node:test');
const assert = require('node:assert/strict');
const { validateQuestionBank } = require('../src/question-bank.js');

function bank() {
    return { format: 'studyhub.question-bank', version: 1, id: 'my-bank', title: '复习题', subject: '行政法', questions: [
        { id: 'q1', type: 'single', homework: '第一章', tags: ['法学'], question: '选择正确项',
            options: { A: '甲', B: '乙' }, answer: 'B', explanation: '乙符合条件。' }
    ] };
}

test('accepts the versioned bank and preserves stable IDs', () => {
    assert.deepEqual(validateQuestionBank(bank()).questions, bank().questions);
});

test('rejects unsupported types, duplicate IDs, missing explanations and answers outside the options', () => {
    for (const [patch, match] of [
        [{ type: 'fill' }, /题型/], [{ answer: 'C' }, /答案/], [{ explanation: '' }, /解析/],
        [{ id: "bad'" }, /ID/], [{ answer: 'BB', type: 'multiple' }, /答案/]
    ]) {
        const data = bank();
        Object.assign(data.questions[0], patch);
        assert.throws(() => validateQuestionBank(data), match);
    }
    const data = bank();
    data.questions.push(data.questions[0]);
    assert.throws(() => validateQuestionBank(data), /重复/);
});

test('requires local image references to resolve and rejects SVG and external URLs', () => {
    const data = bank();
    data.questions[0].questionContent = [{ type: 'image', src: 'diagram' }];
    assert.throws(() => validateQuestionBank(data), /图片/);
    data.media = { diagram: 'data:image/svg+xml;base64,AAAA' };
    assert.throws(() => validateQuestionBank(data), /图片/);
    data.media.diagram = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aNb8AAAAASUVORK5CYII=';
    assert.equal(validateQuestionBank(data).media.diagram, data.media.diagram);
    data.questions[0].questionContent[0].src = 'https://example.test/diagram.png';
    assert.throws(() => validateQuestionBank(data), /图片/);
});
