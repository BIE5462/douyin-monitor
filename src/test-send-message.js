import { chromium } from 'playwright';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const COOKIE_PATH = join(__dirname, '../data/cookies/douyin-cookies.json');
const OUTPUT_PATH = join(__dirname, '../data/messages');
const CHAT_URL = 'https://creator.douyin.com/creator-micro/data/following/chat';
const TARGET_USER = '蓝熙';
const MESSAGE_CONTENT = '你好';

const INPUT_SELECTORS = [
  'textarea',
  'input[type="text"]',
  'input:not([type])',
  '[contenteditable="true"]',
  '[role="textbox"]',
  '[data-slate-editor="true"]'
];

const SEND_SELECTORS = [
  'button',
  '[role="button"]',
  '[class*="send"]',
  '[aria-label*="发送"]',
  '[title*="发送"]'
];

function ensureOutputDir() {
  if (!existsSync(OUTPUT_PATH)) {
    mkdirSync(OUTPUT_PATH, { recursive: true });
  }
}

function loadCookies() {
  if (!existsSync(COOKIE_PATH)) {
    return null;
  }

  return JSON.parse(readFileSync(COOKIE_PATH, 'utf-8'));
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function saveScreenshot(page, prefix) {
  ensureOutputDir();
  const screenshotPath = join(OUTPUT_PATH, `${prefix}_${Date.now()}.png`);
  await page.screenshot({ path: screenshotPath, fullPage: true });
  console.log(`📸 调试截图已保存: ${screenshotPath}`);
  return screenshotPath;
}

async function clickConversation(page, targetName) {
  console.log(`\n🔍 查找用户 "${targetName}" 的会话...`);

  const exactLocator = page.getByText(targetName, { exact: true });
  const exactCount = await exactLocator.count();
  for (let index = 0; index < exactCount; index += 1) {
    const candidate = exactLocator.nth(index);
    if (await candidate.isVisible().catch(() => false)) {
      await candidate.click({ timeout: 5000 });
      console.log(`✅ 通过精确文本匹配点击会话，第 ${index + 1} 个候选`);
      await sleep(3000);
      return true;
    }
  }

  const fuzzyLocator = page.getByText(targetName);
  const fuzzyCount = await fuzzyLocator.count();
  for (let index = 0; index < fuzzyCount; index += 1) {
    const candidate = fuzzyLocator.nth(index);
    if (await candidate.isVisible().catch(() => false)) {
      await candidate.click({ timeout: 5000 });
      console.log(`✅ 通过模糊文本匹配点击会话，第 ${index + 1} 个候选`);
      await sleep(3000);
      return true;
    }
  }

  const domClickResult = await page.evaluate(name => {
    const isVisible = element => {
      if (!(element instanceof HTMLElement)) {
        return false;
      }

      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      return rect.width > 0 &&
        rect.height > 0 &&
        style.display !== 'none' &&
        style.visibility !== 'hidden';
    };

    const candidates = Array.from(document.querySelectorAll('*'))
      .filter(isVisible)
      .filter(element => {
        const text = (element.textContent || '').trim();
        return text === name || (text.includes(name) && text.length <= 80);
      })
      .sort((left, right) => left.textContent.length - right.textContent.length);

    for (const element of candidates) {
      let clickable = element;
      while (clickable && clickable !== document.body) {
        if (clickable instanceof HTMLElement) {
          clickable.click();
          return {
            clicked: true,
            tagName: clickable.tagName,
            text: (element.textContent || '').trim().slice(0, 80),
            className: String(clickable.className || '').slice(0, 120)
          };
        }
        clickable = clickable.parentElement;
      }
    }

    return { clicked: false, candidates: candidates.length };
  }, targetName);

  if (domClickResult.clicked) {
    console.log(`✅ 通过 DOM 回退点击会话: <${domClickResult.tagName}> ${domClickResult.text}`);
    await sleep(3000);
    return true;
  }

  console.log(`⚠️ 未自动找到 "${targetName}" 会话，等待 10 秒人工确认...`);
  await sleep(10000);
  return false;
}

async function inspectContext(context, label) {
  return context.evaluate(({ inputSelectors, sendSelectors, labelName }) => {
    const isVisible = element => {
      if (!(element instanceof HTMLElement)) {
        return false;
      }

      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      return rect.width > 0 &&
        rect.height > 0 &&
        style.display !== 'none' &&
        style.visibility !== 'hidden';
    };

    const describe = element => ({
      tag: element.tagName,
      className: String(element.className || '').slice(0, 120),
      placeholder: element.getAttribute('placeholder') || '',
      role: element.getAttribute('role') || '',
      text: (element.textContent || '').trim().slice(0, 40)
    });

    const collectElements = (root, selectors, results = [], visited = new Set()) => {
      if (!root?.querySelectorAll) {
        return results;
      }

      for (const selector of selectors) {
        for (const element of root.querySelectorAll(selector)) {
          if (!visited.has(element)) {
            visited.add(element);
            results.push(element);
          }
        }
      }

      for (const element of root.querySelectorAll('*')) {
        if (element.shadowRoot) {
          collectElements(element.shadowRoot, selectors, results, visited);
        }
      }

      return results;
    };

    const inputCandidates = collectElements(document, inputSelectors)
      .filter(isVisible)
      .map(describe)
      .slice(0, 10);

    const sendCandidates = collectElements(document, sendSelectors)
      .filter(isVisible)
      .map(describe)
      .slice(0, 10);

    return {
      label: labelName,
      href: location.href,
      title: document.title,
      inputCandidates,
      sendCandidates,
      textSample: (document.body?.innerText || '').replace(/\s+/g, ' ').slice(0, 120)
    };
  }, {
    inputSelectors: INPUT_SELECTORS,
    sendSelectors: SEND_SELECTORS,
    labelName: label
  });
}

async function fillMessageInContext(context, message) {
  return context.evaluate(({ inputSelectors, text }) => {
    const isVisible = element => {
      if (!(element instanceof HTMLElement)) {
        return false;
      }

      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      return rect.width > 0 &&
        rect.height > 0 &&
        style.display !== 'none' &&
        style.visibility !== 'hidden';
    };

    const collectElements = (root, selectors, results = [], visited = new Set()) => {
      if (!root?.querySelectorAll) {
        return results;
      }

      for (const selector of selectors) {
        for (const element of root.querySelectorAll(selector)) {
          if (!visited.has(element)) {
            visited.add(element);
            results.push(element);
          }
        }
      }

      for (const element of root.querySelectorAll('*')) {
        if (element.shadowRoot) {
          collectElements(element.shadowRoot, selectors, results, visited);
        }
      }

      return results;
    };

    const candidates = collectElements(document, inputSelectors).filter(isVisible);

    const dispatchInputEvents = element => {
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
      element.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'a' }));
      element.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'a' }));
    };

    const setEditableText = element => {
      element.focus();

      const selection = window.getSelection();
      if (selection) {
        const range = document.createRange();
        range.selectNodeContents(element);
        range.collapse(false);
        selection.removeAllRanges();
        selection.addRange(range);
      }

      if (typeof document.execCommand === 'function') {
        try {
          document.execCommand('insertText', false, text);
        } catch (error) {}
      }

      if (!(element.textContent || '').includes(text)) {
        element.textContent = text;
      }

      dispatchInputEvents(element);
      return element.textContent || '';
    };

    for (const element of candidates) {
      if (element instanceof HTMLTextAreaElement ||
          (element instanceof HTMLInputElement && element.type !== 'hidden')) {
        element.focus();
        element.value = '';
        dispatchInputEvents(element);
        element.value = text;
        dispatchInputEvents(element);
        return {
          success: true,
          tag: element.tagName,
          className: String(element.className || '').slice(0, 120),
          value: element.value
        };
      }

      if (element instanceof HTMLElement &&
          (element.isContentEditable ||
            element.getAttribute('contenteditable') === 'true' ||
            element.getAttribute('role') === 'textbox' ||
            element.hasAttribute('data-slate-editor'))) {
        return {
          success: true,
          tag: element.tagName,
          className: String(element.className || '').slice(0, 120),
          value: setEditableText(element)
        };
      }
    }

    return {
      success: false,
      inspected: candidates.length
    };
  }, {
    inputSelectors: INPUT_SELECTORS,
    text: message
  });
}

