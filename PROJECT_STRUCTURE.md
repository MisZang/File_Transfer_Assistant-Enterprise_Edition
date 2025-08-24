# 文件传输助手项目结构

## 项目概述
一个类似微信文件传输助手的网页应用，支持无需登录的文件上传下载，文件24小时自动清理，响应式设计适配移动端和桌面端。

## 技术栈
- **前端**: HTML5, CSS3, JavaScript (原生)
- **后端**: Node.js + Express.js
- **文件存储**: 本地文件系统
- **部署环境**: Ubuntu 24.04 LTS

## 项目目录结构

```
file-transfer-assistant/
├── PROJECT_STRUCTURE.md          # 项目结构说明文档
├── README.md                      # 项目主文档
├── package.json                   # Node.js依赖配置
├── deploy.sh                      # 一键部署脚本
├── server.js                      # 后端主服务文件
├── config/
│   └── config.js                  # 服务器配置文件
├── public/                        # 前端静态资源目录
│   ├── index.html                 # 主页面
│   ├── css/
│   │   └── style.css              # 样式文件
│   ├── js/
│   │   └── app.js                 # 前端逻辑
│   └── assets/
│       └── icons/                 # 图标资源
├── uploads/                       # 文件上传存储目录
├── routes/
│   ├── upload.js                  # 文件上传路由
│   ├── download.js                # 文件下载路由
│   └── files.js                   # 文件列表路由
├── middleware/
│   └── fileCleanup.js             # 文件自动清理中间件
├── utils/
│   ├── fileManager.js             # 文件管理工具
│   └── logger.js                  # 日志工具
├── api-docs/
│   └── README.md                  # API接口文档
├── docs/
│   ├── DEPLOYMENT.md              # 部署文档
│   └── TESTING.md                 # 测试文档
└── logs/                          # 日志文件目录
```

## 核心文件功能说明

### 前端文件
- **public/index.html**: 主页面，包含文件上传区域、文件列表展示、响应式布局
- **public/css/style.css**: 苹果风格的样式设计，响应式布局适配
- **public/js/app.js**: 前端交互逻辑，文件上传、下载、列表获取

### 后端文件
- **server.js**: Express服务器主入口，路由配置、中间件设置
- **config/config.js**: 服务器端口、文件存储路径、清理时间等配置
- **routes/**: API路由模块，分别处理上传、下载、文件列表功能
- **middleware/fileCleanup.js**: 定时清理24小时前的文件
- **utils/fileManager.js**: 文件操作工具函数

### 部署相关
- **deploy.sh**: Ubuntu 24.04 LTS一键部署脚本，包含环境配置和依赖安装
- **docs/DEPLOYMENT.md**: 详细部署说明文档
- **package.json**: Node.js项目配置和依赖管理

## 开发规范
1. 所有文件顶部需添加功能说明注释
2. 遵循"先定义接口，再实现功能"的开发流程
3. 实时更新README.md的更新日志
4. 严格按照响应式设计规范适配移动端和桌面端

## 部署要求
- 适配Ubuntu 24.04 LTS轻量云服务器
- 支持一键部署，包含所有环境依赖
- 优化服务器资源使用和文件存储管理
- 提供完整的部署和测试文档