// =============================================================================
//  星際解密 — 前端邏輯 (Stripe 付費 + AI 報告生成)
// =============================================================================
//
//  ⚠️ 重要：API Key 安全說明
//  ---------------------------------------------------------------------------
//  純前端網站無法「隱藏」API key —— 任何訪客按 F12 都能看到下面的 key。
//  這裡故意留成佔位符。你有兩個選擇：
//
//  【選擇 A｜測試/自用，接受 key 公開】
//     直接把下面 API_KEY 換成你的 key。方便，但別人能盜用你的免費額度。
//     用完額度小、或臨時 key 可作廢時，這樣最快。
//
//  【選擇 B｜正式對外，key 要藏好】(推薦)
//     用 Cloudflare Workers 免費代理（免信用卡、免 Docker）：
//     key 藏在 Worker，前端只呼叫 Worker。做法見 README.md。
//     這時 API_URL 改成你的 Worker 網址，API_KEY 留空即可。
// =============================================================================

//  ── 設定區（部署前修改這裡）────────────────────────────────────────────────

//  Stripe Payment Link：到 https://dashboard.stripe.com/payment-links 建立後貼上
const STRIPE_PAYMENT_LINK = 'https://buy.stripe.com/test_abc123';

//  AI API 端點與模型
//  預設用 OpenRouter（你手上有的免費 key，格式 sk-or-v1-...）
const API_URL   = 'https://openrouter.ai/api/v1/chat/completions';
const API_MODEL = 'tencent/hy3:free';   // 免費、中文強；忙碌時可改 nvidia/nemotron-3-ultra-550b-a55b:free

//  API Key：留空 = 走 Cloudflare Worker 代理（選擇 B）
//  填入 = 前端直連（選擇 A，key 會公開）
const API_KEY = '';   // 例如 'sk-or-v1-你的key'

// =============================================================================
//  DOM Elements
// =============================================================================
const form           = document.getElementById('decodeForm');
const submitBtn      = document.getElementById('submitBtn');
const errorMsg       = document.getElementById('errorMsg');
const mainCard       = document.getElementById('mainCard');
const reportCard     = document.getElementById('reportCard');
const reportContent  = document.getElementById('reportContent');
const reportSubtitle = document.getElementById('reportSubtitle');
const downloadBtn    = document.getElementById('downloadBtn');
const copyBtn        = document.getElementById('copyBtn');
const loadingOverlay = document.querySelector('.loading-overlay');

// =============================================================================
//  頁面載入：檢查是否從 Stripe 付款後導回、或測試模式
// =============================================================================
window.addEventListener('DOMContentLoaded', () => {
  const params = new URLSearchParams(window.location.search);

  // 測試模式：?test=1 跳過付款，直接生成報告
  if (params.get('test') === '1') {
    localStorage.setItem('tarot_customer', JSON.stringify({
      name: '測試用戶',
      email: 'test@example.com',
      year: 2000, month: 6, day: 15,
    }));
    generateAndShowReport();
    return;
  }

  // 付款成功導回：?success=1
  if (params.get('success') === '1') {
    generateAndShowReport();
  }
});

// =============================================================================
//  表單送出：儲存資料 → 跳轉 Stripe
// =============================================================================
form.addEventListener('submit', (e) => {
  e.preventDefault();
  hideError();

  const payload = {
    name:  document.getElementById('name').value.trim(),
    email: document.getElementById('email').value.trim(),
    year:  parseInt(document.getElementById('birthYear').value, 10),
    month: parseInt(document.getElementById('birthMonth').value, 10),
    day:   parseInt(document.getElementById('birthDay').value, 10),
  };

  if (!validate(payload)) return;

  localStorage.setItem('tarot_customer', JSON.stringify(payload));

  submitBtn.disabled = true;
  submitBtn.textContent = '正在前往安全付款頁面…';

  setTimeout(() => {
    window.location.href = STRIPE_PAYMENT_LINK;
  }, 500);
});

// =============================================================================
//  表單驗證
// =============================================================================
function validate(data) {
  const errors = [];
  if (!data.name) errors.push('請輸入姓名');
  if (!data.email || !data.email.includes('@')) errors.push('請輸入有效的 Email');
  if (!data.year || data.year < 1900 || data.year > 2026) errors.push('請輸入有效的出生年份');
  if (!data.month || data.month < 1 || data.month > 12) errors.push('請輸入有效的月份');
  if (!data.day || data.day < 1 || data.day > 31) errors.push('請輸入有效的日期');

  if (errors.length) {
    showError(errors.join('；'));
    return false;
  }
  return true;
}

function showError(msg) {
  errorMsg.textContent = msg;
  errorMsg.style.display = 'block';
}

function hideError() {
  errorMsg.style.display = 'none';
}