async function clickSendButton(context) {
  return context.evaluate(selectors => {
    const isVisible = element => {
      if (!(element instanceof HTMLElement)) {
        return false;
      }

      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      return rect.width > 0 &&
        rect.height > 0 &&
        style.display !== 'none' &&
        style.visibility !== 'hidden';
    };

    const collectElements = (root, querySelectors, results = [], visited = new Set()) => {
      if (!root?.querySelectorAll) {
        return results;
      }

      for (const selector of querySelectors) {
        for (const element of root.querySelectorAll(selector)) {
          if (!visited.has(element)) {
            visited.add(element);
            results.push(element);
          }
        }
      }

      for (const element of root.querySelectorAll('*')) {
        if (element.shadowRoot) {
          collectElements(element.shadowRoot, querySelectors, results, visited);
        }
      }

      return results;
    };

    const candidates = collectElements(document, selectors)
      .filter(isVisible)
      .map(element => {
        const text = [
          element.textContent || '',
          element.getAttribute('aria-label') || '',
          element.getAttribute('title') || '',
          String(element.className || '')
        ].join(' ');

        let score = 0;
        if (text.includes('发送')) score += 10;
        if (text.includes('send')) score += 8;
        if (text.includes('提交')) score += 4;
        if (text.includes('消息')) score += 2;

        return { element, score, text: text.trim().slice(0, 80) };
      })
      .sort((left, right) => right.score - left.score);

    const best = candidates.find(candidate => candidate.score > 0);
    if (!best) {
      return { clicked: false, candidates: candidates.length };
    }

    best.element.click();
    return { clicked: true, text: best.text };
  }, SEND_SELECTORS);
}

