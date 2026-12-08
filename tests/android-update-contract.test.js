const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const main = 'android/app/src/main';
const app = `${main}/java/io/github/c666249/studyhub`;
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('existing package launches Android JSON selection and its verified updater', () => {
    const activity = read(`${app}/MainActivity.kt`);
    const manifest = read(`${main}/AndroidManifest.xml`);
    const build = read('android/app/build.gradle.kts');
    assert.match(build, /applicationId = "io\.github\.c666249\.studyhub"/);
    assert.match(activity, /onShowFileChooser/);
    assert.match(activity, /ACTION_OPEN_DOCUMENT/);
    assert.match(activity, /update\.check\(\)/);
    assert.match(manifest, /android\.permission\.REQUEST_INSTALL_PACKAGES/);
    assert.match(manifest, /StudyHubInstallResult/);
});

test('updater verifies the APK before handing it to the system installer', () => {
    const source = read(`${app}/StudyHubUpdate.kt`);
    assert.match(source, /expectedHash[\s\S]+getPackageArchiveInfo[\s\S]+submitInstall\(apk/);
    assert.match(source, /certificate == installedCertificate\(\)/);
    assert.match(source, /finally\s*\{\s*apk\.delete\(\)/);
    assert.match(source, /session\.fsync\(output\)/);
    assert.match(source, /STATUS_PENDING_USER_ACTION/);
});

test('initial fullscreen setup runs after the window has its WebView content', () => {
    const source = read(`${app}/MainActivity.kt`);
    const creation = source.slice(source.indexOf('override fun onCreate'), source.indexOf('override fun onSaveInstanceState'));
    assert.match(creation, /setContentView\(webView\)[\s\S]*hideSystemBars\(\)/);
    assert.doesNotMatch(creation.split('setContentView(webView)')[0], /hideSystemBars\(\)/);
});

test('custom update UI replaces default alert dialog but retains installer handoff', () => {
    const source=read(app+'/StudyHubUpdate.kt');
    const glass=read(app+'/StudyUpdateGlass.kt');
    assert.doesNotMatch(source,/AlertDialog/);
    assert.match(source,/glass\.downloadProgress/);
    assert.match(source,/glass\.state\("发现新版本"/);
    assert.match(glass,/FLAG_BLUR_BEHIND/);
    assert.match(glass,/cornerRadius/);
    assert.match(source,/session\.commit\(pending\.intentSender\)/);
});
