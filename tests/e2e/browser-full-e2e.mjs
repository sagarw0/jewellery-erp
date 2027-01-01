import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

const WORKSPACE = process.cwd();
const DIST_DIR = path.join(WORKSPACE, 'dist');
const SCREENSHOT_DIR = process.env.SAVE_SCREENSHOTS_DIR || '';
const CHROME_CANDIDATES = [
  process.env.CHROME_BIN,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);
const CHROME_PATH = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
const PORT = Number(process.env.E2E_PORT || 4187);
const CDP_PORT = Number(process.env.E2E_CDP_PORT || 9231);

if (!CHROME_PATH) {
  console.error('Chrome/Chromium binary not found. Set CHROME_BIN or install Google Chrome.');
  process.exit(1);
}
if (!fs.existsSync(DIST_DIR)) {
  console.error('dist/ directory missing. Run "npm run build" first.');
  process.exit(1);
}
if (SCREENSHOT_DIR) fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'swarna-erp-e2e-'));

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/api/bullion-rates') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        ok: true,
        provider: 'gold-api.com + open.er-api.com',
        gold24k: 11575,
        silver999: 135.6,
        spotXauUsd: 3636.99,
        spotXagUsd: 42.62,
        usdInrRate: 92.946,
        importDutyPct: 6.5,
        conversionFormula: '(3636.99 / 31.1034768) x 92.95 x 1.0650 = 11575/g',
        fetchedAtIso: new Date().toISOString(),
      })
    );
    return;
  }
  const safePath = path.normalize(urlPath === '/' ? '/index.html' : urlPath).replace(/^(\.\.[/\\])+/, '');
  let fullPath = path.join(DIST_DIR, safePath);
  if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    fullPath = path.join(DIST_DIR, 'index.html');
  }
  const ext = path.extname(fullPath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_MAP[ext] || 'application/octet-stream' });
  fs.createReadStream(fullPath).pipe(res);
});

await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));

const chromeProc = spawn(
  CHROME_PATH,
  [
    '--headless=new',
    '--disable-gpu',
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${userDataDir}`,
    '--window-size=1440,900',
    '--no-first-run',
    '--no-default-browser-check',
    `http://127.0.0.1:${PORT}/`,
  ],
  { stdio: 'ignore' }
);

class CDPClient {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method === 'Fetch.requestPaused') {
        const url = msg.params.request.url || '';
        if (url.includes('supabase.co') || url.includes('gold-api.com') || url.includes('er-api.com')) {
          this.send('Fetch.failRequest', { requestId: msg.params.requestId, errorReason: 'Aborted' }).catch(() => {});
        } else {
          this.send('Fetch.continueRequest', { requestId: msg.params.requestId }).catch(() => {});
        }
      }
    };
  }
  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++this.id;
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async evalExpr(expression) {
    const res = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text || JSON.stringify(res.exceptionDetails));
    }
    return res.result?.value;
  }
  async screenshot(name) {
    if (!SCREENSHOT_DIR) return null;
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    const out = path.join(SCREENSHOT_DIR, name);
    fs.writeFileSync(out, Buffer.from(data, 'base64'));
    return out;
  }
}

