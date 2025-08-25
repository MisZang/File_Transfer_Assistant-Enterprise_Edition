# 项目结构说明

本文档记录了文件传输助手项目的完整结构和各文件的功能说明。

## 📁 项目目录结构

```
file-transfer-assistant/
├── 📄 README.md                    # 项目主文档
├── 📄 GITHUB_README.md             # GitHub展示文档
├── 📄 PROJECT_STRUCTURE.md         # 项目结构说明（本文件）
├── 🚀 auto-deploy.sh               # 自动部署脚本
├── 🚀 deploy.sh                    # 通用部署脚本
├── 🚀 restart-server.sh            # 服务重启脚本
├── 📦 package.json                 # Node.js项目配置
├── ⚙️ server.js                    # 主服务器文件
├── 📄 .env.example                 # 环境变量示例
├── 📁 api-docs/                    # API文档目录
│   └── 📄 README.md                # API接口文档
├── 📁 config/                      # 配置文件目录
│   └── 📄 config.js                # 应用配置文件
├── 📁 logs/                        # 日志目录
│   ├── 📄 cleanup.log              # 清理任务日志
│   └── 📄 file-cleanup.log         # 文件清理日志
├── 📁 middleware/                  # 中间件目录
│   ├── 📄 cors.js                  # CORS中间件
│   ├── 📄 errorHandler.js          # 错误处理中间件
│   ├── 📄 logger.js                # 日志中间件
│   ├── 📄 rateLimit.js             # 速率限制中间件
│   └── 📄 security.js              # 安全中间件
├── 📁 public/                      # 静态资源目录
│   ├── 📄 index.html               # 主页面
│   ├── 📁 css/
│   │   └── 📄 style.css            # 样式文件
│   ├── 📁 js/
│   │   └── 📄 app.js               # 前端JavaScript
│   └── 📁 assets/                  # 静态资源
├── 📁 routes/                      # 路由目录
│   ├── 📄 download.js              # 文件下载路由
│   ├── 📄 files.js                 # 文件管理路由
│   ├── 📄 text.js                  # 文本传输路由
│   └── 📄 upload.js                # 文件上传路由
├── 📁 uploads/                     # 文件上传目录
├── 📁 utils/                       # 工具函数目录
│   ├── 📄 cleanup.js               # 清理工具
│   ├── 📄 fileUtils.js             # 文件工具
│   └── 📄 logger.js                # 日志工具
└── 📁 ssl/                         # SSL证书目录（可选）
```

## 📋 核心文件说明

### 🚀 部署脚本文件

#### `auto-deploy.sh`
- **功能**: 完整的自动部署脚本，从GitHub直接下载并部署
- **特点**: 
  - 支持一键部署，无需预先下载项目
  - 自动配置HTTPS和SSL证书
  - 优化静态资源加载问题
  - 包含完整的错误处理和验证
  - 专为特定环境优化
- **使用**: `curl -fsSL <GitHub-Raw-URL>/auto-deploy.sh | sudo bash`

#### `deploy.sh`
- **功能**: 通用部署脚本，适用于多种环境
- **特点**: 包含完整的部署流程和配置选项
- **使用**: 需要先克隆项目后执行

#### `restart-server.sh`
- **功能**: 服务重启脚本
- **特点**: 使用PM2管理进程，支持优雅重启
- **使用**: `sudo bash restart-server.sh`

### 📄 文档文件

#### `README.md`
- **功能**: 项目主文档
- **内容**: 
  - 项目介绍和核心特性
  - 快速开始和部署指南
  - 使用说明和配置选项
  - 故障排除和管理命令
  - API文档链接和技术支持

#### `GITHUB_README.md`
- **功能**: GitHub展示文档
- **内容**: 
  - 开源项目展示格式
  - 贡献指南和开发规范
  - 社区支持和问题反馈
  - 项目徽章和链接

#### `api-docs/README.md`
- **功能**: API接口文档
- **内容**: 
  - 完整的RESTful API文档
  - 请求/响应格式说明
  - 错误码和状态码定义
  - 接口使用示例

#### `PROJECT_STRUCTURE.md`
- **功能**: 项目结构说明（本文件）
- **内容**: 
  - 完整目录结构
  - 各文件功能说明
  - 文件关联关系
  - 更新日志

### ⚙️ 应用核心文件

#### `server.js`
- **功能**: Node.js主服务器文件
- **职责**: 
  - HTTP/HTTPS服务器启动
  - 路由配置和中间件加载
  - 全局错误处理
  - 定时任务配置（文件清理）

#### `config/config.js`
- **功能**: 应用配置文件
- **职责**: 
  - 服务器端口和主机配置
  - HTTPS和SSL设置
  - 文件上传限制和类型检查
  - 安全策略和速率限制配置

#### `package.json`
- **功能**: Node.js项目配置
- **内容**: 
  - 项目元数据和版本信息
  - 依赖包列表和版本锁定
  - NPM脚本定义
  - PM2配置选项

### 🛠️ 中间件文件

#### `middleware/cors.js`
- **功能**: CORS跨域处理中间件
- **特点**: 配置跨域访问策略

#### `middleware/errorHandler.js`
- **功能**: 全局错误处理中间件
- **特点**: 统一错误响应格式

#### `middleware/logger.js`
- **功能**: 请求日志中间件
- **特点**: 记录访问日志和性能指标

#### `middleware/rateLimit.js`
- **功能**: 速率限制中间件
- **特点**: 防止API滥用和DDoS攻击

#### `middleware/security.js`
- **功能**: 安全防护中间件
- **特点**: 设置安全头和防护策略

### 🌐 路由文件

