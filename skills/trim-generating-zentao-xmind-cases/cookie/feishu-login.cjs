/**
 * 飞书 Cookie 持久化文件生成脚本（CommonJS）
 * 1. Playwright headed 打开飞书登录页
 * 2. 等待用户扫码登录（最长 3 分钟）
 * 3. 导出 storageState JSON（含 cookies + origins）
 * 4. 保存到 C:\case\cookie\feishu-storage.json
 * 5. Playwright Headless 独立上下文验证
 */

'use strict';

const { chromium } = require('C:/demo/seek/node_modules/playwright');
const fs = require('fs');

const OUTPUT_PATH = 'C:\\case\\cookie\\feishu-storage.json';
const FEISHU_URL  = 'https://trim-nas.feishu.cn/';
const LOGIN_TIMEOUT_MS  = 3 * 60 * 1000; // 3 分钟
const VERIFY_TIMEOUT_MS = 20 * 1000;     // 20 秒

function isLoginPage(url) {
  return url.includes('/login') ||
         url.includes('/passport') ||
         url.includes('/accounts');
}

async function doHeadedLogin() {
  console.log('[1/3] 启动 Playwright Headed 浏览器...');
  const browser = await chromium.launch({ headless: false, slowMo: 50 });
  const context = await browser.newContext();
  const page    = await context.newPage();

  console.log(`[1/3] 打开飞书登录页：${FEISHU_URL}`);
  await page.goto(FEISHU_URL, { waitUntil: 'domcontentloaded' });

  console.log('[2/3] 请在弹出的浏览器窗口完成飞书扫码登录（最长 3 分钟）...');

  const deadline = Date.now() + LOGIN_TIMEOUT_MS;
  let loggedIn   = false;

  while (Date.now() < deadline) {
    const url   = page.url();
    const title = await page.title().catch(() => '');
    const onFeishu = url.startsWith('https://trim-nas.feishu.cn');
    const notLogin = !isLoginPage(url) && !title.includes('登录') && !title.includes('Login');

    if (onFeishu && notLogin && url !== FEISHU_URL) {
      loggedIn = true;
      break;
    }
    await page.waitForTimeout(2000);
  }

  if (!loggedIn) {
    await browser.close();
    throw new Error('等待超时：用户未在 3 分钟内完成飞书扫码登录，请重新运行脚本。');
  }

  console.log(`[2/3] 检测到登录成功，当前页面：${page.url()}`);

  console.log('[3/3] 导出 Playwright storageState...');
  const state = await context.storageState();

  if (!Array.isArray(state.cookies)) throw new Error('storageState.cookies 不是数组，导出异常。');
  if (!Array.isArray(state.origins)) throw new Error('storageState.origins 不是数组，导出异常。');

  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(state, null, 2), 'utf-8');
  console.log(`[3/3] 文件已写入：${OUTPUT_PATH}`);
  console.log(`      cookies 数量：${state.cookies.length}，origins 数量：${state.origins.length}`);

  await browser.close();
  return OUTPUT_PATH;
}

async function verifyHeadless(filePath) {
  console.log('\n[验证] 启动 Playwright Headless 独立上下文，加载 storageState...');
  JSON.parse(fs.readFileSync(filePath, 'utf-8')); // 确保可解析

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ storageState: filePath });
  const page    = await context.newPage();

  try {
    await page.goto(FEISHU_URL, { waitUntil: 'domcontentloaded', timeout: VERIFY_TIMEOUT_MS });
  } catch (_) { /* 超时也继续检测 */ }

  await page.waitForTimeout(5000);
  const finalUrl = page.url();
  const title    = await page.title().catch(() => '');
  await browser.close();

  const landed = !isLoginPage(finalUrl) &&
                 !title.includes('登录') &&
                 !title.includes('Login') &&
                 finalUrl.startsWith('https://trim-nas.feishu.cn');

  return { finalUrl, title, landed };
}

(async () => {
  try {
    const savedPath = await doHeadedLogin();

    const { finalUrl, title, landed } = await verifyHeadless(savedPath);

    console.log('\n========== 最终结果 ==========');
    console.log(`导出文件路径          : ${savedPath}`);
    console.log(`Headless 落地 URL     : ${finalUrl}`);
    console.log(`Headless 页面标题     : ${title}`);
    console.log(`Headless 复验结论     : ${landed ? '有效（可复用）' : '无效（仍落在登录页）'}`);

    if (landed) {
      console.log('\n请将以下路径配置到设置页的 feishu.cookieFile：');
      console.log(`  ${savedPath}`);
    } else {
      console.log('\n文件对 Playwright Headless 无效，请重新运行脚本并完整扫码登录。');
      process.exit(1);
    }
  } catch (err) {
    console.error('\n[错误]', err.message);
    process.exit(1);
  }
})();
