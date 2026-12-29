const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const projectRoot = path.resolve(__dirname, '..');
const androidRoot = path.join(projectRoot, 'android');

function read(relativePath) {
  return fs.readFileSync(path.join(androidRoot, relativePath), 'utf8');
}

test('Android app uses a unique permanent application id', () => {
  const buildFile = read('app/build.gradle.kts');
  assert.match(buildFile, /applicationId\s*=\s*"io\.github\.c666249\.studyhub"/);
  assert.doesNotMatch(buildFile, /com\.studyhub\.app/);
});

test('Android app loads the deployed Study Hub over HTTPS', () => {
  const activity = read(
    'app/src/main/java/io/github/c666249/studyhub/MainActivity.kt'
  );
  assert.match(activity, /https:\/\/c666249\.github\.io\/study-hub\//);
  assert.match(activity, /javaScriptEnabled\s*=\s*true/);
  assert.match(activity, /domStorageEnabled\s*=\s*true/);
});

test('Android app keeps Study Hub navigation in-app and external links outside', () => {
  const activity = read(
    'app/src/main/java/io/github/c666249/studyhub/MainActivity.kt'
  );
  assert.match(activity, /isStudyHubUrl/);
  assert.match(activity, /Intent\.ACTION_VIEW/);
});

test('Android app declares internet access and an exported launcher activity', () => {
  const manifest = read('app/src/main/AndroidManifest.xml');
  assert.match(manifest, /android\.permission\.INTERNET/);
  assert.match(manifest, /android:exported="true"/);
  assert.match(manifest, /android\.intent\.category\.LAUNCHER/);
});

test('Android app has an offline fallback and browser back navigation', () => {
  const activity = read(
    'app/src/main/java/io/github/c666249/studyhub/MainActivity.kt'
  );
  assert.match(activity, /offline\.html/);
  assert.match(activity, /webView\.canGoBack\(\)/);
  assert.ok(fs.existsSync(path.join(androidRoot, 'app/src/main/assets/offline.html')));
});

test('Android app hides system bars with transient swipe reveal', () => {
  const activity = read(
    'app/src/main/java/io/github/c666249/studyhub/MainActivity.kt'
  );
  const styles = read('app/src/main/res/values/styles.xml');
  assert.match(activity, /BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE/);
  assert.match(activity, /SYSTEM_UI_FLAG_IMMERSIVE_STICKY/);
  assert.match(activity, /WindowInsets\.Type\.systemBars\(\)/);
  assert.match(styles, /android:windowFullscreen">true/);
});

test('native startup uses the canonical stable URL, not the retired v1.2 entry', () => {
  const activity = read('app/src/main/java/io/github/c666249/studyhub/MainActivity.kt');
  assert.match(activity, /STUDY_HUB_URL = "https:\/\/c666249\.github\.io\/study-hub\/"/);
  assert.doesNotMatch(activity, /webView\.restoreState\(/);
  assert.match(activity, /beginStartup\(retry = true\)/);
  assert.match(activity, /startupPanel\.visibility = View\.GONE/);
});

test('immersive WebView reserves the device cutout and stable top inset natively', () => {
  const activity = read('app/src/main/java/io/github/c666249/studyhub/MainActivity.kt');
  assert.match(activity, /getInsetsIgnoringVisibility\(WindowInsets\.Type\.displayCutout\(\)\)/);
  assert.match(activity, /getInsetsIgnoringVisibility\(WindowInsets\.Type\.statusBars\(\)\)/);
  assert.match(activity, /top = maxOf\(cutout\.top, status\.top\)/);
  assert.match(activity, /view\.setPadding\(left, top, right, bottom\)/);
  assert.match(activity, /setInsets\(handled, Insets\.NONE\)/);
  assert.match(activity, /setInsetsIgnoringVisibility\(handled, Insets\.NONE\)/);
  assert.match(activity, /safeContent\.requestApplyInsets\(\)/);
  assert.doesNotMatch(activity, /WindowInsets\.CONSUMED/);
});

test('compact native top remains camera-bound and the appearance bridge only accepts theme', () => {
  const activity = read('app/src/main/java/io/github/c666249/studyhub/MainActivity.kt');
  assert.match(activity, /displayWidth \* \(if \(chromeQuiz\) 60f else 50f\) \/ 702f/);
  assert.match(activity, /maxOf\(minTop, top - requested\)/);
  assert.match(activity, /physicalCutoutBottom - internalTopSpace/);
  assert.match(activity, /fun setDark\(dark: Boolean\)/);
  assert.match(activity, /safeContent\.setBackgroundColor\(chromeColor\)/);
});

test('home and quiz native appearance remain independent', () => {
  const activity=read('app/src/main/java/io/github/c666249/studyhub/MainActivity.kt');
  assert.match(activity,/if \(quiz\) Color\.WHITE else if \(palette == 1\) Color\.rgb\(237, 248, 252\) else Color\.rgb\(254, 242, 242\)/);
  assert.match(activity,/fun setPage\(dark: Boolean, quiz: Boolean\)/);
  assert.match(activity,/if \(pageChanged\) safeContent\.requestApplyInsets\(\)/);
  const html=fs.readFileSync(path.join(projectRoot,'index.html'),'utf8');
  assert.doesNotMatch(html,/StudyTabMaterial|subject-material\.js/);
  assert.match(html,/syncStudyNativeChrome\(currentTheme,currentView\)/);
  assert.match(html,/radial-gradient\(ellipse 420px 350px/);
});

test('native chrome accepts only the three theme palettes', () => {
 const source=read('app/src/main/java/io/github/c666249/studyhub/MainActivity.kt');
 assert.match(source,/fun setPalette\(palette: Int, quiz: Boolean\)/);
 assert.match(source,/if \(palette !in 0\.\.2\) return/);
 const html=fs.readFileSync(path.join(projectRoot,'index.html'),'utf8');
 assert.match(html,/hubThemePickerHtml\(\)/);
 assert.match(html,/rows\.slice\(\)\.reverse\(\)/);
 assert.match(html,/document\.body\.dataset\.hubTheme=currentTheme/);
});

test('only the knowledge chapter overlay changes native viewport padding',()=>{
 const activity=read('app/src/main/java/io/github/c666249/studyhub/MainActivity.kt');
 assert.match(activity,/private var mapEdgeToEdge = false/);
 assert.match(activity,/if \(mapEdgeToEdge\) \{\s*left = 0; top = 0; right = 0; bottom = 0/);
 assert.match(activity,/fun setMapEdgeToEdge\(enabled: Boolean\)/);
 assert.match(activity,/uri\.path != STUDY_HUB_PATH/);
 assert.match(activity,/override fun onPageStarted[^\n]+\{\s*setMapMode\(false\)/);
 assert.match(activity,/private fun showOfflinePage\(\) \{\s*setMapMode\(false\)/);
 const html=fs.readFileSync(path.join(projectRoot,'index.html'),'utf8');
 assert.match(html,/syncStudyNativeChrome\(currentTheme==='dark'\?'dark':'ice','quiz',true\)/);
 assert.match(html,/knowledgeOverlay=null;[^\n]+\n\s*syncStudyNativeChrome\(currentTheme,currentView\)/);
 assert.match(html,/if\(!knowledgeOverlay\)syncStudyNativeChrome\(currentTheme,currentView\)/);
 const bridge=fs.readFileSync(path.join(projectRoot,'src/native-chrome.js'),'utf8');
 assert.match(bridge,/setMapEdgeToEdge\?\.\(map===true\)/);
 assert.match(bridge,/frame\.contentDocument\?\.documentElement/);
});

test('manual orientation is confined to the chapter overlay and normal pages remain portrait',()=>{
 const activity=read('app/src/main/java/io/github/c666249/studyhub/MainActivity.kt');
 const manifest=read('app/src/main/AndroidManifest.xml');
 assert.match(manifest,/android:screenOrientation="portrait"/);
 assert.match(manifest,/android:configChanges="[^"]*orientation[^"]*screenSize/);
 assert.match(activity,/fun setMapLandscape\(landscape: Boolean\)/);
 assert.match(activity,/if \(isDestroyed \|\| !mapEdgeToEdge/);
 assert.match(activity,/requestedOrientation = if \(landscape\) ActivityInfo\.SCREEN_ORIENTATION_LANDSCAPE else ActivityInfo\.SCREEN_ORIENTATION_PORTRAIT/);
 assert.match(activity,/else requestedOrientation = ActivityInfo\.SCREEN_ORIENTATION_PORTRAIT/);
 assert.match(activity,/mapBottom = maxOf\(cutout\.bottom, visibleBars\.bottom\)/);
 const bridge=fs.readFileSync(path.join(projectRoot,'src/native-chrome.js'),'utf8');
 assert.match(bridge,/shell\.querySelector\('iframe'\)\?\.contentWindow!==source/);
 assert.match(bridge,/window\.StudyHubChrome\.setMapLandscape\(landscape\)/);
});

test('Agent native IME root owns viewport geometry and consumes child IME insets',()=>{
 const activity=read('app/src/main/java/io/github/c666249/studyhub/MainActivity.kt');
 assert.match(activity,/installAgentImeAnimation\(\)/);
 assert.match(activity,/WindowInsetsAnimation\.Callback\(WindowInsetsAnimation\.Callback\.DISPATCH_MODE_CONTINUE_ON_SUBTREE\)/);
 assert.match(activity,/publishAgentImeFrame\("progress", insets\)/);
 assert.match(activity,/ImeGeometry\.bottomPadding\(rootHeight, rootBottom, agentImeWindowBottom, agentImeInsetBottom, safeBaseBottom\)/);
 assert.match(activity,/studyHubAgentImeFrame/);
 assert.match(activity,/SOFT_INPUT_ADJUST_NOTHING/);
 assert.match(activity,/\.setInsets\(WindowInsets\.Type\.ime\(\), Insets\.NONE\)/);
 assert.match(activity,/\.setVisible\(WindowInsets\.Type\.ime\(\), false\)/);
 assert.match(activity,/studyHubAgentImeFrame\('\$phase',\$bottomPx,\$visible,\$agentImeManaged\)/);
});

test('system photo picker is isolated from user-selected text documents', () => {
  const activity = read('app/src/main/java/io/github/c666249/studyhub/MainActivity.kt');
  const picker = activity.slice(activity.indexOf('private fun launchPicker'),activity.indexOf('private fun finishPicker'));
  const [photo,document] = picker.split('if (kind == PickerKind.PDF)');
  assert.ok(document, 'the document route must use Android Storage Access Framework');
  assert.match(photo,/MediaStore\.ACTION_PICK_IMAGES\)\.setType\("image\/\*"\)/);
  assert.match(photo,/Intent\.ACTION_PICK\)\.setDataAndType\(MediaStore\.Images\.Media\.EXTERNAL_CONTENT_URI, "image\/\*"\)/);
  assert.doesNotMatch(photo,/ACTION_OPEN_DOCUMENT|ACTION_GET_CONTENT/);
  assert.doesNotMatch(document,/ACTION_PICK_IMAGES|ACTION_PICK\W/);
  assert.match(activity,/params\.mode != FileChooserParams\.MODE_OPEN \|\| params\.isCaptureEnabled/);
  assert.match(activity,/resultCode == RESULT_OK && it\.scheme == "content"/);
  assert.match(activity,/pickerPage\(url\) \} == pending\.page/);
  assert.match(activity,/if \(type !in PHOTO_TYPES\)/);
  assert.doesNotMatch(read('app/src/main/AndroidManifest.xml'),/READ_MEDIA_(?:IMAGES|VISUAL_USER_SELECTED)|READ_EXTERNAL_STORAGE/);
});

test('textbook PDF selection is a distinct SAF route with no storage permission or file copies', () => {
  const activity=read('app/src/main/java/io/github/c666249/studyhub/MainActivity.kt');
  assert.match(activity,/PDF_ACCEPT_TYPES = setOf\("\.pdf", "application\/pdf"\)/);
  assert.match(activity,/types\.all \{ it in PDF_ACCEPT_TYPES \} -> PickerKind\.PDF/);
  assert.match(activity,/if \(kind == PickerKind\.PDF\) return start\(Intent\(Intent\.ACTION_OPEN_DOCUMENT\)\s*\.addCategory\(Intent\.CATEGORY_OPENABLE\)\.setType\("application\/pdf"\)/);
  assert.match(activity,/pending\.kind == PickerKind\.PDF/);
  assert.match(activity,/if \(type == "application\/pdf"\) finishPicker\(uri\)/);
  assert.match(activity,/params\.mode != FileChooserParams\.MODE_OPEN/);
  assert.match(activity,/allowFileAccess = false/);
  assert.match(activity,/allowContentAccess = true/);
});
