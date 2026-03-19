import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type BrowserContext, type Page } from 'playwright';
import { DOUYIN_URLS, INPUT_SELECTORS, SEND_SELECTORS } from '@shared/constants';
import type { SessionSnapshot } from '@shared/types';

export interface DouyinClientOptions {
  profilePath: string;
  screenshotsPath: string;
  onLog?: (level: 'info' | 'warn' | 'error', message: string, payload?: unknown) => void;
}

function ensureDir(path: string) {
  mkdirSync(path, { recursive: true });
}

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export class DouyinClient {
  private context: BrowserContext | null = null;
  private page: Page | null = null;

  constructor(private readonly options: DouyinClientOptions) {}

  private log(level: 'info' | 'warn' | 'error', message: string, payload?: unknown) {
    this.options.onLog?.(level, message, payload);
  }

  private async ensurePage() {
    if (this.context && this.page && !this.page.isClosed()) {
      return this.page;
    }

    ensureDir(this.options.profilePath);
    this.context = await chromium.launchPersistentContext(this.options.profilePath, {
      headless: false,
      channel: 'chrome',
      viewport: { width: 1480, height: 920 },
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      args: ['--disable-blink-features=AutomationControlled', '--disable-features=IsolateOrigins,site-per-process']
    });

    this.page = this.context.pages()[0] ?? (await this.context.newPage());
    return this.page;
  }

  async login(): Promise<{ displayName: string | null }> {
    const page = await this.ensurePage();
    await page.goto(DOUYIN_URLS.login, { waitUntil: 'networkidle', timeout: 30000 });
    this.log('info', '已打开抖音创作者中心登录页，请扫码登录');
    await page.waitForURL(/creator-micro/, { timeout: 300000 });
    await sleep(3000);

    const displayName = await page.evaluate(() => {
      const titleName = document.querySelector('[class*="name"]');
      return titleName?.textContent?.trim() || null;
    });

    return { displayName };
  }

  async isSessionValid(): Promise<boolean> {
    const page = await this.ensurePage();
    await page.goto(DOUYIN_URLS.chat, { waitUntil: 'networkidle', timeout: 30000 });
    return !page.url().includes('login');
  }

  async captureSessions(): Promise<SessionSnapshot[]> {
    const page = await this.ensurePage();
    await page.goto(DOUYIN_URLS.chat, { waitUntil: 'networkidle', timeout: 30000 });
    if (page.url().includes('login')) {
      throw new Error('账号登录态已失效');
    }

    await sleep(4000);

    return page.evaluate(() => {
      const sessions: SessionSnapshot[] = [];
      const items = Array.from(document.querySelectorAll('[class*="item"], [class*="session"], [class*="chat"]'));

      for (const item of items) {
        const text = (item.textContent || '').replace(/\s+/g, ' ').trim();
        if (!text || text.length < 2) {
          continue;
        }

        const timeMatch = text.match(/(\d{1,2}:\d{2}|昨天|刚刚|前天|\d{2}-\d{2})/);
        const timeText = timeMatch?.[1] || '';
        const normalized = text
          .replace(/置顶|已读|删除|取消置顶/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();

        const [nickname, ...rest] = normalized.split(' ');
        const previewText = rest.join(' ').trim().slice(0, 80);
        if (!nickname || !previewText) {
          continue;
        }

        sessions.push({
          conversationKey: nickname,
          targetNickname: nickname,
          previewText,
          timeText,
          rawText: text.slice(0, 200)
        });
      }

      const unique = new Map<string, SessionSnapshot>();
      sessions.forEach(session => {
        const key = `${session.targetNickname}:${session.previewText}`;
        if (!unique.has(key)) {
          unique.set(key, session);
        }
      });

      return [...unique.values()].slice(0, 50);
    });
  }

  async sendMessage(targetNickname: string, content: string): Promise<{ ok: boolean; detail: string }> {
    const page = await this.ensurePage();
    await page.goto(DOUYIN_URLS.chat, { waitUntil: 'networkidle', timeout: 30000 });
    if (page.url().includes('login')) {
      throw new Error('账号登录态已失效');
    }

    await sleep(3000);
    const clicked = await this.clickConversation(page, targetNickname);
    if (!clicked) {
      await this.captureScreenshot('send_conversation_not_found');
      return { ok: false, detail: `未找到会话: ${targetNickname}` };
    }

    const filled = await page.evaluate(
      ({ selectors, text }) => {
        const isVisible = (element: Element) => {
          if (!(element instanceof HTMLElement)) {
            return false;
          }
          const rect = element.getBoundingClientRect();
          const style = window.getComputedStyle(element);
          return rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden';
        };

        const candidates = selectors.flatMap(selector => Array.from(document.querySelectorAll(selector))).filter(isVisible);

        for (const candidate of candidates) {
          if (candidate instanceof HTMLTextAreaElement || candidate instanceof HTMLInputElement) {
            candidate.focus();
            candidate.value = text;
            candidate.dispatchEvent(new Event('input', { bubbles: true }));
            candidate.dispatchEvent(new Event('change', { bubbles: true }));
            return true;
          }

          if (
            candidate instanceof HTMLElement &&
            (candidate.isContentEditable ||
              candidate.getAttribute('role') === 'textbox' ||
              candidate.getAttribute('data-slate-editor') === 'true')
          ) {
            candidate.focus();
            candidate.textContent = text;
            candidate.dispatchEvent(new Event('input', { bubbles: true }));
            candidate.dispatchEvent(new Event('change', { bubbles: true }));
            return true;
          }
        }

        return false;
      },
      { selectors: [...INPUT_SELECTORS], text: content }
    );

    if (!filled) {
      await this.captureScreenshot('send_input_not_found');
      return { ok: false, detail: '未识别到输入框' };
    }

    await sleep(400);

    const sent = await page.evaluate(selectors => {
      const isVisible = (element: Element) => {
        if (!(element instanceof HTMLElement)) {
          return false;
        }
        const rect = element.getBoundingClientRect();
        const style = window.getComputedStyle(element);
        return rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden';
      };

      const buttons = selectors.flatMap(selector => Array.from(document.querySelectorAll(selector))).filter(isVisible);
      const best = buttons
        .map(button => ({
          button,
          score: Number(`${button.textContent || ''} ${button.getAttribute('aria-label') || ''} ${String((button as HTMLElement).className || '')}`.includes('发送'))
        }))
        .sort((left, right) => right.score - left.score)[0];

      if (!best) {
        return false;
      }

      (best.button as HTMLElement).click();
      return true;
    }, [...SEND_SELECTORS]);

    if (!sent) {
      await page.keyboard.press('Enter');
    }

    await sleep(2000);
    await this.captureScreenshot('send_after');
    return { ok: true, detail: '发送命令已执行，请以聊天窗口为准' };
  }

  async captureScreenshot(prefix: string) {
    if (!this.page) {
      return null;
    }

    ensureDir(this.options.screenshotsPath);
    const output = join(this.options.screenshotsPath, `${prefix}_${Date.now()}.png`);
    await this.page.screenshot({ path: output, fullPage: true });
    return output;
  }

  async close() {
    await this.context?.close();
    this.context = null;
    this.page = null;
  }

  private async clickConversation(page: Page, targetNickname: string) {
    const exact = page.getByText(targetNickname, { exact: true });
    const exactCount = await exact.count();
    for (let index = 0; index < exactCount; index += 1) {
      const current = exact.nth(index);
      if (await current.isVisible().catch(() => false)) {
        await current.click({ timeout: 5000 });
        await sleep(2000);
        return true;
      }
    }

    const fuzzy = page.getByText(targetNickname);
    const fuzzyCount = await fuzzy.count();
    for (let index = 0; index < fuzzyCount; index += 1) {
      const current = fuzzy.nth(index);
      if (await current.isVisible().catch(() => false)) {
        await current.click({ timeout: 5000 });
        await sleep(2000);
        return true;
      }
    }

    return false;
  }
}
