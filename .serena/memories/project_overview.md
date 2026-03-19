# douyin-monitor 项目概览
- 目的: 使用 Playwright 驱动抖音创作者中心私信页面，完成登录、会话检测、消息抓取和私信发送等测试。
- 技术栈: Node.js + ESM JavaScript，浏览器自动化依赖 Playwright。
- 目录结构:
  - `src/`: 主要脚本，当前包含 `test-login.js`、`test-session.js`、`fetch-messages.js`、`send-message.js`、`test-send-message.js`
  - `data/cookies/`: 登录后保存的 Cookie 文件
  - `data/messages/`: 抓取消息、发送日志和调试截图
  - `docs/`、`logs/`: 辅助文档和日志目录
- 运行方式: 主要通过 `package.json` scripts 直接运行单文件脚本。