# 文件传输助手 - File Transfer Assistant

一个类似微信文件传输助手的网页应用，支持手机和电脑之间的便捷文件互传，无需用户登录认证，文件24小时自动清理，这是一个方便本地文件传输的工具，部署在企业服务器上用于方便员工上传与下载文件。

## 项目特性

- 🚀 **无需登录**: 直接上传下载，简单便捷
- ⏰ **自动清理**: 文件24小时后自动删除，保护隐私
- 📱 **响应式设计**: 完美适配移动端和桌面端
- 🎨 **苹果风格**: 简约美观的用户界面
- 🔄 **实时同步**: 支持查看所有已上传文件
- ⚡ **一键部署**: 适配Ubuntu 24.04 LTS云服务器

## 技术栈

### 前端
- HTML5 - 语义化标记
- CSS3 - 响应式布局和苹果风格设计
- JavaScript (ES6+) - 原生JS实现交互逻辑

### 后端
- Node.js - 服务器运行环境
- Express.js - Web应用框架
- Multer - 文件上传处理
- Node-cron - 定时任务调度

### 部署环境
- Ubuntu 24.04 LTS
- PM2 - 进程管理
- Nginx - 反向代理 (可选)

## 环境依赖

- Node.js >= 18.0.0
- npm >= 8.0.0
- Ubuntu 24.04 LTS (推荐)

## 快速启动

### 本地开发

```bash
# 克隆项目
git clone <repository-url>
cd file-transfer-assistant

# 安装依赖
npm install

# 启动开发服务器
npm start

# 访问应用
# 浏览器打开 http://localhost:3000
```

### 生产部署

#### 方法一：一键自动部署（推荐）

```bash
# 直接从GitHub下载并部署（推荐）
curl -fsSL https://raw.githubusercontent.com/MisZang/Simple-File-Transfer-Assistant/main/auto-deploy.sh | sudo bash

# 或者使用wget
wget -qO- https://raw.githubusercontent.com/MisZang/Simple-File-Transfer-Assistant/main/auto-deploy.sh | sudo bash
```

#### 方法二：手动下载部署

```bash
# 克隆项目
git clone https://github.com/MisZang/Simple-File-Transfer-Assistant.git
cd Simple-File-Transfer-Assistant

# 执行部署脚本
sudo chmod +x deploy-nat.sh
sudo ./deploy-nat.sh
```

#### 方法三：传统部署

```bash
# 使用传统部署脚本
chmod +x deploy.sh
./deploy.sh
```

**部署特性：**
- ✅ 自动从GitHub下载最新代码
- ✅ 自动安装所有依赖环境
- ✅ 自动配置Nginx和PM2
- ✅ 自动配置防火墙规则
- ✅ 支持NAT环境优化
- ✅ 一键启动服务

详细部署说明请参考 [部署文档](DEPLOYMENT.md) 和 [NAT部署文档](NAT-DEPLOYMENT.md)

## 核心模块说明

### 1. 文件上传模块
- 支持拖拽上传和点击选择
- 实时上传进度显示
- 文件类型和大小限制
- 上传成功后自动刷新文件列表

### 2. 文件管理模块
- 查看所有已上传文件
- 文件信息展示（名称、大小、上传时间）
- 一键下载功能
- 24小时自动清理机制

### 3. 响应式界面模块
- 移动端优化的触摸交互
- 桌面端的拖拽体验
- 苹果风格的视觉设计
- 暗色模式支持

### 4. 后端API模块
- RESTful API设计
- 文件上传接口
- 文件下载接口
- 文件列表接口
- 错误处理和日志记录

## API接口

详细API文档请参考 [API文档](api-docs/README.md)

### 主要接口

- `POST /api/upload` - 文件上传
- `GET /api/files` - 获取文件列表
- `GET /api/download/:filename` - 文件下载
- `DELETE /api/files/:filename` - 删除文件

## 项目结构

详细项目结构请参考 [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md)

## 更新日志

### 2025-08-25 - 项目初始化
- **修改范围**: 整个项目
- **变更内容**: 
  - 创建项目基础结构
  - 初始化项目文档 (PROJECT_STRUCTURE.md, README.md)
  - 定义技术栈和开发规范
- **变更原因**: 项目启动，建立开发基础

## 常见问题

### Q: 文件上传失败怎么办？
A: 请检查文件大小是否超过限制的100MB，网络连接是否正常。

### Q: 为什么文件会自动删除？
A: 为了保护用户隐私和节省服务器存储空间，文件与文字信息会在24小时后自动清理。

### Q: 支持哪些文件类型？
A: 支持所有常见文件类型，包括文档、图片、视频、压缩包等，暂时不支持文件夹，日后有时间再更新。

## 贡献指南

1. Fork 本项目
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 打开 Pull Request

## 许可证

MIT License - 详见 [LICENSE](LICENSE) 文件

## 联系方式

如有问题或建议，请通过以下方式联系：
- 提交 Issue
- 发送邮件
- 项目讨论区

---

**注意**: 本应用仅用于临时文件传输，请勿上传重要或敏感文件。文件会在24小时后自动删除，请及时下载保存。