async function run() {
  console.log('🚀 启动发送消息测试...\n');
  console.log(`📤 目标用户: ${TARGET_USER}`);
  console.log(`📝 消息内容: ${MESSAGE_CONTENT}\n`);

  const savedCookies = loadCookies();
  if (!savedCookies) {
    console.error('❌ 未找到 Cookie 文件，请先运行 npm run test:login');
    process.exit(1);
  }

  console.log(`✅ 加载 Cookie: ${savedCookies.length} 个\n`);
  ensureOutputDir();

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
  const apiLogs = [];

  page.on('response', async response => {
    const url = response.url();
    if (!url.includes('message') && !url.includes('send') && !url.includes('im')) {
      return;
    }

    apiLogs.push({
      url: url.split('?')[0],
      status: response.status()
    });

    console.log(`📡 捕获 API: ${url.split('?')[0]}`);
  });

  try {
    console.log('📍 访问私信页面...');
    await page.goto(CHAT_URL, { waitUntil: 'networkidle', timeout: 30000 });

    if (page.url().includes('login')) {
      throw new Error('会话已过期，请重新登录');
    }

    console.log('✅ 登录态有效\n');
    await sleep(5000);

    await clickConversation(page, TARGET_USER);
    await saveScreenshot(page, 'chat_before_send');

    console.log('\n🔍 检查主页面与 frame 中的输入控件...');
    const frames = [page.mainFrame(), ...page.frames().filter(frame => frame !== page.mainFrame())];
    const inspections = [];

    for (let index = 0; index < frames.length; index += 1) {
      const frame = frames[index];
      const inspection = await inspectContext(frame, index === 0 ? 'main-frame' : `frame-${index}`);
      inspections.push(inspection);
      console.log(`\n📊 ${inspection.label} (${inspection.href})`);
      console.log(`   标题: ${inspection.title}`);
      console.log(`   输入候选数: ${inspection.inputCandidates.length}`);
      console.log(`   发送候选数: ${inspection.sendCandidates.length}`);
      console.log(`   文本预览: ${inspection.textSample}`);
    }

    let fillResult = null;
    let activeFrame = null;

    for (const frame of frames) {
      const result = await fillMessageInContext(frame, MESSAGE_CONTENT);
      if (result.success) {
        fillResult = result;
        activeFrame = frame;
        break;
      }
    }

    if (!fillResult) {
      throw new Error('未找到可用输入框，无法自动填写消息');
    }

    console.log(`\n✅ 已写入输入框: <${fillResult.tag}> ${fillResult.className}`);
    console.log(`   当前值: ${fillResult.value}`);

    let sendClicked = false;
    for (const frame of [activeFrame, ...frames.filter(frame => frame !== activeFrame)]) {
      const result = await clickSendButton(frame);
      if (result.clicked) {
        sendClicked = true;
        console.log(`\n📤 已点击发送按钮: ${result.text}`);
        break;
      }
    }

    if (!sendClicked) {
      console.log('\n📤 未识别到发送按钮，尝试按 Enter 发送...');
      await page.keyboard.press('Enter');
    }

    await sleep(5000);
    await saveScreenshot(page, 'chat_after_send');

    const sendApis = apiLogs.filter(item => item.url.includes('send'));
    const outputFile = join(OUTPUT_PATH, `test_send_message_${Date.now()}.json`);
    writeFileSync(outputFile, JSON.stringify({
      timestamp: new Date().toISOString(),
      target: TARGET_USER,
      message: MESSAGE_CONTENT,
      fillResult,
      inspections,
      apiLogs
    }, null, 2));

    console.log(`\n💾 结果已保存: ${outputFile}`);

    if (sendApis.length > 0) {
      console.log('✅ 检测到发送相关 API，请检查聊天窗口确认消息已送出');
      return;
    }

    console.log('⚠️ 未捕获到发送 API，请结合截图人工确认发送结果');
  } catch (error) {
    console.error(`❌ 发送测试失败: ${error.message}`);
    await saveScreenshot(page, 'chat_send_failed').catch(() => {});
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
}

await run();
