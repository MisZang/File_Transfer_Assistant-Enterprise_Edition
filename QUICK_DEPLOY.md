# 文件传输助手 - 一键部署指南

本文档介绍如何使用一键部署功能快速在Ubuntu服务器上部署文件传输助手。

## 🚀 超简单部署

### 方法一：curl 一键部署（推荐）

```bash
curl -fsSL https://raw.githubusercontent.com/MisZang/Simple-File-Transfer-Assistant/main/auto-deploy.sh | sudo bash
```

### 方法二：wget 一键部署

```bash
wget -qO- https://raw.githubusercontent.com/MisZang/Simple-File-Transfer-Assistant/main/auto-deploy.sh | sudo bash
```

## 📋 系统要求

- **操作系统**: Ubuntu 24.04 LTS（推荐）
- **权限**: root 或 sudo 权限
- **网络**: 稳定的互联网连接
- **内存**: 至少 1GB RAM
- **存储**: 至少 2GB 可用空间

## ⚡ 部署过程

执行一键部署命令后，脚本会自动完成以下步骤：

1. **环境检查**
   - 检查root权限
   - 验证系统版本
   - 测试网络连接

2. **系统准备**
   - 更新系统包
   - 安装基础依赖
   - 从GitHub下载项目

3. **环境安装**
   - 安装Node.js 20.x LTS
   - 安装PM2进程管理器
   - 安装Nginx反向代理

4. **服务配置**
   - 配置防火墙规则
   - 设置Nginx配置
   - 配置PM2自启动

5. **应用部署**
   - 复制应用文件
   - 安装项目依赖
   - 启动应用服务

6. **健康检查**
   - 验证服务状态
   - 测试应用访问
   - 显示部署信息

## 🎯 部署完成后

### 访问应用

部署成功后，您可以通过以下地址访问应用：

- **公网访问**: `http://您的服务器IP`
- **本地访问**: `http://localhost`

### 管理命令

脚本会自动创建以下管理命令：

```bash
# 启动应用
file-app-start

# 停止应用
file-app-stop

# 重启应用
file-app-restart

# 查看状态
file-app-status
```

### 重要文件位置

- **应用目录**: `/var/www/file-transfer-assistant`
- **配置文件**: `/var/www/file-transfer-assistant/config/config.js`
- **上传目录**: `/var/www/file-transfer-assistant/uploads`
- **日志目录**: `/var/www/file-transfer-assistant/logs`
- **Nginx配置**: `/etc/nginx/sites-available/file-transfer-assistant`

## 🔧 故障排除

### 常见问题

**Q: 部署失败，提示权限不足**
A: 请确保使用 `sudo` 执行命令，或切换到root用户

**Q: 无法下载项目文件**
A: 检查网络连接，确保可以访问GitHub

**Q: 服务启动失败**
A: 检查端口3000是否被占用：`netstat -tlnp | grep 3000`

**Q: 无法通过IP访问**
A: 检查防火墙设置：`ufw status`

### 查看日志

```bash
# 查看应用日志
pm2 logs file-transfer-assistant

# 查看Nginx日志
sudo tail -f /var/log/nginx/error.log

# 查看系统日志
sudo journalctl -u nginx -f
```

### 手动重启服务

```bash
# 重启应用
pm2 restart file-transfer-assistant

# 重启Nginx
sudo systemctl restart nginx

# 重启防火墙
sudo ufw reload
```

## 🔒 安全建议

1. **定期更新**: 定期更新系统和应用依赖
2. **SSL证书**: 建议配置SSL证书启用HTTPS
3. **防火墙**: 只开放必要的端口
4. **监控**: 定期检查服务器资源使用情况
5. **备份**: 定期备份重要配置文件

## 📞 获取帮助

如果遇到问题，可以：

1. 查看 [完整部署文档](DEPLOYMENT.md)
2. 查看 [NAT环境部署文档](NAT-DEPLOYMENT.md)
3. 在GitHub上提交Issue
4. 查看项目Wiki

## 🎉 享受使用

部署完成后，您就可以：

- 📱 在手机上访问网页上传文件
- 💻 在电脑上下载文件
- 🔄 实时查看所有上传的文件
- ⏰ 文件24小时后自动清理
- 🎨 享受简约美观的界面

---

**提示**: 一键部署脚本会自动处理所有复杂的配置，您只需要一个命令就能拥有完整的文件传输服务！