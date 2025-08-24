# GitHub 上传指南 - 文件传输助手项目

本指南将帮助您将文件传输助手项目完整上传到GitHub。

## 📋 准备工作

### 1. 确保已安装Git
```bash
# 检查Git是否已安装
git --version

# 如果未安装，请访问 https://git-scm.com/ 下载安装
```

### 2. 配置Git用户信息（首次使用）
```bash
git config --global user.name "MisZang"
git config --global user.email "zhankeg6501@163.com"
```

### 3. 在GitHub上创建新仓库
1. 登录 [GitHub](https://github.com)
2. 点击右上角的 "+" 按钮，选择 "New repository"
3. 填写仓库信息：
   - **Repository name**: `file-transfer-assistant`
   - **Description**: `一个简单易用的文件传输助手，支持文件上传、下载和文本消息功能`
   - **Visibility**: 选择 Public 或 Private
   - **不要**勾选 "Initialize this repository with a README"
4. 点击 "Create repository"

## 🚀 上传步骤

### 步骤1: 初始化Git仓库
```bash
# 在项目根目录执行
cd /path/to/your/project
git init
```

### 步骤2: 创建.gitignore文件
创建 `.gitignore` 文件来排除不需要上传的文件：

```gitignore
# 依赖文件
node_modules/
npm-debug.log*
yarn-debug.log*
yarn-error.log*

# 运行时文件
*.log
logs/
*.pid
*.seed
*.pid.lock

# 上传文件目录（包含用户数据）
uploads/*
!uploads/.gitkeep

# 环境配置文件
.env
.env.local
.env.development.local
.env.test.local
.env.production.local

# 操作系统文件
.DS_Store
.DS_Store?
._*
.Spotlight-V100
.Trashes
ehthumbs.db
Thumbs.db

# IDE文件
.vscode/
.idea/
*.swp
*.swo
*~

# 临时文件
*.tmp
*.temp

# 备份文件
*.backup.*
*.bak

# PM2文件
ecosystem.config.js.backup

# SSL证书文件
*.pem
*.key
*.crt
*.csr

# 数据库文件
*.db
*.sqlite
*.sqlite3

# 缓存文件
.cache/
.npm/
.eslintcache

# 构建输出
dist/
build/

# 测试覆盖率
coverage/
.nyc_output/

# 本地配置文件
config/local.js
config/production.js
```

### 步骤3: 添加文件到Git
```bash
# 添加所有文件
git add .

# 查看将要提交的文件
git status
```

### 步骤4: 提交代码
```bash
# 首次提交
git commit -m "Initial commit: 文件传输助手项目

- 实现文件上传下载功能
- 支持文本消息传输
- 包含完整的前后端代码
- 提供一键部署脚本
- 支持NAT环境部署"
```

### 步骤5: 添加远程仓库
```bash
# 替换为您的GitHub仓库地址
git remote add origin https://github.com/MisZang/Simple-File-Transfer-Assistant.git

# 验证远程仓库
git remote -v
```

### 步骤6: 推送到GitHub
```bash
# 推送到main分支
git branch -M main
git push -u origin main
```

## 📁 项目结构说明

上传后的GitHub仓库将包含以下结构：

```
Simple-File-Transfer-Assistant/
├── README.md                    # 项目说明文档
├── package.json                 # Node.js项目配置
├── server.js                    # 主服务器文件
├── LICENSE                      # 开源许可证
├── .gitignore                   # Git忽略文件配置
├── PROJECT_STRUCTURE.md         # 项目结构说明
├── DEPLOYMENT.md                # 部署文档
├── NAT-DEPLOYMENT.md            # NAT环境部署文档
├── QUICK_DEPLOY.md              # 一键部署指南
├── GITHUB_UPLOAD_GUIDE.md       # GitHub上传指南
├── BUGREADME.md                 # Bug修复记录
├── deploy.sh                    # 传统部署脚本
├── deploy-nat.sh                # NAT环境部署脚本（支持自动下载）
├── auto-deploy.sh               # 一键自动部署脚本
├── quick-deploy.sh              # 快速部署脚本
├── config/
│   └── config.js                # 应用配置文件
├── public/                      # 前端静态文件
│   ├── index.html
│   ├── css/
│   │   └── style.css
│   ├── js/
│   │   └── app.js
│   └── assets/
│       └── icons/
├── routes/                      # 后端路由
│   ├── upload.js
│   ├── download.js
│   ├── files.js
│   └── text.js
├── middleware/
│   └── fileCleanup.js           # 文件清理中间件
├── utils/
│   └── logger.js                # 日志工具
├── api-docs/
│   └── README.md                # API文档
├── uploads/                     # 上传文件目录（仅包含.gitkeep）
│   └── .gitkeep
└── docs/                        # 其他文档
```

## 🔄 后续更新流程

### 日常代码更新
```bash
# 1. 查看文件状态
git status

# 2. 添加修改的文件
git add .
# 或添加特定文件
git add 文件名

# 3. 提交更改
git commit -m "描述您的更改内容"

# 4. 推送到GitHub
git push origin main
```

### 创建功能分支
```bash
# 创建并切换到新分支
git checkout -b feature/新功能名称

# 开发完成后提交
git add .
git commit -m "添加新功能: 功能描述"

# 推送分支
git push origin feature/新功能名称

# 在GitHub上创建Pull Request合并到main分支
```

## 📝 提交信息规范

建议使用以下格式的提交信息：

```
类型: 简短描述

详细描述（可选）

- 具体变更1
- 具体变更2
```

**提交类型：**
- `feat`: 新功能
- `fix`: 修复bug
- `docs`: 文档更新
- `style`: 代码格式调整
- `refactor`: 代码重构
- `test`: 测试相关
- `chore`: 构建过程或辅助工具的变动

**示例：**
```bash
git commit -m "feat: 添加文件批量下载功能

- 实现多文件选择界面
- 添加ZIP打包下载接口
- 优化下载进度显示"
```

## 🛡️ 安全注意事项

### 1. 敏感信息保护
- ✅ 已在 `.gitignore` 中排除敏感文件
- ✅ 不要提交包含密码、API密钥的文件
- ✅ 使用环境变量存储敏感配置

### 2. 用户数据保护
- ✅ `uploads/` 目录已被排除，不会上传用户文件
- ✅ 日志文件已被排除
- ✅ 数据库文件已被排除

### 3. 生产环境配置
- ✅ 生产环境配置文件已被排除
- ✅ SSL证书文件已被排除

## 🔧 常见问题解决

### 问题1: 推送被拒绝
```bash
# 如果远程仓库有更新，先拉取
git pull origin main

# 解决冲突后再推送
git push origin main
```

### 问题2: 文件过大
```bash
# 查看大文件
git ls-files --others --ignored --exclude-standard

# 移除大文件并添加到.gitignore
git rm --cached 大文件名
echo "大文件名" >> .gitignore
git add .gitignore
git commit -m "移除大文件并更新.gitignore"
```

### 问题3: 撤销提交
```bash
# 撤销最后一次提交（保留文件更改）
git reset --soft HEAD~1

# 撤销最后一次提交（丢弃文件更改）
git reset --hard HEAD~1
```

### 问题4: 查看提交历史
```bash
# 查看提交历史
git log --oneline

# 查看文件更改历史
git log --follow 文件名
```

## 📚 相关资源

- [Git官方文档](https://git-scm.com/doc)
- [GitHub官方指南](https://docs.github.com/)
- [Git命令速查表](https://education.github.com/git-cheat-sheet-education.pdf)
- [Markdown语法指南](https://guides.github.com/features/mastering-markdown/)

## 🎉 完成！

按照以上步骤，您的文件传输助手项目就成功上传到GitHub了！

**仓库地址示例：** `https://github.com/您的用户名/file-transfer-assistant`

现在您可以：
- 📤 与他人分享您的项目
- 🔄 在不同设备间同步代码
- 👥 邀请其他开发者协作
- 📋 使用Issues跟踪问题
- 🚀 设置GitHub Actions自动部署

---

**提示：** 如果您需要将项目设为私有仓库，可以在GitHub仓库设置中修改可见性。