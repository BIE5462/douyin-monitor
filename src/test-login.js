import { chromium } from 'playwright';
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const COOKIE_PATH = join(__dirname, '../data/cookies/douyin-cookies.json');

const DOUYIN_URLS = {
  login: 'https://creator.douyin.com/',
  chat: 'https://creator.douyin.com/creator-micro/data/following/chat'
};

async function ensureDir(path) {
  if (!existsSync(path)) {
    mkdirSync(path, { recursive: true });
  }
}

async function saveCookies(cookies) {
  await ensureDir(dirname(COOKIE_PATH));
  writeFileSync(COOKIE_PATH, JSON.stringify(cookies, null, 2));
  console.log(`✅ Cookies已保存到: ${COOKIE_PATH}`);
}

async function loadCookies() {
  if (!existsSync(COOKIE_PATH)) {
    return null;
  }
  const content = readFileSync(COOKIE_PATH, 'utf-8');
  return JSON.parse(content);
}

async function testLogin() {
  console.log('🚀 启动抖音登录测试...\n');
  
  const browser = await chromium.launch({
    headless: false,
    args: [
      '--disable-blink-features=AutomationControlled',
      '--disable-features=IsolateOrigins,site-per-process'
    ]
  });

  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    viewport: { width: 1280, height: 720 }
  });

  const page = await context.newPage();

  try {
    console.log('📍 访问登录页面...');
    await page.goto(DOUYIN_URLS.login, { waitUntil: 'networkidle' });
    
    console.log('⏳ 等待登录... (请在浏览器中扫码登录)');
    console.log('   提示: 登录成功后页面会自动跳转\n');

    await page.waitForURL('**/creator-micro/home**', { timeout: 300000 });
    
    console.log('✅ 登录成功!');
    
    const cookies = await context.cookies();
    await saveCookies(cookies);
    
    console.log(`\n📊 Cookie统计:`);
    console.log(`   - 总数量: ${cookies.length}`);
    
    const importantCookies = ['sessionid', 'sessionid_ss', 'passport_csrf_token', 'ttwid'];
    console.log(`   - 关键Cookie:`);
    for (const name of importantCookies) {
      const found = cookies.find(c => c.name === name);
      console.log(`     ${found ? '✅' : '❌'} ${name}: ${found ? '已获取' : '未找到'}`);
    }

    return true;
  } catch (error) {
    console.error('❌ 登录失败:', error.message);
    return false;
  } finally {
    await browser.close();
  }
}

testLogin().then(success => {
  process.exit(success ? 0 : 1);
});