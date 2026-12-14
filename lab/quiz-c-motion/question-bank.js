const QuestionBank = (() => {
    const maxFileBytes = 24 * 1024 * 1024;
    const idPattern = /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,79}$/;
    const imagePattern = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
    const types = new Set(['single', 'multiple', 'judge', 'short']);

    function object(value) {
        return value !== null && typeof value === 'object' && !Array.isArray(value);
    }

    function text(value, limit) {
        return typeof value === 'string' && value.length <= limit;
    }

    function requireField(condition, message) {
        if (!condition) throw new Error(message);
    }

    function isEmbeddedImage(value) {
        if (typeof value !== 'string' || value.length > 4 * 1024 * 1024) return false;
        const comma = value.indexOf(',');
        const base64 = value.slice(comma + 1);
        if (base64.length < 16 || base64.length % 4 || !imagePattern.test(value)) return false;
        if (value.startsWith('data:image/png')) return base64.startsWith('iVBORw0KGgo');
        if (value.startsWith('data:image/jpeg')) return base64.startsWith('/9j/');
        return base64.startsWith('UklGR') && atob(base64.slice(0, 16)).slice(8, 12) === 'WEBP';
    }

    function validateBlocks(blocks, media, label) {
        requireField(Array.isArray(blocks) && blocks.length > 0 && blocks.length <= 60, `${label}须为内容块数组`);
        for (const block of blocks) {
            requireField(object(block), `${label}含有无效内容块`);
            if (block.type === 'text') {
                requireField(text(block.text, 12000) && block.text.trim(), `${label}含有空白或过长文本`);
            } else {
                requireField(block.type === 'image' && typeof block.src === 'string' && Object.hasOwn(media, block.src), `${label}的图片没有对应的 media 项`);
                requireField(block.alt === undefined || text(block.alt, 300), `${label}的图片说明过长`);
                requireField(block.caption === undefined || text(block.caption, 300), `${label}的图片标题过长`);
            }
        }
    }

    function validateQuestionBank(data) {
        requireField(object(data) && data.format === 'studyhub.question-bank' && data.version === 1,
            '请选择格式版本为 1 的 Study Hub 题库 JSON');
        requireField(typeof data.id === 'string' && idPattern.test(data.id), '题库 ID 无效');
        requireField(text(data.title, 120) && data.title.trim(), '题库标题缺失或过长');
        requireField(text(data.subject, 80) && data.subject.trim(), '科目缺失或过长');
        requireField(Array.isArray(data.questions) && data.questions.length > 0 && data.questions.length <= 5000, '题库须包含 1–5000 道题');
        const media = data.media ?? {};
        requireField(object(media), 'media 须为图片对象');
        for (const [key, image] of Object.entries(media)) {
            requireField(idPattern.test(key) && isEmbeddedImage(image), `图片 ${key} 的格式、内容或大小不符合要求`);
        }

        const ids = new Set();
        for (const [index, q] of data.questions.entries()) {
            const label = `第 ${index + 1} 题`;
            requireField(object(q) && typeof q.id === 'string' && idPattern.test(q.id) && !Object.hasOwn(Object.prototype, q.id), `${label}的 ID 无效`);
            requireField(!ids.has(q.id), `${label}的 ID 重复：${q.id}`);
            ids.add(q.id);
            requireField(types.has(q.type), `${label}的题型不支持`);
            requireField((text(q.homework, 100) && q.homework.trim()) || (Number.isSafeInteger(q.homework) && q.homework > 0), `${label}缺少作业或章节`);
            requireField(Array.isArray(q.tags) && q.tags.length <= 20 && q.tags.every(tag => text(tag, 80)), `${label}的标签格式错误`);
            requireField(text(q.question, 12000) && q.question.trim(), `${label}缺少题干或题干过长`);
            requireField(text(q.explanation, 12000) && q.explanation.trim(), `${label}缺少解析或解析过长`);
            requireField(q.detail === undefined || text(q.detail, 20000), `${label}的详细解析格式错误`);
            requireField(text(q.answer, 12000) && q.answer.trim(), `${label}缺少答案或答案过长`);

            const select = q.type === 'single' || q.type === 'multiple';
            if (select) {
                requireField(object(q.options) && Object.keys(q.options).length >= 2 && Object.entries(q.options).every(([letter, value]) =>
                    /^[A-H]$/.test(letter) && text(value, 8000) && (value.trim() || q.optionContent?.[letter]?.length)), `${label}的选项无效`);
                const answers = [...q.answer];
                requireField((q.type !== 'single' || answers.length === 1) && new Set(answers).size === answers.length
                    && answers.every(letter => Object.hasOwn(q.options, letter)), `${label}的答案与选项不匹配`);
            } else {
                requireField(q.options == null, `${label}的题型不使用选项`);
                requireField(q.type !== 'judge' || q.answer === '对' || q.answer === '错', `${label}的判断题答案应为“对”或“错”`);
            }
            for (const name of ['questionContent', 'explanationContent', 'detailContent']) {
                if (q[name] !== undefined) validateBlocks(q[name], media, `${label} ${name}`);
            }
            if (q.optionContent !== undefined) {
                requireField(select && object(q.optionContent), `${label}的选项内容块无效`);
                for (const [letter, blocks] of Object.entries(q.optionContent)) {
                    requireField(Object.hasOwn(q.options, letter), `${label}缺少选项 ${letter}`);
                    validateBlocks(blocks, media, `${label}选项 ${letter}`);
                }
            }
        }
        return data;
    }

    let database;
    function openDatabase() {
        if (!database) {
            database = new Promise((resolve, reject) => {
                const request = indexedDB.open('studyhub_quiz_c_lab__studyhub-question-banks', 1);
                request.onupgradeneeded = () => {
                    request.result.createObjectStore('banks', { keyPath: 'id' });
                    request.result.createObjectStore('catalog', { keyPath: 'id' });
                };
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
                request.onblocked = () => reject(new Error('题库正在另一个页面升级，请关闭后重试'));
            }).catch(error => { database = undefined; throw error; });
        }
        return database;
    }

    async function transact(stores, mode, operation) {
        const db = await openDatabase();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(stores, mode);
            const request = operation(tx);
            tx.oncomplete = () => resolve(request.result);
            tx.onabort = () => reject(tx.error || new Error('题库存储操作中止'));
        });
    }

    return {
        maxFileBytes, isEmbeddedImage, validateQuestionBank,
        list: () => transact('catalog', 'readonly', tx => tx.objectStore('catalog').getAll()),
        get: id => transact('banks', 'readonly', tx => tx.objectStore('banks').get(id)),
        save: (bank, update) => transact(['banks', 'catalog'], 'readwrite', tx => {
            const { id, title, subject } = bank;
            tx.objectStore('catalog').put({ id, title, subject });
            const banks = tx.objectStore('banks');
            return update ? banks.put(bank) : banks.add(bank);
        })
    };
})();

if (typeof module !== 'undefined') module.exports = QuestionBank;
