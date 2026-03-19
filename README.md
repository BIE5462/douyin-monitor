# 抖音私信监控测试程序

## 测试步骤

### 1. 测试登录和Cookie保存

```bash
npm run test:login
```

- 自动打开浏览器访问抖音创作者中心
- 等待扫码登录(最长5分钟)
- 登录成功后自动保存Cookie到 `data/cookies/douyin-cookies.json`

### 2. 测试会话和页面获取

```bash
npm run test:session
```

- 加载已保存的Cookie
- 访问私信页面验证登录态
- 捕获API请求和页面元素

## 输出说明

| 输出项 | 说明 |
|--------|------|
| Cookie统计 | 关键Cookie获取情况 |
| 登录态检测 | 是否需要重新登录 |
| API请求捕获 | 拦截到的私信相关API |
| 页面元素检测 | 私信列表相关DOM元素 |

## 常见问题

**Q: 登录后Cookie保存失败?**
A: 检查 `data/cookies` 目录是否有写入权限

**Q: 会话测试显示登录态过期?**
A: 重新运行 `npm run test:login` 获取新Cookie

**Q: 捕获不到API请求?**
A: 页面加载较慢，可在浏览器中手动操作触发请求