async function connectCDP() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
      const targets = await res.json();
      const pageTarget = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (pageTarget) {
        const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
        await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
        const client = new CDPClient(ws);
        await client.send('Page.enable');
        await client.send('Runtime.enable');
        await client.send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
        return client;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Failed to connect CDP');
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const findings = [];

async function checkScreenLayout(cdp, label) {
  const metrics = await cdp.evalExpr(`(() => {
    const docOverflow = document.documentElement.scrollWidth - window.innerWidth;
    const bodyTextLen = (document.body.innerText || '').trim().length;
    const popups = Array.from(document.querySelectorAll('[data-modal-layer="true"], [role="dialog"]')).map(el => {
      if (getComputedStyle(el).display === 'none') return null;
      const panel = el.getAttribute('role') === 'dialog' ? el : el.firstElementChild;
      if (!panel) return null;
      const r = panel.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return null;
      return {
        popupId: el.getAttribute('data-popup-id') || el.getAttribute('aria-label') || 'modal',
        width: Math.round(r.width),
        height: Math.round(r.height),
        bottomOverflow: Math.round(r.bottom - window.innerHeight),
        rightOverflow: Math.round(r.right - window.innerWidth),
        topNeg: Math.round(r.top),
      };
    }).filter(Boolean);
    return { docOverflow, bodyTextLen, popups };
  })()`);
  findings.push({ label, ...metrics });
  assert.ok(metrics.docOverflow <= 4, `[${label}] Page horizontal overflow detected: +${metrics.docOverflow}px`);
  for (const p of metrics.popups) {
    assert.ok(p.bottomOverflow <= 4 && p.rightOverflow <= 4 && p.topNeg >= -2, `[${label}] Popup ${p.popupId} clipped: ${JSON.stringify(p)}`);
  }
  return metrics;
}

let cdp;
try {
  cdp = await connectCDP();
  await wait(1200);

  await cdp.evalExpr(`
    window.__e2eErrors = [];
    window.addEventListener('error', (e) => window.__e2eErrors.push(String(e.message || e.error)));
    window.addEventListener('unhandledrejection', (e) => window.__e2eErrors.push(String(e.reason)));
    window.__setReactValue = (el, val) => {
      const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
      if (setter) setter.call(el, val); else el.value = val;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
  `);

  // 1. Login -> Owner Dashboard -> Demo jewelers Branding
  await cdp.evalExpr(`document.querySelector('form button[type="submit"]')?.click()`);
  for (let i = 0; i < 20; i++) {
    await wait(250);
    await cdp.evalExpr(`Array.from(document.querySelectorAll('button')).find(b => /Acknowledge & Close/i.test(b.textContent || ''))?.click()`);
    const ok = await cdp.evalExpr(`document.body.innerText.toLowerCase().includes('demo jewelers') && Boolean(document.querySelector('header nav'))`);
    if (ok) break;
  }
  await checkScreenLayout(cdp, 'Dashboard');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await wait(250);
  const headerH1280 = await cdp.evalExpr(`Math.round(document.querySelector('header')?.getBoundingClientRect().height || 0)`);
  assert.ok(headerH1280 > 60 && headerH1280 <= 122, `Compact top header at 1280px must stay <= 122px (got ${headerH1280}px)`);
  await cdp.screenshot('verify_compact_header_1280.png');
  await cdp.send('Emulation.clearDeviceMetricsOverride');
  await wait(150);

  const openNavItem = async (topMenu, subLabelRegex, waitMs = 420) => {
    await cdp.evalExpr(`(() => {
      const navBtns = Array.from(document.querySelectorAll('header nav button'));
      const top = navBtns.find(b => b.textContent.trim().replace(/\\s+/g,' ').startsWith(${JSON.stringify(topMenu)}));
      top?.click();
    })()`);
    await wait(200);
    await cdp.evalExpr(`(() => {
      const subBtns = Array.from(document.querySelectorAll('header button'));
      const re = new RegExp(${JSON.stringify(subLabelRegex)}, 'i');
      const sub = subBtns.find(b => b.offsetParent !== null && !b.closest('nav') && re.test(b.textContent.trim()));
      sub?.click();
    })()`);
    await wait(waitMs);
  };

  const closeActivePopup = async () => {
    await cdp.evalExpr(`(() => {
      const closeBtn = Array.from(document.querySelectorAll('button')).find(b =>
        b.offsetParent !== null && (/Close \\(Esc\\)|^Close$/i.test(b.textContent.trim()) || b.getAttribute('aria-label') === 'Close dialog')
      );
      closeBtn?.click();
    })()`);
    await wait(160);
    await cdp.evalExpr(`Array.from(document.querySelectorAll('button')).find(b => /Discard|Yes/i.test(b.textContent.trim()))?.click()`);
    await wait(160);
  };

  // 2. Vendor Portal E2E: Login as Vendor -> Publish Product -> Mobile 390px -> Owner raises PO!
  await cdp.evalExpr(`Array.from(document.querySelectorAll('header button')).find(b => /Sagar Wadkar|Owner/i.test(b.textContent || ''))?.click()`);
  await wait(200);
  await cdp.evalExpr(`Array.from(document.querySelectorAll('button')).find(b => /Logout|Sign Out/i.test(b.textContent || ''))?.click()`);
  await wait(450);
  await cdp.evalExpr(`Array.from(document.querySelectorAll('button')).find(b => /Vendor \\/ Karagir/i.test(b.textContent || ''))?.click()`);
  await wait(200);
  await cdp.evalExpr(`Array.from(document.querySelectorAll('button')).find(b => /MMTC-PAMP|9820011223/i.test(b.textContent || ''))?.click()`);
  await wait(180);
  await cdp.evalExpr(`document.querySelector('form button[type="submit"]')?.click()`);
  await wait(300);
  await cdp.evalExpr(`(() => {
    const m = (document.body.innerText || '').match(/(?:OTP|PIN)[^0-9]{0,20}(\\d{4})/i);
    const otpInp = Array.from(document.querySelectorAll('input')).find(i => (i.placeholder || '').toLowerCase().includes('otp') || i.maxLength === 4 || (i.placeholder || '').includes('1234'));
    if (m && otpInp) window.__setReactValue(otpInp, m[1]);
    document.querySelector('form button[type="submit"]')?.click();
  })()`);
  await wait(800);

  await cdp.evalExpr(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'My Products')?.click()`);
  await wait(280);
  await cdp.evalExpr(`(() => {
    const nameInp = Array.from(document.querySelectorAll('input')).find(i => (i.placeholder || '').includes('Bangle'));
    const gWtInp = Array.from(document.querySelectorAll('input')).find(i => (i.placeholder || '') === '0.000');
    if (nameInp) window.__setReactValue(nameInp, '22K E2E Royal Kundan Haram');
    if (gWtInp) window.__setReactValue(gWtInp, '42.5');
    nameInp?.closest('form')?.requestSubmit();
  })()`);
  await wait(350);
  await checkScreenLayout(cdp, 'VendorPortal_Products_Desktop');

  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await wait(280);
  await checkScreenLayout(cdp, 'VendorPortal_Products_Mobile_390');
  await cdp.send('Emulation.clearDeviceMetricsOverride');
  await wait(200);

  await cdp.evalExpr(`Array.from(document.querySelectorAll('button')).find(b => /Sign Out|Logout|Exit/i.test(b.textContent || ''))?.click()`);
  await wait(450);
  await cdp.evalExpr(`Array.from(document.querySelectorAll('button')).find(b => /Staff Login/i.test(b.textContent || ''))?.click()`);
  await wait(200);
  await cdp.evalExpr(`document.querySelector('form button[type="submit"]')?.click()`);
  for (let i = 0; i < 20; i++) {
    await wait(250);
    await cdp.evalExpr(`Array.from(document.querySelectorAll('button')).find(b => /Acknowledge & Close/i.test(b.textContent || ''))?.click()`);
    const ok = await cdp.evalExpr(`Boolean(document.querySelector('header nav'))`);
    if (ok) break;
  }

  // 3. Audit Branches, Masters, Transactions, Accounts, Stock, Catalogue, Settings & Overlays
  await openNavItem('Dashboard', 'All Branches');
  await checkScreenLayout(cdp, 'Branches');

  await openNavItem('Masters', 'Accounts');
  await checkScreenLayout(cdp, 'AccountMaster');

  await openNavItem('Masters', 'Customers');
  await checkScreenLayout(cdp, 'CustomerMaster');

  await openNavItem('Masters', 'Vendors');
  await checkScreenLayout(cdp, 'VendorMaster_Suppliers');
  await cdp.evalExpr(`Array.from(document.querySelectorAll('button')).find(b => /Available Vendor Products/i.test(b.textContent || ''))?.click()`);
  await wait(300);
  await checkScreenLayout(cdp, 'VendorMaster_Products');
  await cdp.evalExpr(`Array.from(document.querySelectorAll('button')).find(b => /Raise PO for Item/i.test(b.textContent || ''))?.click()`);
  await wait(300);
  const poPrefilled = await cdp.evalExpr(`Array.from(document.querySelectorAll('input')).some(i => i.value.includes('22K E2E Royal Kundan Haram'))`);
  assert.equal(poPrefilled, true, 'Raise PO from Vendor Product must prefill product name');
  await cdp.evalExpr(`Array.from(document.querySelectorAll('button')).find(b => /^Cancel$/i.test(b.textContent.trim()))?.click()`);
  await wait(180);

  await openNavItem('Masters', 'Karagirs');
  const karagirHasDoubleG = await cdp.evalExpr(`document.body.innerText.includes('gg')`);
  assert.equal(karagirHasDoubleG, false, 'Karagir Master must not render duplicate unit "gg"');
  await checkScreenLayout(cdp, 'KaragirMaster');
  await cdp.screenshot('verify_fix_karagir.png');

  await openNavItem('Masters', 'Items');
  await checkScreenLayout(cdp, 'ItemMaster_Create');
  await cdp.evalExpr(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Opening Stock')?.click()`);
  await wait(280);
  await checkScreenLayout(cdp, 'ItemMaster_OpeningStock');
  await closeActivePopup();

  await openNavItem('Masters', 'Barcodes');
  await checkScreenLayout(cdp, 'BarcodeManagement');
  await cdp.evalExpr(`Array.from(document.querySelectorAll('button')).find(b => /Stock Transfer/i.test(b.textContent || ''))?.click()`);
  await wait(280);
  await checkScreenLayout(cdp, 'StockTransfer');
  await closeActivePopup();

  await openNavItem('Transactions', 'Sales POS');
  await checkScreenLayout(cdp, 'SalesInvoice');
  await closeActivePopup();

  await openNavItem('Transactions', 'Order Booking');
  await checkScreenLayout(cdp, 'OrderBooking');
  await closeActivePopup();

  await openNavItem('Transactions', 'Purchase Inward');
  await checkScreenLayout(cdp, 'PurchaseInward');
  await closeActivePopup();

  await openNavItem('Transactions', 'Refinery Inward');
  await checkScreenLayout(cdp, 'RefineryInward');
  await closeActivePopup();

  await openNavItem('Accounts', 'Day Book');
  await checkScreenLayout(cdp, 'DayBook');
  await cdp.screenshot('verify_fix_daybook.png');

  await openNavItem('Accounts', 'Sundry Debtors');
  await checkScreenLayout(cdp, 'SundryDebtors');

  await openNavItem('Accounts', 'Ledgers & Statements');
  await checkScreenLayout(cdp, 'GeneralLedgers');

  await openNavItem('Stock', 'Vault Inventory');
  const stockBarText = await cdp.evalExpr(`document.querySelector('header')?.innerText || ''`);
  assert.ok(!stockBarText.includes('Stock Audit'), 'Duplicate Stock Audit submenu must be removed');
  await checkScreenLayout(cdp, 'StockReport');

  await openNavItem('Stock', 'Stock Refill');
  await checkScreenLayout(cdp, 'StockRefill');

  await openNavItem('Stock', 'Digital Catalogue');
  const catalogueHeader = await cdp.evalExpr(`document.querySelector('header')?.innerText || ''`);
  assert.ok(catalogueHeader.toUpperCase().includes('STOCK:'), `Catalogue must stay under Stock menu, got: ${catalogueHeader}`);
  await checkScreenLayout(cdp, 'DigitalCatalogueMgr');

  await openNavItem('Gold Scheme', 'Scheme Passbook');
  await checkScreenLayout(cdp, 'GoldScheme');

  await openNavItem('Messenger', 'Teams Chat');
  await checkScreenLayout(cdp, 'TeamsChat');

  await openNavItem('Settings', 'General');
  const settingsBarText = await cdp.evalExpr(`document.querySelector('header')?.innerText || ''`);
  const settingsTopY = await cdp.evalExpr(`Math.round(window.scrollY)`);
  assert.equal(settingsTopY, 0, `Settings page must scroll cleanly to top (got ${settingsTopY})`);
  assert.ok(settingsBarText.includes('Employees & User Roles'), 'Employees & User Roles should live under Settings');
  await checkScreenLayout(cdp, 'Settings');
  await cdp.screenshot('verify_fix_settings.png');

  await openNavItem('Settings', 'Backup & USB Export');
  const backupHeader = await cdp.evalExpr(`document.querySelector('header')?.innerText || ''`);
  assert.ok(backupHeader.toUpperCase().includes('SETTINGS:'), `Backup & USB Export must stay under Settings menu, got: ${backupHeader}`);
  await checkScreenLayout(cdp, 'BackupManager');

  await openNavItem('Settings', 'User Roles');
  await checkScreenLayout(cdp, 'RBACModal');
  await closeActivePopup();

  await openNavItem('Settings', 'Bullion Rates');
  const openModalCountAfterClose = await cdp.evalExpr(`document.querySelectorAll('[data-modal-layer="true"], [role="dialog"]').length`);
  assert.equal(openModalCountAfterClose, 1, 'Bullion Rates modal must replace RBAC modal without stacking');
  await checkScreenLayout(cdp, 'BullionRates');
  await cdp.screenshot('verify_fix_bullion_4col.png');
  await closeActivePopup();

  await openNavItem('Settings', 'Field Dictionary');
  const dictHeader = await cdp.evalExpr(`document.querySelector('header')?.innerText || ''`);
  assert.ok(dictHeader.toUpperCase().includes('SETTINGS:'), `Field Dictionary must stay under Settings menu, got: ${dictHeader}`);
  await checkScreenLayout(cdp, 'FieldDictionary');

  await openNavItem('Dashboard', 'Analytics');
  await checkScreenLayout(cdp, 'AnalyticsModal');
  await closeActivePopup();

  // Verify User Guide PDF download option under Dashboard menu & valid PDF asset served
  const dashBarText = await cdp.evalExpr(`document.querySelector('header')?.innerText || ''`);
  assert.ok(dashBarText.includes('User Guide (PDF)'), 'Dashboard submenu must show User Guide (PDF) download option');
  const pdfCheck = await cdp.evalExpr(`(async () => {
    const res = await fetch('/Swarna_ERP_End_to_End_User_Guide.pdf');
    const buf = await res.arrayBuffer();
    const header = new TextDecoder().decode(new Uint8Array(buf.slice(0, 5)));
    return { status: res.status, ct: res.headers.get('content-type') || '', size: buf.byteLength, header };
  })()`);
  assert.equal(pdfCheck.status, 200, `User Guide PDF HTTP status expected 200, got ${pdfCheck.status}`);
  assert.ok(pdfCheck.header === '%PDF-', `User Guide PDF must return valid PDF binary, got ${pdfCheck.header}`);
  assert.ok(pdfCheck.size > 100000, `User Guide PDF unexpectedly small (${pdfCheck.size} bytes)`);

  const runtimeErrors = await cdp.evalExpr(`window.__e2eErrors || []`);
  assert.deepEqual(runtimeErrors, [], `Browser runtime errors detected: ${JSON.stringify(runtimeErrors)}`);
  console.log(`ALL ${findings.length} SCREEN E2E & LAYOUT CHECKS PASSED WITH 0 RUNTIME ERRORS!`);
} finally {
  try { cdp?.ws?.close(); } catch {}
  try { chromeProc.kill(); } catch {}
  try { server.close(); } catch {}
  try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
}
