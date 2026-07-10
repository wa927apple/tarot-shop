---
title: 星際解密 — AI 流年財運解碼
description: 純前端算命網站，Stripe 付費 + Qwen AI 生成報告
---

# 星際解密 — 純前端算命網站

100% 純前端實現，無需後台伺服器、無需 Docker、無需信用卡。

## 功能流程

1. 訪客填寫姓名、Email、出生日期
2. 點擊「立即付費解碼」→ 跳轉至 Stripe 付款頁面（HK$88）
3. 付款成功後跳轉回本站 → 自動呼叫 Qwen AI 生成 2000 字財運報告
4. 報告顯示於頁面，可下載 HTML 或複製全文

## 部署步驟

### 1. 設定 Stripe Payment Link

1. 前往 [Stripe Dashboard](https://dashboard.stripe.com/products)
2. 建立產品（定價 HK$88）
3. 點擊 "Create payment link"
4. 在 `app.js` 第 10 行替換 `STRIPE_PAYMENT_LINK` 為你的實際連結
5. 設定 "After payment" 頁面跳轉回你的網站網址（如 `https://your-site.com/?success=1`）

### 2. 部署到 GitHub Pages（免費）

```bash
# 建立 GitHub 倉庫
gh repo create wa927apple/tarot-shop --public
cd tarot-shop
git remote add origin https://github.com/wa927apple/tarot-shop.git
git branch -M main
git push -u origin main

# 啟用 GitHub Pages
# Settings → Pages → Source: main branch → Save
# 網址: https://wa927apple.github.io/tarot-shop/
```

### 3. 或在 Render/Vercel/Netlify 部署

直接將此目錄部署為靜態網站即可，零配置。

## 技術架構

- **前端**: HTML5 + CSS3 + Vanilla JavaScript
- **付費**: Stripe Payment Link（hosted checkout）
- **AI 報告**: DashScope Qwen API（qwen-plus 模型）
- **部署**: 任何靜態網站託管（GitHub Pages / Vercel / Netlify）

## 檔案結構

```
tarot_static/
├── index.html    # 主頁面（表單 + 報告展示）
├── style.css     # 神秘風格樣式
├── app.js        # 核心邏輯（Stripe + Qwen API）
└── README.md     # 本檔案
```

## ⚠️ 安全注意（重要）

**純前端網站無法隱藏 API key** —— 任何訪客按 F12 都能看到。
`app.js` 的 `API_KEY` 預設留空，請依需求二選一：

### 選擇 A｜測試/自用（key 會公開）
在 `app.js` 把 `API_KEY` 填入你的 key（如 `sk-or-v1-...`）。
方便，但別人能盜用你的免費額度。臨時測試可接受。

### 選擇 B｜正式對外（key 藏好，推薦）
用 **Cloudflare Workers** 免費代理（免信用卡、免 Docker）：

1. 到 https://dash.cloudflare.com → Workers & Pages → Create Worker
2. 貼入以下代碼，把 `YOUR_KEY` 換成你的真實 key（key 只存在 Worker，不外露）：

```js
export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: cors() });
    }
    const body = await request.text();
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer YOUR_KEY',
      },
      body,
    });
    const text = await r.text();
    return new Response(text, { status: r.status, headers: { ...cors(), 'Content-Type': 'application/json' } });
  }
};
function cors() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}
```

3. 部署後拿到 Worker 網址（如 `https://xxx.workers.dev`）
4. 在 `app.js` 把 `API_URL` 改成該網址、`API_KEY` 留空即可

## License

MIT
