# 文件传输助手 (File Transfer Assistant)

一个简单、安全、易用的文件传输Web应用，支持文件上传、下载、文本分享和自动清理功能。

## ✨ 核心特性

### 📁 文件传输
- **多文件上传**: 支持拖拽上传和批量选择
- **安全下载**: 支持断点续传和流式下载
- **文件管理**: 文件列表查看、搜索、批量删除
- **自动清理**: 文件24小时后自动删除，节省存储空间

### 📝 文本分享
- **快速分享**: 支持文本内容的快速分享和传输
- **智能去重**: 自动检测重复内容，避免冗余存储
- **历史记录**: 保存文本传输历史，支持快速查找
- **自动清理**: 文本内容8小时后自动清理

### 🔒 安全防护
- **文件类型检查**: 支持白名单文件类型验证
- **大小限制**: 可配置的文件大小限制（默认100MB）
- **速率限制**: 防止恶意请求和资源滥用
- **HTTPS支持**: 支持SSL/TLS加密传输

### 🎨 用户体验
- **响应式设计**: 完美支持桌面和移动设备
- **现代UI**: 简洁美观的用户界面
- **实时反馈**: 上传进度显示和状态提示
- **无需注册**: 开箱即用，无需用户注册

## 🚀 快速开始

### 环境要求

- **Node.js**: 18.0.0 或更高版本
- **NPM**: 8.0.0 或更高版本
- **操作系统**: Windows, macOS, Linux
- **内存**: 至少 512MB RAM
- **存储**: 至少 1GB 可用空间

### 本地开发

```bash
# 克隆项目
git clone https://github.com/MisZang/file-transfer-assistant.git
cd file-transfer-assistant

# 安装依赖
npm install

# 复制环境配置文件
cp .env.example .env

# 启动开发服务器
npm run dev

# 或者启动生产服务器
npm start
```

访问 `http://localhost:3000` 即可使用应用。

### 生产部署

#### 方法一：一键部署脚本（推荐）

适用于 Ubuntu/Debian 服务器：

```bash
# 下载并执行自动部署脚本
curl -fsSL https://raw.githubusercontent.com/MisZang/file-transfer-assistant/main/auto-deploy.sh | sudo bash
```

#### 方法二：手动部署

```bash
# 1. 安装 Node.js 和 PM2
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs
sudo npm install -g pm2

# 2. 克隆项目
git clone https://github.com/your-username/file-transfer-assistant.git
cd file-transfer-assistant

# 3. 安装依赖
npm install --production

# 4. 配置环境变量
cp .env.example .env
# 编辑 .env 文件设置生产环境配置

# 5. 启动应用
pm2 start server.js --name "file-transfer-assistant"

# 6. 设置开机自启
pm2 startup
pm2 save
```

### 安全机制（v1.1）

- **管理令牌**：删除文件、批量删除、清空文字历史、手动清理接口均需在请求头携带 `X-Admin-Token`。令牌优先取环境变量 `ADMIN_TOKEN`；未设置时首次启动自动生成随机令牌并保存到 `data/admin_token.txt`（文件权限 600，请妥善保管）。前端执行删除/清空时会弹窗要求输入一次并记住。
- **内部数据隔离**：文字消息历史存放在 `data/` 目录（与上传目录分离），且上传目录中的 `message_history.json` 等保留文件已被下载接口拒绝，历史内容不再能被直接拉取。
- **频率限制**：默认启用上传/下载/列表/文字接口的请求频率限制，可用 `ENABLE_RATE_LIMIT=false` 关闭（不推荐公网部署时关闭）。
- **文件黑名单**：`.exe/.bat/.cmd/.com/.pif/.scr/.vbs/.js` 等扩展名禁止上传；文件名末尾加点、加空格等混淆手段会在校验前先归一化，无法绕过。

## 📖 使用说明

### 文件上传

1. 打开应用主页
2. 点击上传区域或拖拽文件到上传区域
3. 选择要上传的文件（支持多选）
4. 等待上传完成，获取下载链接

### 文件下载

1. 通过文件列表查看已上传的文件
2. 点击文件名或下载按钮
3. 文件将自动开始下载

