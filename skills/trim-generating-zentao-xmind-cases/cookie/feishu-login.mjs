/**
 * 飞书 Cookie 持久化文件生成脚本
 * 步骤：
 *   1. Playwright headed 模式打开飞书登录页
 *   2. 等待用户完成扫码登录（最长 3 分钟）
 *   3. 导出 storageState JSON（含 cookies + origins）
 *   4. 保存到 C:\case\cookie\feishu-storage.json
 *   5. Playwright Headless 独立上下文验证
 */

import { chromium } from 'C:/demo/seek/node_modules/playwright/index.mjs';
import fs from 'fs';
import path from 'path';

const OUTPUT_PATH = 'C:\\case\\cookie\\feishu-storage.json';
const FEISHU_URL = 'https://trim-nas.feishu.cn/';
const LOGIN_TIMEOUT_MS = 3 * 60 * 1000; // 3 分钟
const VERIFY_TIMEOUT_MS = 15 * 1000;    // 15 秒

// ─── 辅助：检测当前页面是否已登录 ───────────────────────────────────────────
function isLoginPage(url) {
  return url.includes('/login') || url.includes('/passport') || url.includes('/accounts');
}

// ─── 步骤 1 & 2：Headed 登录 ─────────────────────────────────────────────────
async function doHeadedLogin() {
  console.log('[1/3] 启动 Playwright Headed 浏览器...');
  const browser = await chromium.launch({ headless: false, slowMo: 50 });
  const context = await browser.newContext();
  const page = await context.newPage();

  console.log(`[1/3] 打开飞书登录页：${FEISHU_URL}`);
  await page.goto(FEISHU_URL, { waitUntil: 'domcontentloaded' });

  console.log('[2/3] 请在弹出的浏览器窗口中完成飞书扫码登录（最长等待 3 分钟）...');

  // 等待：URL 跳出登录页 且 不含 passport/accounts/login
  const deadline = Date.now() + LOGIN_TIMEOUT_MS;
  let loggedIn = false;
  while (Date.now() < deadline) {
    const url = page.url();
    if (!isLoginPage(url) && !url.endsWith('/')) {
      loggedIn = true;
      break;
    }
    // 也判断 document.title 是否不含"登录"/"Login"
    const title = await page.title().catch(() => '');
    if (!isLoginPage(url) && !title.includes('登录') && !title.includes('Login') && url !== FEISHU_URL && url.startsWith('https://trim-nas.feishu.cn')) {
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

  // ─── 步骤 3：导出 storageState ──────────────────────────────────────────
  console.log('[3/3] 导出 Playwright storageState...');
  const state = await context.storageState();

  // 最小校验
  if (!Array.isArray(state.cookies)) throw new Error('storageState.cookies 不是数组，导出异常。');
  if (!Array.isArray(state.origins)) throw new Error('storageState.origins 不是数组，导出异常。');

  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(state, null, 2), 'utf-8');
  console.log(`[3/3] 文件已写入：${OUTPUT_PATH}`);
  console.log(`      cookies 数量：${state.cookies.length}，origins 数量：${state.origins.length}`);

  await browser.close();
  return OUTPUT_PATH;
}

// ─── 步骤 4：Headless 独立验证 ───────────────────────────────────────────────
async function verifyHeadless(filePath) {
  console.log('\n[验证] 启动 Playwright Headless 独立上下文，加载 storageState...');
  const rawJson = fs.readFileSync(filePath, 'utf-8');
  JSON.parse(rawJson); // 确保可解析

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ storageState: filePath });
  const page = await context.newPage();

  await page.goto(FEISHU_URL, { waitUntil: 'domcontentloaded', timeout: VERIFY_TIMEOUT_MS });

  // 等最多 10 秒看最终落地 URL
  await page.waitForTimeout(5000);
  const finalUrl = page.url();
  const title = await page.title().catch(() => '');
  await browser.close();

  const landed = !isLoginPage(finalUrl)
    && !title.includes('登录')
    && !title.includes('Login')
    && finalUrl.startsWith('https://trim-nas.feishu.cn');

  return { finalUrl, title, landed };
}

// ─── 主流程 ──────────────────────────────────────────────────────────────────
(async () => {
  try {
    const savedPath = await doHeadedLogin();

    const { finalUrl, title, landed } = await verifyHeadless(savedPath);

    console.log('\n========== 最终结果 ==========');
    console.log(`导出文件路径  : ${savedPath}`);
    console.log(`Headless 落地 URL : ${finalUrl}`);
    console.log(`Headless 页面标题 : ${title}`);
    console.log(`Headless 复验结论 : ${landed ? '✅ 有效（可复用）' : '❌ 无效（仍落在登录页）'}`);
    if (landed) {
      console.log('\n请将以下路径配置到设置页的 feishu.cookieFile：');
      console.log(`  ${savedPath}`);
    } else {
      console.log('\n⚠️  文件对 Playwright Headless 无效，请重新运行脚本并完整扫码登录。');
      process.exit(1);
    }
  } catch (err) {
    console.error('\n[错误]', err.message);
    process.exit(1);
  }
})();
