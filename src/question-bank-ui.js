const localBankCatalog = new Map();
const emptyMedia = Object.create(null);
let activeBankMedia = emptyMedia;
let bankImportInProgress = false;
let bankImportStatus = '';

function localSubjectKey(id) {
    return `local:${id}`;
}

function subjectLabel(key) {
    const bank = localBankCatalog.get(key);
    return bank ? `${bank.subject} · ${bank.title}` : key;
}

function subjectTabs() {
    return [...SUBJECT_LIST, ...localBankCatalog.keys()].map(key => {
        const active = key === currentSubject;
        return `<button type="button" onclick="switchSubject(${escapeContentHtml(JSON.stringify(key))})" aria-pressed="${active}"
            class="shrink-0 max-w-[80vw] truncate px-4 py-2 rounded-full text-sm font-bold ${active ? 'bg-red-500 text-white' : 'bg-white/70 text-gray-600'}">${escapeContentHtml(subjectLabel(key))}</button>`;
    }).join('');
}

function questionBankControls() {
    const android = /\bStudyHubAndroid\//.test(navigator.userAgent);
    return `<div class="flex flex-wrap gap-2 justify-center py-1">
        <button type="button" class="px-3 py-2 rounded-lg text-sm bg-red-100 text-red-700" onclick="document.getElementById('bank-file').click()">导入题库</button>
        <input id="bank-file" type="file" accept=".json,application/json" onchange="importQuestionBank(this)" class="hidden">
        ${android ? '<a class="px-3 py-2 rounded-lg text-sm bg-white/70 text-gray-600" href="?studyhub-action=check-update">检查更新</a>' : ''}
    </div><p id="bank-status" role="status" class="text-center text-sm">${escapeContentHtml(bankImportStatus)}</p>`;
}

async function loadQuestionBankCatalog() {
    for (const bank of await QuestionBank.list()) localBankCatalog.set(localSubjectKey(bank.id), bank);
}

function selectLocalBank(bank) {
    const key = localSubjectKey(bank.id);
    localBankCatalog.set(key, { id: bank.id, subject: bank.subject, title: bank.title });
    activeBankMedia = bank.media || emptyMedia;
    showSubject(key, bank.questions);
}

async function importQuestionBank(input) {
    const file = input.files[0];
    input.value = '';
    if (!file || bankImportInProgress) return;
    bankImportInProgress = true;
    try {
        if (!/\.json$/i.test(file.name)) throw new Error('请选择 .json 题库文件');
        if (file.size > QuestionBank.maxFileBytes) throw new Error('题库文件超过 24 MiB');
        const bank = QuestionBank.validateQuestionBank(JSON.parse((await file.text()).replace(/^\uFEFF/, '')));
        const existing = await QuestionBank.get(bank.id);
        const summary = `${bank.subject} · ${bank.title}\n${bank.questions.length} 道题`;
        const action = existing ? '\n将更新同一题库，已保留的题目 ID 继续使用原学习记录。' : '\n保存到此设备？';
        if (!window.confirm(summary + action)) return;
        await QuestionBank.save(bank, Boolean(existing));
        subjectRequest += 1;
        bankImportStatus = `已导入 ${bank.questions.length} 道题`;
        selectLocalBank(bank);
    } catch (error) {
        window.alert(`导入失败\n${error.message}`);
    } finally {
        bankImportInProgress = false;
    }
}
