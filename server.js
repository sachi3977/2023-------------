require('dotenv').config();
const express = require('express');
const multer = require('multer');
const cors = require('cors');
const fetch = require('node-fetch');
const FormData = require('form-data');
const path = require('path');
const { Client } = require('@notionhq/client');

const app = express();
const PORT = process.env.PORT || 3000;

// Multerの設定（メモリストレージ：最大20MB）
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('画像ファイルのみアップロード可能です'));
    }
  },
});

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// --- Notion ファイルアップロード + ページ作成 ---
async function uploadToNotion({ imageBuffer, filename, mimeType, databaseId, notionToken, title, memo }) {
  // Step 1: ファイルアップロードオブジェクトを作成
  const initRes = await fetch('https://api.notion.com/v1/files', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${notionToken}`,
      'Notion-Version': '2022-06-28',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: filename,
      content_type: mimeType,
    }),
  });

  if (!initRes.ok) {
    const err = await initRes.json();
    throw new Error(`Notion Files API エラー: ${JSON.stringify(err)}`);
  }

  const { id: fileUploadId, upload_url: uploadUrl } = await initRes.json();

  // Step 2: 署名付きURLへ画像バイナリをアップロード
  const putRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': mimeType,
    },
    body: imageBuffer,
  });

  if (!putRes.ok) {
    throw new Error(`画像アップロードエラー: ${putRes.status} ${putRes.statusText}`);
  }

  // Step 3: Notion データベースにページを作成
  const notion = new Client({ auth: notionToken });

  // データベースのプロパティ情報を取得して動的に対応
  const dbInfo = await notion.databases.retrieve({ database_id: databaseId });
  const properties = dbInfo.properties;

  // ページプロパティを構築
  const pageProperties = buildPageProperties(properties, { title, memo, fileUploadId, filename });

  const page = await notion.pages.create({
    parent: { database_id: databaseId },
    properties: pageProperties,
  });

  return {
    pageId: page.id,
    pageUrl: page.url,
  };
}

// データベースのプロパティ構造に応じて自動マッピング
function buildPageProperties(dbProperties, { title, memo, fileUploadId, filename }) {
  const result = {};
  let titleAdded = false;
  let filesAdded = false;
  let memoAdded = false;

  for (const [propName, propConfig] of Object.entries(dbProperties)) {
    // タイトルプロパティ（必須）
    if (propConfig.type === 'title' && !titleAdded) {
      result[propName] = {
        title: [{ text: { content: title || filename } }],
      };
      titleAdded = true;
    }

    // ファイル・メディアプロパティ
    if (propConfig.type === 'files' && !filesAdded) {
      result[propName] = {
        files: [
          {
            type: 'file',
            name: filename,
            file_upload: { id: fileUploadId },
          },
        ],
      };
      filesAdded = true;
    }

    // テキスト（メモ）プロパティ
    if (
      propConfig.type === 'rich_text' &&
      !memoAdded &&
      memo &&
      propName.toLowerCase().match(/memo|note|comment|メモ|備考|コメント|説明/)
    ) {
      result[propName] = {
        rich_text: [{ text: { content: memo } }],
      };
      memoAdded = true;
    }
  }

  return result;
}

// --- APIエンドポイント ---

// ヘルスチェック
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Notion Photo Upload Server' });
});

// データベース情報の取得（プロパティ一覧）
app.post('/api/database-info', async (req, res) => {
  const { notionToken, databaseId } = req.body;

  if (!notionToken || !databaseId) {
    return res.status(400).json({ error: 'notionToken と databaseId は必須です' });
  }

  try {
    const notion = new Client({ auth: notionToken });
    const db = await notion.databases.retrieve({ database_id: databaseId });

    const props = Object.entries(db.properties).map(([name, config]) => ({
      name,
      type: config.type,
    }));

    res.json({
      title: db.title?.[0]?.plain_text || 'Untitled',
      properties: props,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// 写真アップロード
app.post('/api/upload', upload.single('photo'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: '画像ファイルが見つかりません' });
  }

  const { notionToken, databaseId, title, memo } = req.body;

  if (!notionToken || !databaseId) {
    return res.status(400).json({ error: 'notionToken と databaseId は必須です' });
  }

  try {
    const filename = req.file.originalname || `photo_${Date.now()}.jpg`;
    const mimeType = req.file.mimetype;

    const result = await uploadToNotion({
      imageBuffer: req.file.buffer,
      filename,
      mimeType,
      databaseId,
      notionToken,
      title,
      memo,
    });

    res.json({
      success: true,
      message: 'Notionにアップロードしました',
      pageId: result.pageId,
      pageUrl: result.pageUrl,
    });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ error: err.message });
  }
});

// SPAフォールバック
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`✅ サーバー起動: http://localhost:${PORT}`);
});