#### `routes/upload.js`
- **功能**: 文件上传路由
- **接口**: 
  - `POST /api/upload` - 文件上传
  - `GET /api/upload/config` - 上传配置
  - `GET /api/upload/status` - 上传状态

#### `routes/download.js`
- **功能**: 文件下载路由
- **接口**: 
  - `GET /api/download/:filename` - 文件下载
  - `HEAD /api/download/:filename` - 文件信息
  - `GET /api/download/:filename/info` - 详细信息

#### `routes/files.js`
- **功能**: 文件管理路由
- **接口**: 
  - `GET /api/files` - 文件列表
  - `DELETE /api/files/:filename` - 删除文件
  - `POST /api/files/batch-delete` - 批量删除
  - `POST /api/files/cleanup` - 手动清理
  - `GET /api/files/stats` - 文件统计

#### `routes/text.js`
- **功能**: 文本传输路由
- **接口**: 
  - `POST /api/text` - 发送文本
  - `GET /api/text/history` - 文本历史
  - `DELETE /api/text/history` - 清理历史

### 🌐 前端文件

#### `public/index.html`
- **功能**: 主页面HTML文件
- **特点**: 
  - 响应式设计
  - 文件上传界面
  - 文本分享功能
  - 进度显示和状态提示

#### `public/css/style.css`
- **功能**: 样式文件
- **特点**: 
  - 现代化UI设计
  - 移动端适配
  - 动画效果
  - 主题色彩配置

#### `public/js/app.js`
- **功能**: 前端JavaScript文件
- **特点**: 
  - 文件上传逻辑
  - AJAX请求处理
  - 用户交互响应
  - 错误处理和提示

### 🔧 工具函数

#### `utils/cleanup.js`
- **功能**: 文件清理工具
- **特点**: 
  - 定时清理过期文件
  - 文本内容自动清理
  - 日志记录和统计

#### `utils/fileUtils.js`
- **功能**: 文件操作工具
- **特点**: 
  - 文件类型检查
  - 文件大小验证
  - 安全文件名生成

#### `utils/logger.js`
- **功能**: 日志工具
- **特点**: 
  - 分级日志记录
  - 日志轮转和归档
  - 性能监控

### 📁 运行时目录

#### `uploads/`
- **功能**: 文件上传存储目录
- **特点**: 
  - 自动创建
  - 权限设置
  - 定时清理机制（24小时）

#### `logs/`
- **功能**: 应用日志存储目录
- **内容**: 
  - 访问日志
  - 错误日志
  - 清理任务日志
  - 应用运行日志

#### `ssl/`
- **功能**: SSL证书存储目录（可选）
- **内容**: 
  - server.crt (SSL证书)
  - server.key (私钥文件)

### ⚙️ 配置文件

#### `.env.example`
- **功能**: 环境变量配置示例
- **内容**: 
  - 服务器配置参数
  - HTTPS设置
  - 文件上传限制
  - 安全策略
  - 性能优化参数

## 🔗 文件关联关系

### 部署流程关系
```
auto-deploy.sh → 完整部署
     ↓
  下载项目 → 配置环境 → 启动服务
     ↓
 server.js + config.js + .env
```

### 运行时关系
```
server.js (主服务)
    ↓
config/config.js (配置加载)
    ↓
middleware/* (中间件加载)
    ↓
routes/* (路由注册)
    ↓
public/* (静态资源服务)
    ↓
uploads/ (文件存储)
    ↓
logs/ (日志记录)
```

### API架构关系
```
前端 (public/js/app.js)
    ↓ AJAX请求
中间件层 (middleware/*)
    ↓ 请求处理
路由层 (routes/*)
    ↓ 业务逻辑
工具层 (utils/*)
    ↓ 数据处理
存储层 (uploads/, logs/)
```

### 前端资源关系
```
index.html (主页面)
    ↓
style.css (样式)
    ↓
app.js (交互逻辑)
    ↓
API接口 (routes/*)
```

## 📝 更新日志

### 2024-12-19 - 项目重构和清理
- ✅ 清理冗余部署脚本（删除 install.sh, quick-deploy.sh）
- ✅ 清理过时文档（删除 QUICK_START.md, USAGE.md, DEPLOYMENT.md）
- ✅ 删除空的 docs/ 目录
- ✅ 重写项目主文档 README.md
- ✅ 创建 GitHub 展示文档 GITHUB_README.md
- ✅ 完善 API 文档，添加文本传输接口
- ✅ 更新项目结构文档，反映清理后的结构

### 2024-12-19 - 初始版本
- ✅ 创建完整的项目结构
- ✅ 实现文件上传下载功能
- ✅ 添加文本分享功能
- ✅ 实现自动清理机制
- ✅ 配置HTTPS和安全防护
- ✅ 创建部署脚本和文档

## 🎯 设计原则

1. **模块化设计**: 清晰的目录结构，职责分离
2. **安全优先**: 多层安全防护，文件类型检查
3. **性能优化**: 静态资源缓存，流式处理
4. **易于维护**: 完善的日志和错误处理
5. **文档完整**: 详细的API和使用文档
6. **自动化**: 定时清理，自动部署

## 🔄 文件生命周期

### 文件上传流程
```
用户选择文件 → 前端验证 → 发送到服务器
    ↓
中间件处理 → 路由处理 → 文件存储
    ↓
返回下载链接 → 24小时后自动清理
```

### 文本分享流程
```
用户输入文本 → 前端处理 → 发送到服务器
    ↓
去重检查 → 存储文本 → 返回分享链接
    ↓
8小时后自动清理
```

---

**📍 注意**: 本项目采用模块化架构，便于扩展和维护。所有文件都有明确的职责分工，遵循单一职责原则。