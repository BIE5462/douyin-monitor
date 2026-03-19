# 任务完成后的检查
- 若改动了自动化脚本，优先运行对应的 `npm` 脚本做一次真实浏览器验证。
- 关注 `data/messages/` 下新增的 JSON 日志和截图，确认页面行为与预期一致。
- 若发送或抓取依赖登录态，确认 `data/cookies/douyin-cookies.json` 仍然有效；如失效，先运行 `npm run test:login`。