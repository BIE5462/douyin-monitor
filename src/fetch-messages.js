import { chromium } from 'playwright';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const COOKIE_PATH = join(__dirname, '../data/cookies/douyin-cookies.json');
const OUTPUT_PATH = join(__dirname, '../data/messages');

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

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchAllMessages() {
  console.log('🚀 启动私信获取测试...\n');

  const savedCookies = await loadCookies();
  if (!savedCookies) {
    console.error('❌ 未找到Cookie文件，请先运行 npm run test:login');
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
    viewport: { width: 1400, height: 900 }
  });

  await context.addCookies(savedCookies);

  const page = await context.newPage();

  const apiData = {};
  page.on('response', async response => {
    const url = response.url();
    const urlPath = url.split('?')[0];
    
    try {
      if (urlPath.includes('message') || urlPath.includes('chat') || 
          urlPath.includes('session') || urlPath.includes('user_detail') ||
          urlPath.includes('follower') || urlPath.includes('im')) {
        const data = await response.json();
        apiData[urlPath] = {
          url: url,
          status: response.status(),
          data: data
        };
        console.log(`📡 捕获API: ${urlPath.split('/').slice(-2).join('/')}`);
      }
    } catch (e) {}
  });

  try {
    console.log('📍 访问私信页面...');
    await page.goto(DOUYIN_URLS.chat, { waitUntil: 'networkidle', timeout: 30000 });

    const currentUrl = page.url();
    if (currentUrl.includes('login')) {
      console.error('❌ 会话已过期，请重新登录');
      return false;
    }
    console.log('✅ 登录态有效\n');

    console.log('⏳ 等待私信列表加载...');
    await sleep(5000);

    console.log('\n🔍 提取私信列表...');
    
    const chatMessages = await page.evaluate(() => {
      const messages = [];
      
      const chatContainers = document.querySelectorAll('[class*="chat"]');
      
      chatContainers.forEach(container => {
        const containerClass = container.className;
        const containerText = container.textContent || '';
        
        if (containerText.includes('置顶') || containerText.includes('已读') || 
            containerText.includes('删除') || containerText.includes('取消')) {
          
          const items = container.querySelectorAll('[class*="item"], [class*="session"]');
          
          if (items.length > 0) {
            items.forEach(item => {
              const text = item.textContent || '';
              
              if (text.includes('置顶') || text.includes('已读') || text.includes('删除')) {
                const lines = text.split(/置顶|已读|删除|取消置顶/).filter(l => l.trim());
                
                if (lines.length > 0) {
                  const nameMatch = lines[0]?.match(/^([^\d]+)/);
                  const name = nameMatch ? nameMatch[1].trim() : lines[0]?.trim();
                  
                  let message = '';
                  let time = '';
                  
                  const timeMatch = text.match(/(\d{1,2}:\d{2})/);
                  if (timeMatch) time = timeMatch[1];
                  
                  for (let i = 1; i < lines.length; i++) {
                    const line = lines[i].trim();
                    if (line && !line.match(/^\d{1,2}:\d{2}$/) && line !== name) {
                      message = line;
                      break;
                    }
                  }
                  
                  const avatarEl = item.querySelector('img');
                  
                  if (name) {
                    messages.push({
                      name,
                      message: message || '(无消息预览)',
                      time,
                      avatar: avatarEl?.src || null,
                      rawText: text.substring(0, 200)
                    });
                  }
                }
              }
            });
          }
        }
      });

      return messages;
    });

    console.log(`\n📨 成功提取 ${chatMessages.length} 条私信:\n`);
    
    chatMessages.forEach((msg, i) => {
      console.log(`[${i + 1}] ${msg.name}`);
      console.log(`    消息: ${msg.message}`);
      console.log(`    时间: ${msg.time || '未知'}`);
      if (msg.avatar) console.log(`    头像: ${msg.avatar.substring(0, 50)}...`);
      console.log('');
    });

    console.log('\n📡 解析API数据中的用户信息...');
    const userDetails = [];
    const apiUrls = Object.keys(apiData);
    
    for (const urlPath of apiUrls) {
      const api = apiData[urlPath];
      
      if (urlPath.includes('user_detail') && api.data?.user_list) {
        for (const item of api.data.user_list) {
          if (item.user) {
            userDetails.push({
              userId: item.user.SecretUseId || item.user_id,
              shortId: item.user.ShortId,
              nickname: item.user.nickname,
              signature: item.user.signature,
              avatar: item.user.avatar_thumb?.url_list?.[0]
            });
          }
        }
      }
    }

    if (userDetails.length > 0) {
      console.log(`\n👥 从API获取到 ${userDetails.length} 个用户信息:\n`);
      userDetails.slice(0, 5).forEach((user, i) => {
        console.log(`[${i + 1}] ${user.nickname} (@${user.shortId || user.userId?.substring(0, 10)})`);
        console.log(`    签名: ${user.signature || '无'}`);
        console.log('');
      });
    }

    if (!existsSync(OUTPUT_PATH)) {
      mkdirSync(OUTPUT_PATH, { recursive: true });
    }

    const outputFile = join(OUTPUT_PATH, `chat_messages_${Date.now()}.json`);
    const outputData = {
      timestamp: new Date().toISOString(),
      pageUrl: currentUrl,
      messages: chatMessages,
      users: userDetails,
      apiData: Object.entries(apiData).map(([path, data]) => ({
        endpoint: path.split('/').slice(-2).join('/'),
        url: data.url,
        status: data.status,
        data: data.data
      }))
    };
    
    writeFileSync(outputFile, JSON.stringify(outputData, null, 2), 'utf-8');
    console.log(`\n💾 数据已保存到: ${outputFile}`);

    console.log('\n📊 测试结果汇总:');
    console.log(`   ✅ 私信列表提取: ${chatMessages.length} 条`);
    console.log(`   ✅ 用户信息获取: ${userDetails.length} 个`);
    console.log(`   ✅ API拦截数量: ${Object.keys(apiData).length} 个`);

    console.log('\n⏳ 浏览器将保持打开30秒...');
    await sleep(30000);

    return true;
  } catch (error) {
    console.error('❌ 测试失败:', error.message);
    console.error(error.stack);
    return false;
  } finally {
    await browser.close();
  }
}

fetchAllMessages().then(success => {
  process.exit(success ? 0 : 1);
});