// Online-first PWA: no service worker cache, no changes to study data.
let studyHubInstallEvent=null;
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();studyHubInstallEvent=event;});
window.addEventListener('appinstalled',()=>{studyHubInstallEvent=null;});
async function installStudyHub(){
 if(matchMedia('(display-mode: standalone)').matches||navigator.standalone){alert('当前已在 Study Hub 独立应用中。');return;}
 if(studyHubInstallEvent){const event=studyHubInstallEvent;studyHubInstallEvent=null;try{await event.prompt();await event.userChoice;return;}catch(e){console.warn('安装提示不可用',e);}}
 const apple=/iPhone|iPad|iPod/i.test(navigator.userAgent),android=/Android/i.test(navigator.userAgent);
 alert(apple?'请在 Safari 中打开 Study Hub，点击分享 → 添加到主屏幕。':android?'请用 Chrome 打开本页，点击右上角 ⋮ → 添加到主屏幕 → 安装应用。若在微信或其他内置浏览器，请先在 Chrome 打开。':'Chrome：右上角菜单 → 投放、保存和分享 → 安装页面为应用。Edge：菜单 → 更多工具 → 应用 → 将此站点安装为应用。也可点击地址栏安装图标。');
}
