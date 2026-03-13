/* ==============================================
   Notion 写真アップロードアプリ - フロントエンド
   ============================================== */

const STORAGE_KEY = 'notion_photo_upload_settings';

// --- DOM要素 ---
const $ = (id) => document.getElementById(id);

const btnSettings    = $('btnSettings');
const btnCloseSettings = $('btnCloseSettings');
const settingsOverlay = $('settingsOverlay');
const notionTokenInput = $('notionToken');
const databaseIdInput  = $('databaseId');
const btnVerify      = $('btnVerify');
const verifyResult   = $('verifyResult');
const btnSaveSettings = $('btnSaveSettings');

const photoArea      = $('photoArea');
const photoPlaceholder = $('photoPlaceholder');
const photoPreview   = $('photoPreview');
const photoActions   = $('photoActions');
const fileInput      = $('fileInput');
const btnReselect    = $('btnReselect');
const btnCamera      = $('btnCamera');
const btnAlbum       = $('btnAlbum');
const sourceButtons  = $('sourceButtons');

const photoTitle     = $('photoTitle');
const photoMemo      = $('photoMemo');
const btnUpload      = $('btnUpload');
const progressArea   = $('progressArea');
const progressFill   = $('progressFill');
const progressText   = $('progressText');
const resultArea     = $('resultArea');
const setupBanner    = $('setupBanner');
const btnOpenSettings = $('btnOpenSettings');

// --- 状態 ---
let selectedFile = null;
let settings = loadSettings();

// --- 初期化 ---
init();

function init() {
  applySettings();
  bindEvents();
  checkSetup();
}

// --- 設定の読み書き ---
function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveSettings() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

function applySettings() {
  if (settings.notionToken) notionTokenInput.value = settings.notionToken;
  if (settings.databaseId)  databaseIdInput.value  = settings.databaseId;
}

function checkSetup() {
  const ready = settings.notionToken && settings.databaseId;
  setupBanner.classList.toggle('hidden', !!ready);
  btnUpload.disabled = !selectedFile || !ready;
}

// --- イベントバインド ---
function bindEvents() {
  // 設定パネル
  btnSettings.addEventListener('click', openSettings);
  btnOpenSettings.addEventListener('click', openSettings);
  btnCloseSettings.addEventListener('click', closeSettings);
  settingsOverlay.addEventListener('click', (e) => {
    if (e.target === settingsOverlay) closeSettings();
  });

  btnVerify.addEventListener('click', verifyConnection);
  btnSaveSettings.addEventListener('click', handleSaveSettings);

  // 写真選択
  photoArea.addEventListener('click', () => {
    if (!selectedFile) triggerFileInput(true);
  });
  btnCamera.addEventListener('click', () => triggerFileInput(true));
  btnAlbum.addEventListener('click', () => triggerFileInput(false));
  btnReselect.addEventListener('click', () => triggerFileInput(true));
  fileInput.addEventListener('change', handleFileSelected);

  // アップロード
  btnUpload.addEventListener('click', handleUpload);
}

function openSettings() {
  settingsOverlay.classList.remove('hidden');
  verifyResult.classList.add('hidden');
}

function closeSettings() {
  settingsOverlay.classList.add('hidden');
}

// カメラ（capture="environment"）またはアルバム
function triggerFileInput(useCamera) {
  if (useCamera) {
    fileInput.setAttribute('capture', 'environment');
  } else {
    fileInput.removeAttribute('capture');
  }
  fileInput.value = '';
  fileInput.click();
}

function handleFileSelected(e) {
  const file = e.target.files?.[0];
  if (!file) return;

  selectedFile = file;

  // プレビュー表示
  const reader = new FileReader();
  reader.onload = (ev) => {
    photoPreview.src = ev.target.result;
    photoPlaceholder.classList.add('hidden');
    photoPreview.classList.remove('hidden');
    photoActions.classList.remove('hidden');
    sourceButtons.classList.add('hidden');

    // タイトルに日時を自動入力（空なら）
    if (!photoTitle.value) {
      photoTitle.value = formatDatetime(new Date());
    }
  };
  reader.readAsDataURL(file);

  checkSetup();
  hideResult();
}

function handleSaveSettings() {
  const token = notionTokenInput.value.trim();
  const dbId  = normalizeDatabaseId(databaseIdInput.value.trim());

  if (!token) {
    alert('Notionトークンを入力してください');
    return;
  }
  if (!dbId) {
    alert('データベースIDを入力してください');
    return;
  }

  settings = { notionToken: token, databaseId: dbId };
  saveSettings();
  databaseIdInput.value = dbId;
  closeSettings();
  checkSetup();
  showToast('設定を保存しました ✅');
}

// NotionデータベースURLからIDを抽出
function normalizeDatabaseId(input) {
  // URL形式: https://www.notion.so/workspace/xxxxx?v=yyyy
  const urlMatch = input.match(/([a-f0-9]{32})/i);
  if (urlMatch) return urlMatch[1];
  // ハイフンあり形式
  return input.replace(/-/g, '');
}

