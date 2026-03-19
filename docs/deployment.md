# 部署与启动调试指南

本文档详细介绍抖音私信自动回复客户端的开发环境搭建、启动调试、打包分发流程。

---

## 目录

| 章节 | 说明 |
|------|------|
| [环境要求](#环境要求) | 开发环境依赖 |
| [安装配置](#安装配置) | 项目初始化步骤 |
| [启动调试](#启动调试) | 开发模式运行与调试 |
| [打包分发](#打包分发) | 构建安装包流程 |
| [常见问题](#常见问题) | 问题排查与解决 |

---

## 环境要求

### 必需软件

| 软件 | 版本要求 | 说明 |
|------|----------|------|
| Node.js | >= 18.0.0 | 推荐 LTS 版本 |
| npm | >= 9.0.0 | 随 Node.js 安装 |
| Git | 最新版 | 版本控制 |

### 系统要求

| 项目 | 要求 |
|------|------|
| 操作系统 | Windows 10/11 (64位) |
| 内存 | >= 8GB |
| 磁盘空间 | >= 5GB (含 Playwright 浏览器) |

---

## 安装配置

### 1. 克隆项目

```bash
git clone <repository-url>
cd douyin-monitor
```

### 2. 安装依赖

```bash
npm install
```

> 国内用户可配置 npm 镜像加速：
> ```bash
> npm config set registry https://registry.npmmirror.com
> ```

### 3. 安装 Playwright 浏览器

```bash
npm run install:browsers
```

此命令会从国内镜像下载 Chromium 浏览器，用于抖音私信监控。

### 4. 验证安装

```bash
npm run typecheck
```

无报错则表示环境配置成功。

---

## 启动调试

### 开发模式启动

```bash
npm run dev
```

启动后：
- Electron 窗口自动打开
- 支持 Hot Reload (修改代码自动刷新)
- 开发者工具自动开启

### 开发调试技巧

#### 1. 主进程调试

在 `electron.vite.config.ts` 中配置调试端口，或使用 VS Code 调试：

```json
// .vscode/launch.json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Debug Main Process",
      "type": "node",
      "request": "launch",
      "cwd": "${workspaceFolder}",
      "runtimeExecutable": "${workspaceFolder}/node_modules/.bin/electron-vite",
      "args": ["--sourcemap"],
      "outFiles": ["${workspaceFolder}/out/**/*.js"]
    }
  ]
}
```

#### 2. 渲染进程调试

- 开发模式下按 `F12` 或 `Ctrl+Shift+I` 打开 DevTools
- 使用 React DevTools 扩展调试 UI 组件

#### 3. 日志查看

应用日志存储在以下位置：

| 类型 | 路径 |
|------|------|
| 应用日志 | `logs/` 目录 |
| Electron 日志 | `%USERPROFILE%/AppData/Roaming/Douyin Auto Reply/logs/` |

#### 4. 数据库查看

项目使用 SQLite (sql.js)，数据库文件位于：

```
data/douyin-auto-reply.db
```

可用 DB Browser for SQLite 等工具查看。

### 类型检查

```bash
npm run typecheck
```

### 代码检查

```bash
npm run lint
```

---

## 打包分发

### 完整打包

生成 Windows 安装程序：

```bash
npm run build
```

输出位置：`release/` 目录

### 测试打包（不生成安装包）

快速验证打包结果：

```bash
npm run build:dir
```

输出位置：`release/win-unpacked/` 目录

### 打包配置说明

打包配置位于 `package.json` 的 `build` 字段：

| 配置项 | 值 | 说明 |
|--------|-----|------|
| appId | com.douyin.auto.reply.client | 应用唯一标识 |
| productName | Douyin Auto Reply | 应用名称 |
| directories.output | release | 输出目录 |
| nsis.oneClick | false | 非一键安装 |
| nsis.allowToChangeInstallationDirectory | true | 允许选择安装目录 |

### 打包产物

| 文件 | 说明 |
|------|------|
| `Douyin Auto Reply Setup {version}.exe` | 安装程序 |
| `win-unpacked/` | 解压版程序目录 |

### 预览打包结果

```bash
npm run preview
```

---

## 发布流程

### 1. 版本更新

修改 `package.json` 中的 `version` 字段：

```json
{
  "version": "1.0.1"
}
```

### 2. 执行打包

```bash
npm run build
```

### 3. 测试安装包

- 在干净的 Windows 环境测试安装
- 验证所有功能正常

### 4. 分发

将 `release/` 目录中的安装程序分发给用户。

---

## 项目结构

```
douyin-monitor/
├── src/
│   ├── main/          # Electron 主进程
│   ├── preload/       # 预加载脚本
│   ├── renderer/      # React 渲染进程 (UI)
│   ├── core/          # 核心业务逻辑
│   │   ├── db/        # 数据库 Schema
│   │   ├── douyin/    # 抖音客户端
│   │   ├── llm/       # LLM 客户端
│   │   ├── rules/     # 规则引擎
│   │   └── templates/ # 模板渲染
│   ├── workers/       # Worker 线程
│   └── shared/        # 共享类型和常量
├── data/              # 数据存储 (Cookie、数据库)
├── logs/              # 应用日志
├── out/               # 编译输出
├── release/           # 打包输出
└── docs/              # 文档
```

---

## 常见问题

### 依赖安装失败

**问题**: `npm install` 报错

**解决**:
```bash
# 清除缓存
npm cache clean --force

# 删除 node_modules 重新安装
rm -rf node_modules package-lock.json
npm install
```

### Playwright 浏览器安装失败

**问题**: `npm run install:browsers` 超时

**解决**: 手动指定镜像
```bash
set PLAYWRIGHT_DOWNLOAD_HOST=https://npmmirror.com/mirrors/playwright/
npx playwright install chromium
```

### 打包失败：找不到模块

**问题**: `electron-builder` 报模块找不到

**解决**: 确保先执行 `npm run typecheck` 和编译
```bash
npm run typecheck
npx electron-vite build
```

### 开发模式白屏

**问题**: 启动后窗口白屏

**解决**:
1. 打开 DevTools 查看控制台错误
2. 检查 `src/renderer/` 代码是否有语法错误
3. 执行 `npm run typecheck` 排查类型错误

### 打包后运行报错

**问题**: 安装包运行后闪退

**解决**:
1. 查看日志文件：`%APPDATA%/Douyin Auto Reply/logs/`
2. 检查是否有资源文件未正确打包
3. 确认 `asarUnpack` 配置正确

### Cookie 登录态过期

**问题**: 提示需要重新登录

**解决**:
```bash
# 删除旧 Cookie，重新登录
rm data/cookies/douyin-cookies.json
```

---

## 附录

### 可用脚本汇总

| 脚本 | 说明 |
|------|------|
| `npm run dev` | 启动开发模式 |
| `npm run build` | 完整打包 (含安装程序) |
| `npm run build:dir` | 测试打包 (仅编译) |
| `npm run preview` | 预览打包结果 |
| `npm run typecheck` | TypeScript 类型检查 |
| `npm run lint` | ESLint 代码检查 |
| `npm run install:browsers` | 安装 Playwright 浏览器 |

### 环境变量

| 变量 | 说明 |
|------|------|
| `ELECTRON_MIRROR` | Electron 下载镜像 |
| `PLAYWRIGHT_DOWNLOAD_HOST` | Playwright 下载镜像 |

---

## 技术栈

| 类别 | 技术 |
|------|------|
| 框架 | Electron 35 |
| 构建工具 | electron-vite |
| 打包工具 | electron-builder |
| 前端框架 | React 18 |
| 语言 | TypeScript 5 |
| 样式 | Tailwind CSS |
| 状态管理 | Zustand |
| 浏览器自动化 | Playwright |
| 数据库 | SQLite (sql.js) |