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

async function sendMessage(targetName, message) {
  console.log('🚀 启动发送消息测试...\n');
  console.log(`📤 目标用户: ${targetName}`);
  console.log(`📝 消息内容: ${message}\n`);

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

  const apiData = [];
  page.on('response', async response => {
    const url = response.url();
    try {
      if (url.includes('send') || url.includes('message') || url.includes('im')) {
        const data = await response.json();
        apiData.push({
          url: url.split('?')[0],
          status: response.status(),
          data: data
        });
        console.log(`📡 捕获API: ${url.split('/').slice(-2).join('/')}`);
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

    console.log('⏳ 等待页面加载...');
    await sleep(5000);

    console.log(`\n🔍 查找用户 "${targetName}" 的会话...`);
    
    const found = await page.evaluate((name) => {
      const containers = document.querySelectorAll('[class*="chat"]');
      for (const container of containers) {
        const items = container.querySelectorAll('[class*="item"], [class*="session"]');
        for (const item of items) {
          const text = item.textContent || '';
          if (text.includes(name)) {
            item.setAttribute('data-found', 'true');
            return { found: true, text: text.substring(0, 100) };
          }
        }
      }
      return { found: false, text: '' };
    }, targetName);

    if (found.found) {
      console.log(`✅ 找到 "${targetName}" 的会话`);
      console.log(`   内容: ${found.text}`);
      console.log(`   点击进入...`);
      
      await page.evaluate(() => {
        const el = document.querySelector('[data-found="true"]');
        if (el) el.click();
      });
      
      await sleep(3000);
    } else {
      console.log(`⚠️  未在列表中找到 "${targetName}"`);
      console.log('\n⏳ 请手动选择会话，脚本将等待...');
      await sleep(10000);
    }

    console.log('\n🔍 分析聊天界面...');
    await sleep(2000);

    const chatAnalysis = await page.evaluate(() => {
      const result = {
        inputs: [],
        buttons: [],
        editableElements: []
      };

      document.querySelectorAll('textarea').forEach((el, i) => {
        result.inputs.push({
          type: 'textarea',
          index: i,
          placeholder: el.placeholder,
          className: el.className?.substring(0, 50),
          visible: el.offsetParent !== null
        });
      });

      document.querySelectorAll('input[type="text"]').forEach((el, i) => {
        result.inputs.push({
          type: 'input-text',
          index: i,
          placeholder: el.placeholder,
          className: el.className?.substring(0, 50),
          visible: el.offsetParent !== null
        });
      });

      document.querySelectorAll('[contenteditable="true"]').forEach((el, i) => {
        result.editableElements.push({
          type: 'contenteditable',
          index: i,
          tag: el.tagName,
          className: el.className?.substring(0, 50),
          visible: el.offsetParent !== null,
          text: el.textContent?.substring(0, 30)
        });
      });

      document.querySelectorAll('button').forEach((el, i) => {
        const text = el.textContent?.trim();
        if (text?.includes('发送') || text?.includes('Send') || 
            el.className?.includes('send') || el.className?.includes('submit')) {
          result.buttons.push({
            index: i,
            text: text?.substring(0, 20),
            className: el.className?.substring(0, 50),
            visible: el.offsetParent !== null
          });
        }
      });

      return result;
    });

    console.log('\n📊 输入元素检测:');
    console.log('   Textarea:');
    chatAnalysis.inputs.filter(i => i.type === 'textarea').forEach(i => {
      console.log(`     [${i.index}] visible:${i.visible} placeholder:"${i.placeholder}" class:"${i.className}"`);
    });
    console.log('   Input[type=text]:');
    chatAnalysis.inputs.filter(i => i.type === 'input-text').forEach(i => {
      console.log(`     [${i.index}] visible:${i.visible} placeholder:"${i.placeholder}" class:"${i.className}"`);
    });

    console.log('\n📊 可编辑元素:');
    chatAnalysis.editableElements.forEach(e => {
      console.log(`   [${e.index}] <${e.tag}> visible:${e.visible} class:"${e.className}" text:"${e.text}"`);
    });

    console.log('\n📊 发送按钮:');
    chatAnalysis.buttons.forEach(b => {
      console.log(`   [${b.index}] text:"${b.text}" visible:${b.visible} class:"${b.className}"`);
    });

    let inputEl = null;
    let inputSelector = null;

    const visibleTextarea = chatAnalysis.inputs.find(i => i.type === 'textarea' && i.visible);
    if (visibleTextarea) {
      inputSelector = 'textarea';
      inputEl = await page.$('textarea');
      console.log(`\n✅ 使用 textarea 作为输入框`);
    }

    if (!inputEl) {
      const visibleEditable = chatAnalysis.editableElements.find(e => e.visible);
      if (visibleEditable) {
        inputSelector = '[contenteditable="true"]';
        inputEl = await page.$('[contenteditable="true"]');
        console.log(`\n✅ 使用 contenteditable 作为输入框`);
      }
    }

    if (!inputEl) {
      console.log('\n🔍 尝试通过evaluate直接操作...');
      
      const typed = await page.evaluate((msg) => {
        const textareas = document.querySelectorAll('textarea');
        for (const ta of textareas) {
          if (ta.offsetParent !== null) {
            ta.focus();
            ta.value = msg;
            ta.dispatchEvent(new Event('input', { bubbles: true }));
            ta.dispatchEvent(new Event('change', { bubbles: true }));
            return { success: true, value: ta.value };
          }
        }
        
        const editables = document.querySelectorAll('[contenteditable="true"]');
        for (const ed of editables) {
          if (ed.offsetParent !== null) {
            ed.focus();
            ed.textContent = msg;
            ed.dispatchEvent(new Event('input', { bubbles: true }));
            return { success: true, value: ed.textContent };
          }
        }
        
        return { success: false, value: null };
      }, message);

      if (typed.success) {
        console.log(`   ✅ 已输入消息: "${typed.value}"`);
      } else {
        console.error('❌ 无法找到可用的输入框');
        console.log('\n⏳ 请手动输入消息，脚本将等待发送...');
        await sleep(30000);
        return false;
      }
    } else {
      console.log(`\n⌨️  输入消息: "${message}"`);
      await inputEl.click();
      await sleep(300);
      await inputEl.fill(message);
      await sleep(500);
    }

    console.log('\n📤 尝试发送消息...');

    const sendResult = await page.evaluate(() => {
      const buttons = document.querySelectorAll('button');
      for (const btn of buttons) {
        const text = btn.textContent?.trim();
        if (text?.includes('发送') || text?.includes('Send')) {
          btn.click();
          return { clicked: true, buttonText: text };
        }
      }
      
      const sendButtons = document.querySelectorAll('[class*="send"]');
      for (const btn of sendButtons) {
        if (btn.tagName === 'BUTTON' || btn.tagName === 'DIV') {
          btn.click();
          return { clicked: true, buttonText: btn.className?.substring(0, 30) };
        }
      }
      
      return { clicked: false, buttonText: null };
    });

    if (sendResult.clicked) {
      console.log(`   ✅ 已点击发送按钮: "${sendResult.buttonText}"`);
    } else {
      console.log('   未找到发送按钮，尝试按Enter键...');
      await page.keyboard.press('Enter');
    }

    await sleep(2000);

    console.log('\n📡 API拦截结果:');
    if (apiData.length > 0) {
      const sendApi = apiData.find(a => a.url.includes('send'));
      if (sendApi) {
        console.log(`   ✅ 捕获到发送API: ${sendApi.url.split('/').slice(-2).join('/')}`);
        console.log(`   状态: ${sendApi.status}`);
        if (sendApi.status === 200) {
          console.log('\n✅ 消息发送成功!');
        } else {
          console.log('\n⚠️  发送可能失败，请检查响应');
        }
      }
    } else {
      console.log('   未捕获到发送API，请在浏览器确认发送状态');
    }

    console.log('\n⏳ 浏览器将保持打开15秒，请确认发送结果...');
    await sleep(15000);

    const outputData = {
      timestamp: new Date().toISOString(),
      target: targetName,
      message: message,
      chatAnalysis: chatAnalysis,
      apiData: apiData
    };

    if (!existsSync(OUTPUT_PATH)) {
      mkdirSync(OUTPUT_PATH, { recursive: true });
    }
    const outputFile = join(OUTPUT_PATH, `send_message_${Date.now()}.json`);
    writeFileSync(outputFile, JSON.stringify(outputData, null, 2));
    console.log(`\n💾 日志已保存: ${outputFile}`);

    return true;
  } catch (error) {
    console.error('❌ 测试失败:', error.message);
    console.error(error.stack);
    return false;
  } finally {
    await browser.close();
  }
}

const targetUser = process.argv[2] || '蓝熙';
const messageContent = process.argv[3] || '你好';

sendMessage(targetUser, messageContent).then(success => {
  process.exit(success ? 0 : 1);
});