// --- 接続テスト ---
async function verifyConnection() {
  const token = notionTokenInput.value.trim();
  const dbId  = normalizeDatabaseId(databaseIdInput.value.trim());

  if (!token || !dbId) {
    showVerifyResult('error', 'トークンとデータベースIDを入力してください');
    return;
  }

  btnVerify.disabled = true;
  btnVerify.textContent = '確認中...';
  verifyResult.classList.add('hidden');

  try {
    const res = await fetch('/api/database-info', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notionToken: token, databaseId: dbId }),
    });

    const data = await res.json();

    if (res.ok) {
      const propList = data.properties
        .map((p) => `${p.name} (${p.type})`)
        .join(', ');
      showVerifyResult(
        'success',
        `✅ 接続成功！\nDB: ${data.title}\nプロパティ: ${propList}`
      );
    } else {
      showVerifyResult('error', `❌ ${data.error}`);
    }
  } catch (err) {
    showVerifyResult('error', `❌ 通信エラー: ${err.message}`);
  } finally {
    btnVerify.disabled = false;
    btnVerify.textContent = '接続テスト';
  }
}

function showVerifyResult(type, text) {
  verifyResult.className = `verify-result ${type}`;
  verifyResult.style.whiteSpace = 'pre-line';
  verifyResult.textContent = text;
  verifyResult.classList.remove('hidden');
}

// --- アップロード ---
async function handleUpload() {
  if (!selectedFile || !settings.notionToken || !settings.databaseId) return;

  btnUpload.disabled = true;
  btnUpload.innerHTML = '<span class="spinner"></span>アップロード中...';

  showProgress(30, 'ファイルを送信中...');
  hideResult();

  const formData = new FormData();
  formData.append('photo', selectedFile);
  formData.append('notionToken', settings.notionToken);
  formData.append('databaseId', settings.databaseId);
  formData.append('title', photoTitle.value.trim() || formatDatetime(new Date()));
  formData.append('memo', photoMemo.value.trim());

  try {
    // XMLHttpRequest でアップロード進捗を表示
    const result = await uploadWithProgress(formData);

    showProgress(100, '完了！');

    setTimeout(() => {
      progressArea.classList.add('hidden');
      showResult('success', result);
      resetPhotoState();
    }, 600);
  } catch (err) {
    progressArea.classList.add('hidden');
    showResult('error', null, err.message);
  } finally {
    btnUpload.disabled = false;
    btnUpload.textContent = 'Notionにアップロード';
    checkSetup();
  }
}

function uploadWithProgress(formData) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable) {
        const pct = Math.round((e.loaded / e.total) * 60) + 30;
        showProgress(pct, 'Notionにアップロード中...');
      }
    });

    xhr.addEventListener('load', () => {
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(data);
        } else {
          reject(new Error(data.error || 'アップロードに失敗しました'));
        }
      } catch {
        reject(new Error('レスポンスの解析に失敗しました'));
      }
    });

    xhr.addEventListener('error', () => reject(new Error('ネットワークエラーが発生しました')));
    xhr.addEventListener('abort', () => reject(new Error('アップロードが中断されました')));

    xhr.open('POST', '/api/upload');
    xhr.send(formData);
  });
}

function showProgress(pct, text) {
  progressArea.classList.remove('hidden');
  progressFill.style.width = `${pct}%`;
  progressText.textContent = text;
}

function showResult(type, data, errorMsg) {
  resultArea.className = `result-area ${type}`;
  resultArea.classList.remove('hidden');

  if (type === 'success') {
    resultArea.innerHTML = `
      <div class="result-title">✅ Notionにアップロードしました！</div>
      <a class="result-link" href="${data.pageUrl}" target="_blank" rel="noopener noreferrer">
        Notionで開く →
      </a>
    `;
  } else {
    resultArea.innerHTML = `
      <div class="result-title">❌ エラーが発生しました</div>
      <div style="margin-top:6px;font-size:14px;">${escapeHtml(errorMsg)}</div>
    `;
  }
}

function hideResult() {
  resultArea.classList.add('hidden');
}

function resetPhotoState() {
  selectedFile = null;
  fileInput.value = '';
  photoPreview.classList.add('hidden');
  photoActions.classList.add('hidden');
  photoPlaceholder.classList.remove('hidden');
  sourceButtons.classList.remove('hidden');
  photoTitle.value = '';
  photoMemo.value = '';
}

// --- ユーティリティ ---
function formatDatetime(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    ` ${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

let toastTimer;
function showToast(msg) {
  clearTimeout(toastTimer);
  let toast = document.querySelector('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    toast.style.cssText = `
      position:fixed; bottom:80px; left:50%; transform:translateX(-50%);
      background:#333; color:#fff; padding:10px 20px; border-radius:999px;
      font-size:14px; font-weight:600; z-index:9999;
      white-space:nowrap; box-shadow:0 4px 16px rgba(0,0,0,0.4);
      transition: opacity 0.3s;
    `;
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.style.opacity = '1';
  toastTimer = setTimeout(() => { toast.style.opacity = '0'; }, 2000);
}

// --- Service Worker 登録（PWA） ---
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