### 文本分享

1. 切换到"文本传输"标签页
2. 输入标题和文本内容
3. 点击"发送"按钮
4. 获取分享链接或查看历史记录

### 文件管理

- **查看文件**: 在文件列表中查看所有已上传的文件
- **搜索文件**: 使用搜索框快速查找文件
- **删除文件**: 单击删除按钮或批量选择删除
- **文件信息**: 查看文件大小、上传时间、剩余时间等信息

## ⚙️ 配置说明

### 环境变量

在 `.env` 文件中配置以下环境变量：

```env
# 服务器配置
PORT=3000
NODE_ENV=production

# 存储配置
UPLOAD_DIR=./uploads
MAX_FILE_SIZE=104857600  # 100MB
FILE_RETENTION_TIME=86400000  # 24小时

# 安全配置
ENABLE_RATE_LIMIT=true
RATE_LIMIT_WINDOW=900000  # 15分钟
RATE_LIMIT_MAX=100  # 最大请求数

# HTTPS配置（可选）
HTTPS_ENABLED=false
SSL_CERT_PATH=./ssl/cert.pem
SSL_KEY_PATH=./ssl/key.pem
```

### 支持的文件类型

默认支持以下文件类型：

- **图片**: JPG, PNG, GIF, BMP, WEBP, SVG
- **文档**: PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, TXT
- **压缩包**: ZIP, RAR, 7Z, TAR, GZ
- **音视频**: MP3, MP4, AVI, MOV, WAV
- **代码**: JS, HTML, CSS, JSON, XML, MD

可在 `config/config.js` 中修改允许的文件类型。

## 🛠️ 管理命令

### PM2 进程管理

```bash
# 查看应用状态
pm2 status

# 查看应用日志
pm2 logs file-transfer-assistant

# 重启应用
pm2 restart file-transfer-assistant

# 停止应用
pm2 stop file-transfer-assistant

# 删除应用
pm2 delete file-transfer-assistant
```

### NPM 脚本

```bash
# 开发模式（自动重启）
npm run dev

# 生产模式
npm start

# PM2 管理
npm run pm2:start    # 启动
npm run pm2:stop     # 停止
npm run pm2:restart  # 重启
npm run pm2:delete   # 删除
```

## 📊 系统监控

### 健康检查

访问 `/api/health` 端点检查系统状态：

```bash
curl http://localhost:3000/api/health
```

### 文件统计

访问 `/api/files/stats` 获取文件统计信息：

```bash
curl http://localhost:3000/api/files/stats
```

## 🔧 故障排除

### 常见问题

**Q: 文件上传失败**
- 检查文件大小是否超出限制
- 确认文件类型是否被支持
- 查看服务器磁盘空间是否充足

**Q: 无法访问应用**
- 检查端口是否被占用
- 确认防火墙设置
- 查看应用日志排查错误

**Q: HTTPS 证书问题**
- 确认证书文件路径正确
- 检查证书是否过期
- 验证证书格式是否正确

### 日志查看

```bash
# 查看应用日志
pm2 logs file-transfer-assistant

# 查看系统日志
sudo journalctl -u file-transfer-assistant

# 查看 Nginx 日志（如果使用）
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log
```

## 📚 API 文档

详细的 API 文档请参考 [API 文档](./api-docs/README.md)。

主要 API 端点：

- `POST /api/upload` - 文件上传
- `GET /api/files` - 获取文件列表
- `GET /api/download/:filename` - 文件下载
- `DELETE /api/files/:filename` - 删除文件
- `POST /api/text` - 文本传输
- `GET /api/text/history` - 文本历史

## 🤝 贡献指南

欢迎贡献代码！请遵循以下步骤：

1. Fork 本项目
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 创建 Pull Request

### 开发规范

- 使用 ESLint 进行代码检查
- 遵循现有的代码风格
- 添加适当的注释和文档
- 确保所有测试通过

## 📄 许可证

本项目采用 MIT 许可证。详情请参阅 [LICENSE](LICENSE) 文件。

**注意**: 本应用仅供学习和个人使用，请勿用于商业用途。使用时请遵守相关法律法规。

> AI生成
