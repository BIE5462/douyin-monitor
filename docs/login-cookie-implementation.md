# 抖音登录与Cookie持久化实现文档

## 一、技术方案概述

使用 Playwright 浏览器自动化工具实现抖音创作者中心的登录和Cookie持久化，核心思路：

1. **首次登录**：打开浏览器 → 用户扫码 → 登录成功后保存Cookie
2. **后续访问**：加载已保存的Cookie → 注入浏览器上下文 → 验证登录态

---

## 二、核心实现

### 2.1 浏览器启动配置

```javascript
import { chromium } from 'playwright';

const browser = await chromium.launch({
  headless: false,  // 非无头模式，便于扫码
  args: [
    '--disable-blink-features=AutomationControlled',  // 隐藏自动化标识
    '--disable-features=IsolateOrigins,site-per-process'
  ]
});

const context = await browser.newContext({
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36...',
  viewport: { width: 1280, height: 720 }
});
```

### 2.2 登录流程实现

```javascript
const page = await context.newPage();

// 访问登录页
await page.goto('https://creator.douyin.com/', { waitUntil: 'networkidle' });

// 等待登录成功(页面跳转到主页)
await page.waitForURL('**/creator-micro/home**', { timeout: 300000 });

// 获取并保存Cookie
const cookies = await context.cookies();
writeFileSync(COOKIE_PATH, JSON.stringify(cookies, null, 2));
```

### 2.3 Cookie加载与验证

```javascript
// 加载已保存的Cookie
const savedCookies = JSON.parse(readFileSync(COOKIE_PATH, 'utf-8'));

// 注入到浏览器上下文
await context.addCookies(savedCookies);

// 访问私信页面验证登录态
await page.goto('https://creator.douyin.com/creator-micro/data/following/chat');

// 检测是否跳转到登录页
const currentUrl = page.url();
if (currentUrl.includes('login')) {
  // Cookie已过期，需重新登录
}
```

---

## 三、关键Cookie说明

| Cookie名称 | 用途 | 重要性 |
|------------|------|--------|
| `sessionid` | 会话标识 | ⭐⭐⭐⭐⭐ |
| `sessionid_ss` | 安全会话标识 | ⭐⭐⭐⭐⭐ |
| `passport_csrf_token` | CSRF防护 | ⭐⭐⭐⭐ |
| `ttwid` | 设备标识 | ⭐⭐⭐⭐ |
| `sid_guard` | 会话守护 | ⭐⭐⭐⭐ |
| `uid_tt` | 用户ID | ⭐⭐⭐ |

---

## 四、项目结构

```
douyin-monitor/
├── package.json              # 项目配置
├── src/
│   ├── test-login.js         # 登录测试脚本
│   └── test-session.js       # 会话验证脚本
├── data/
│   └── cookies/
│       └── douyin-cookies.json  # Cookie存储文件
└── logs/                     # 日志目录
```

---

## 五、使用方法

### 5.1 安装依赖

```bash
cd douyin-monitor
npm install
npx playwright install chromium
```

### 5.2 执行登录

```bash
npm run test:login
```

执行流程：
1. 打开浏览器访问抖音创作者中心
2. 显示二维码等待扫码(最长5分钟)
3. 登录成功后自动保存Cookie
4. 输出关键Cookie获取状态

### 5.3 验证会话

```bash
npm run test:session
```

执行流程：
1. 加载已保存的Cookie
2. 注入浏览器上下文
3. 访问私信页面
4. 检测登录态是否有效
5. 捕获API请求和页面元素

---

## 六、关键代码片段

### 6.1 Cookie保存函数

```javascript
import { writeFileSync, mkdirSync, existsSync } from 'fs';
import { dirname } from 'path';

async function saveCookies(cookies, filePath) {
  const dir = dirname(filePath);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  writeFileSync(filePath, JSON.stringify(cookies, null, 2));
}
```

### 6.2 Cookie加载函数

```javascript
import { readFileSync, existsSync } from 'fs';

async function loadCookies(filePath) {
  if (!existsSync(filePath)) {
    return null;
  }
  const content = readFileSync(filePath, 'utf-8');
  return JSON.parse(content);
}
```

### 6.3 登录态检测

```javascript
async function checkLoginStatus(page) {
  const currentUrl = page.url();
  
  // 检测是否跳转到登录页
  if (currentUrl.includes('login')) {
    return { valid: false, reason: 'redirected_to_login' };
  }
  
  // 检测用户信息元素
  const userInfo = await page.evaluate(() => {
    const avatarEl = document.querySelector('[class*="avatar"] img');
    const nameEl = document.querySelector('[class*="user"] [class*="name"]');
    return {
      hasAvatar: !!avatarEl,
      userName: nameEl?.textContent?.trim() || null
    };
  });
  
  return { 
    valid: userInfo.hasAvatar || !!userInfo.userName,
    userInfo 
  };
}
```

---

## 七、注意事项

| 问题 | 解决方案 |
|------|----------|
| Cookie过期 | 重新运行登录脚本获取新Cookie |
| 滑块验证 | 人工在浏览器中完成验证 |
| 登录态失效 | 检测跳转URL，触发重新登录流程 |
| 反爬检测 | 使用真实UA，禁用自动化标识 |

---

## 八、后续扩展

基于当前登录实现，可扩展：

- [ ] 定时刷新Cookie
- [ ] 多账号Cookie管理
- [ ] 登录态监控告警
- [ ] Cookie有效期检测
- [ ] 自动化私信采集

---

## 九、测试结果

✅ 登录流程：成功  
✅ Cookie保存：成功  
✅ Cookie加载：成功  
✅ 登录态验证：成功  
✅ 页面访问：成功

---

*文档更新时间：2026-03-19*