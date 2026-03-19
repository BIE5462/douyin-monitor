import { chromium } from 'playwright';
import { existsSync, readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const COOKIE_PATH = join(__dirname, '../data/cookies/douyin-cookies.json');

const DOUYIN_URLS = {
  login: 'https://creator.douyin.com/',
  chat: 'https://creator.douyin.com/creator-micro/data/following/chat'
};

async function loadCookies() {
  if (!existsSync(COOKIE_PATH)) {
    return null;
  }
  const content = readFileSync(COOKIE_PATH, 'utf-8');
  return JSON.parse(content);
}

async function testSession() {
  console.log('🚀 启动会话测试...\n');

  const savedCookies = await loadCookies();
  if (!savedCookies) {
    console.error('❌ 未找到Cookie文件，请先运行登录测试');
    return false;
  }
  console.log(`✅ 加载Cookie: ${savedCookies.length}个\n`);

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

  await context.addCookies(savedCookies);
  console.log('✅ Cookie已注入\n');

  const page = await context.newPage();

  const apiRequests = [];
  page.on('response', async response => {
    const url = response.url();
    if (url.includes('/aweme/v1/') || url.includes('/creator/')) {
      try {
        const data = await response.json();
        apiRequests.push({
          url: url,
          status: response.status(),
          data: data
        });
      } catch (e) {}
    }
  });

  try {
    console.log('📍 访问私信页面...');
    await page.goto(DOUYIN_URLS.chat, { waitUntil: 'networkidle', timeout: 30000 });

    const currentUrl = page.url();
    console.log(`   当前URL: ${currentUrl}\n`);

    if (currentUrl.includes('login')) {
      console.error('❌ 会话已过期，需要重新登录');
      return false;
    }

    console.log('✅ 登录态有效\n');

    await page.waitForTimeout(3000);

    console.log('📊 页面信息检测:');
    
    const pageTitle = await page.title();
    console.log(`   页面标题: ${pageTitle}`);

    const userInfo = await page.evaluate(() => {
      const avatarEl = document.querySelector('[class*="avatar"] img');
      const nameEl = document.querySelector('[class*="user"] [class*="name"]');
      return {
        hasAvatar: !!avatarEl,
        avatarSrc: avatarEl?.src || null,
        userName: nameEl?.textContent?.trim() || null
      };
    });
    
    console.log(`   用户头像: ${userInfo.hasAvatar ? '✅ 已加载' : '❌ 未找到'}`);
    console.log(`   用户名称: ${userInfo.userName || '未获取'}`);

    console.log('\n📡 捕获的API请求:');
    if (apiRequests.length === 0) {
      console.log('   未捕获到API请求');
    } else {
      for (const req of apiRequests.slice(0, 5)) {
        console.log(`   - ${req.url.split('?')[0].split('/').slice(-2).join('/')}`);
        if (req.data) {
          console.log(`     状态: ${req.status}`);
          const dataStr = JSON.stringify(req.data).substring(0, 200);
          console.log(`     数据: ${dataStr}...`);
        }
      }
    }

    console.log('\n🔍 检测私信列表元素...');
    await page.waitForTimeout(2000);
    
    const chatInfo = await page.evaluate(() => {
      const selectors = [
        '[class*="chat-list"]',
        '[class*="message-list"]',
        '[class*="session-list"]',
        '[class*="conversation"]'
      ];
      
      const results = {};
      for (const sel of selectors) {
        const els = document.querySelectorAll(sel);
        if (els.length > 0) {
          results[sel] = els.length;
        }
      }
      
      const relevantClasses = [...document.body.querySelectorAll('*')]
        .map(el => el.className)
        .filter(c => c && typeof c === 'string')
        .flatMap(c => c.split(' '))
        .filter(c => c.includes('chat') || c.includes('message') || c.includes('session'));
      
      return {
        foundSelectors: results,
        relevantClasses: [...new Set(relevantClasses)].slice(0, 10)
      };
    });
    
    console.log('   找到的元素:', JSON.stringify(chatInfo.foundSelectors, null, 2));
    console.log('   相关CSS类:', chatInfo.relevantClasses);

    console.log('\n📝 请在浏览器中检查私信列表是否正常显示...');
    await page.waitForTimeout(10000);

    return true;
  } catch (error) {
    console.error('❌ 测试失败:', error.message);
    return false;
  } finally {
    await browser.close();
  }
}

testSession().then(success => {
  process.exit(success ? 0 : 1);
});