// =============================================================================
//  呼叫 AI 生成財運報告
// =============================================================================
async function generateFortuneReport(name, birthYear, birthMonth, birthDay) {
  const prompt =
`你是一位專業的東方命理與流年運勢分析師。請根據以下個人資料，撰寫一份 2026 年的流年財運解讀報告。

個人資料：
- 姓名：${name}
- 出生日期：${birthYear} 年 ${birthMonth} 月 ${birthDay} 日

報告需包含：
1. 整體財運概述（今年財運總體走勢）
2. 2026 各季度財運重點（Q1–Q4）
3. 正財與偏財分析（正職收入 vs 投資／副業機會）
4. 破財風險提醒與化解建議
5. 開運方向（有利的方位、顏色、行業）
6. 給本人的一句年度財運箴言

寫作要求：
- 用繁體中文
- 語氣專業、溫暖、具體可行
- 用 Markdown：## 作為段落標題
- 約 1500–2000 字，避免空泛套話`;

  const headers = { 'Content-Type': 'application/json' };
  if (API_KEY) headers['Authorization'] = `Bearer ${API_KEY}`;

  const response = await fetch(API_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: API_MODEL,
      messages: [
        { role: 'system', content: '你是一位資深東方命理財運分析師，擅長流年運勢解讀，語氣專業而溫暖。' },
        { role: 'user', content: prompt },
      ],
      temperature: 0.85,
      max_tokens: 4000,
    }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error?.message || `API 請求失敗 (${response.status})`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || '';
}

// =============================================================================
//  主流程：生成並顯示報告
// =============================================================================
async function generateAndShowReport() {
  const customerData = JSON.parse(localStorage.getItem('tarot_customer') || '{}');

  if (!customerData.email) {
    showError('找不到訂單資料，請重新填寫表單');
    return;
  }

  showLoading('正在為您解讀命運密碼，請稍候…');

  try {
    const reportText = await generateFortuneReport(
      customerData.name,
      customerData.year,
      customerData.month,
      customerData.day
    );

    if (!reportText.trim()) throw new Error('AI 未回傳內容，請稍後再試');

    mainCard.style.display = 'none';
    reportCard.classList.add('report-expanded');
    reportCard.style.display = 'block';
    reportSubtitle.textContent = `${customerData.name} · ${customerData.year} 年生 · 2026 流年財運解讀`;
    reportContent.innerHTML = formatMarkdown(reportText);

    setupDownload(reportText, customerData.name);
    setupCopy();
    hideLoading();

  } catch (err) {
    console.error('AI report error:', err);
    showLoading(`⚠️ ${err.message}`, true);
  }
}

// =============================================================================
//  簡易 Markdown → HTML
// =============================================================================
function formatMarkdown(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/\n/g, '<br>')
    .replace(/^/, '<p>').replace(/$/, '</p>');
}

// =============================================================================
//  下載為 HTML 檔
// =============================================================================
function setupDownload(reportText, name) {
  const fullHtml =
`<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(name)} · 2026 流年財運報告</title>
<link href="https://fonts.googleapis.com/css2?family=Noto+Serif+TC:wght@400;700;900&display=swap" rel="stylesheet">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: 'Noto Serif TC', serif; background: #1a0a2e; color: #e0d6f0; min-height: 100vh; }
  .report { max-width: 680px; margin: 0 auto; padding: 3rem 2rem; }
  h1 { text-align: center; font-size: 1.8rem; font-weight: 900; color: #c9a84c; margin-bottom: .3rem; }
  .subtitle { text-align: center; font-size: .9rem; color: #a89bc2; margin-bottom: 2rem; }
  .divider { height: 1px; margin: 1.5rem 0; background: linear-gradient(90deg, transparent, rgba(201,168,76,.3), transparent); }
  h2 { color: #c9a84c; margin: 1.5rem 0 .5rem; font-size: 1.2rem; }
  h3 { color: #e8d48b; margin: 1.2rem 0 .4rem; font-size: 1.05rem; }
  p { line-height: 2; color: #d4c8e8; margin-bottom: 1rem; text-indent: 2em; }
  strong { color: #e8d48b; }
  em { color: #c9a84c; }
  .footer { text-align: center; margin-top: 2rem; font-size: .7rem; color: #a89bc2; opacity: .5; }
</style>
</head>
<body>
<div class="report">
  <h1>2026 流年財運解讀報告</h1>
  <p class="subtitle">${escapeHtml(name)} · 2026 流年財運解讀</p>
  <div class="divider"></div>
  ${formatMarkdown(reportText)}
  <div class="divider"></div>
  <p class="footer">此報告由 AI 生成，僅供參考 · 星際解密 © 2026</p>
</div>
</body>
</html>`;

  downloadBtn.onclick = () => {
    const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name}_2026_流年財運報告.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };
}

// =============================================================================
//  複製全文
// =============================================================================
function setupCopy() {
  copyBtn.onclick = async () => {
    try {
      await navigator.clipboard.writeText(reportContent.innerText);
      copyBtn.classList.add('copied');
      copyBtn.textContent = '✓ 已複製';
      setTimeout(() => {
        copyBtn.classList.remove('copied');
        copyBtn.textContent = '📋 複製全文';
      }, 2000);
    } catch {
      copyBtn.textContent = '複製失敗';
      setTimeout(() => { copyBtn.textContent = '📋 複製全文'; }, 2000);
    }
  };
}

// =============================================================================
//  載入遮罩
// =============================================================================
function showLoading(text, isError = false) {
  loadingOverlay.classList.add('active');
  const spinner = loadingOverlay.querySelector('.spinner');
  const loadingText = loadingOverlay.querySelector('.loading-text');
  spinner.style.display = isError ? 'none' : 'block';
  loadingText.textContent = text;
  loadingText.style.color = isError ? '#ff6b6b' : 'var(--gold-light)';
}

function hideLoading() {
  loadingOverlay.classList.remove('active');
}

// =============================================================================
//  工具
// =============================================================================
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
