# Study Hub Android 构建说明

## 固定身份

- `applicationId`: `io.github.c666249.studyhub`
- `namespace`: `io.github.c666249.studyhub`
- 启动 Activity: `io.github.c666249.studyhub.MainActivity`
- 正式签名版本从 `1.1.0` 开始。请安装 `1.1.1`（`versionCode 4`）或更新版本，`1.1.1` 修复了 Android 35 的启动崩溃。

这个 application ID 是 Study Hub 的永久身份。后续版本不得改回
`com.studyhub.app`，也不得复用其他模板项目的 application ID，否则 Android
会把两个应用视为同一个应用并共用/覆盖数据。

## 工作方式

Android App 是一个原生 Kotlin WebView 壳，加载：

```text
https://c666249.github.io/study-hub/
```

因此 GitHub Pages 部署完成后，题库、科目和页面更新会在 App 下次加载页面时
生效。网页的 `localStorage` 保存在这个 application ID 自己的 Android 数据目录中。

首页「导入题库」打开 Android 系统文件选择器。题库 JSON 保存到这个 WebView 的 IndexedDB。浏览器端和 App 端各自导入同一份文件。教材阅读器的 PDF 选择使用独立的 Android Storage Access Framework 路由（仅 application/pdf）；阅读器自行验证页数、导入并保存在本机 IndexedDB，不上传服务器，不申请全盘权限。参见 [题库 JSON 规范](question-bank-import.md)。

App 使用沉浸式全屏：状态栏和导航栏默认隐藏；用户从屏幕边缘滑动时，系统栏会
临时出现，随后由 Android 自动隐藏。

外部站点链接交给系统浏览器；Study Hub 自身链接留在 App 内。主页面无法连接时
显示内置的 `offline.html`，但当前版本不提供完整离线题库。

## 本机构建

本机环境：

- Android SDK: `C:\Users\h'x'h\AppData\Local\Android\Sdk`
- JDK 21: `C:\Program Files\Eclipse Adoptium\jdk-21.0.11.10-hotspot`
- Gradle 用户目录: `D:\gradle-home`

PowerShell：

```powershell
$env:GRADLE_USER_HOME='D:\gradle-home'
$env:JAVA_HOME='C:\Program Files\Eclipse Adoptium\jdk-21.0.11.10-hotspot'
& 'D:\gradle-home\wrapper\dists\gradle-8.11.1-bin\bpt9gzteqjrbo1mjrsomdt32c\gradle-8.11.1\bin\gradle.bat' :app:assembleDebug --offline --no-daemon
```

输出：

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

## 发布和应用内更新

在 GitHub Actions 手动运行 [Study Hub Android signed release](https://github.com/C666249/study-hub/actions/workflows/studyhub-android-release.yml)，选 `master` 分支。每次先增加 `versionCode` 和 `versionName`。工作流使用固定 Stable 证书签名，核对包名、证书和 APK SHA-256，再创建独立的 `study-hub-v<版本>` Release，并更新 `studyhub-android-channel` 分支的 `stable.json`。

已有正式版从首页点击「检查更新」。首次允许 Study Hub 发起安装时，Android 会要求授权。返回 App 再检查更新并按系统提示确认。更新校验通过后，APK 交给系统安装会话，下载缓存随后清理。升级继续使用原包名、签名和 WebView 数据目录。

旧版 debug APK 的证书与正式 Stable 渠道不同。系统提示签名冲突时，先备份需要保留的学习记录，再按需处理旧安装。Android 卸载会清除该应用的本地数据。

### 签名配置

仓库 Actions Secrets 使用 `STUDY_HUB_KEYSTORE_BASE64`、`STUDY_HUB_KEYSTORE_PASSWORD`、`STUDY_HUB_KEY_PASSWORD`、`STUDY_HUB_KEY_ALIAS`。Actions 变量 `STUDY_HUB_CERT_SHA256` 存放正式证书小写 SHA-256。发布频道首次建立后继续使用同一密钥，维护加密备份。证书变化、版本倒退或复用已有发布标签会停止发布。
