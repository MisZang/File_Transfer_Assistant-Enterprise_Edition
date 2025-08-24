# NAT环境一键部署指南

## 服务器信息
- **内网IP**: 172.16.0.35
- **公网IP**: 192.238.232.38
- **系统**: Ubuntu 24.04 LTS
- **NAT转发**: TCP+UDP端口转发

## 快速部署

### 1. 准备工作
```bash
# 确保脚本有执行权限
chmod +x deploy-nat.sh

# 以root权限运行部署脚本
sudo bash deploy-nat.sh
```

### 2. 部署过程
脚本将自动完成以下步骤：
1. ✅ 检查系统环境（root权限、Ubuntu版本）
2. ✅ 更新系统包
3. ✅ 安装基础依赖
4. ✅ 安装Node.js 20.x LTS
5. ✅ 安装PM2进程管理器
6. ✅ 安装Nginx反向代理
7. ✅ 配置防火墙（UFW）
8. ✅ 部署应用文件
9. ✅ 配置Nginx（NAT环境优化）
10. ✅ 配置PM2进程管理
11. ✅ 启动服务
12. ✅ 创建管理脚本
13. ✅ 运行健康检查

### 3. 访问地址
部署完成后，可通过以下地址访问：
- **公网访问**: http://192.238.232.38
- **内网访问**: http://172.16.0.35
- **本地访问**: http://localhost

## NAT环境特殊配置

### Nginx配置优化
```nginx
# 真实IP获取配置
real_ip_header X-Forwarded-For;
real_ip_recursive on;
set_real_ip_from 10.0.0.0/8;
set_real_ip_from 172.16.0.0/12;
set_real_ip_from 192.168.0.0/16;

# NAT环境特殊头部
proxy_set_header X-External-IP 192.238.232.38;
proxy_set_header X-Internal-IP 172.16.0.35;
```

### 防火墙配置
```bash
# 允许的端口
- SSH: 22/tcp
- HTTP: 80/tcp
- HTTPS: 443/tcp
- 应用端口: 3000 (仅本地访问)
```

## 应用管理

### 管理命令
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

### PM2管理
```bash
# 查看进程列表
pm2 list

# 查看日志
pm2 logs file-transfer-assistant

# 监控资源
pm2 monit

# 重启应用
pm2 restart file-transfer-assistant
```

## 日志位置

### 应用日志
```bash
/var/www/file-transfer-assistant/logs/
├── combined.log    # 综合日志
├── out.log        # 标准输出
└── error.log      # 错误日志
```

### 系统日志
```bash
# Nginx日志
/var/log/nginx/file-transfer-assistant.access.log
/var/log/nginx/file-transfer-assistant.error.log

# 系统日志
journalctl -u nginx
journalctl -f  # 实时日志
```

## 配置文件位置

### 应用配置
```bash
/var/www/file-transfer-assistant/
├── config/config.js           # 应用配置
├── ecosystem.config.js        # PM2配置
└── package.json              # 依赖配置
```

### 系统配置
```bash
/etc/nginx/sites-available/file-transfer-assistant  # Nginx配置
/etc/ufw/                                          # 防火墙配置
```

## 故障排除

### 常见问题

#### 1. 无法访问应用
```bash
# 检查服务状态
sudo systemctl status nginx
pm2 list

# 检查端口监听
sudo netstat -tlnp | grep :80
sudo netstat -tlnp | grep :3000

# 检查防火墙
sudo ufw status
```

#### 2. 应用启动失败
```bash
# 查看应用日志
pm2 logs file-transfer-assistant

# 查看详细错误
cd /var/www/file-transfer-assistant
npm start
```

#### 3. Nginx配置错误
```bash
# 测试配置
sudo nginx -t

# 重新加载配置
sudo systemctl reload nginx

# 查看错误日志
sudo tail -f /var/log/nginx/error.log
```

#### 4. NAT转发问题
```bash
# 检查内网连接
curl -I http://172.16.0.35

# 检查公网连接（从外部）
curl -I http://192.238.232.38

# 检查路由
ip route show
```

### 性能优化

#### 1. 系统优化
```bash
# 增加文件描述符限制
echo "* soft nofile 65536" >> /etc/security/limits.conf
echo "* hard nofile 65536" >> /etc/security/limits.conf

# 优化内核参数
echo "net.core.somaxconn = 65536" >> /etc/sysctl.conf
echo "net.ipv4.tcp_max_syn_backlog = 65536" >> /etc/sysctl.conf
sysctl -p
```

#### 2. Nginx优化
```nginx
# 在 /etc/nginx/nginx.conf 中添加
worker_processes auto;
worker_connections 1024;
keepalive_timeout 65;
client_max_body_size 100M;
```

## 安全建议

### 1. 基础安全
- ✅ 定期更新系统和依赖
- ✅ 使用强密码和SSH密钥
- ✅ 配置防火墙规则
- ✅ 监控异常访问

### 2. 应用安全
- ✅ 文件自动清理（24小时）
- ✅ 文件大小限制（100MB）
- ✅ 访问频率限制
- ✅ 安全头配置

### 3. SSL配置（推荐）
```bash
# 安装Certbot
sudo apt install certbot python3-certbot-nginx

# 获取SSL证书
sudo certbot --nginx -d yourdomain.com

# 自动续期
sudo crontab -e
# 添加: 0 12 * * * /usr/bin/certbot renew --quiet
```

## 监控和维护

### 1. 系统监控
```bash
# 磁盘使用
df -h

# 内存使用
free -h

# CPU使用
top

# 网络连接
ss -tuln
```

### 2. 应用监控
```bash
# PM2监控
pm2 monit

# 应用状态
file-app-status

# 访问日志分析
sudo tail -f /var/log/nginx/file-transfer-assistant.access.log
```

### 3. 定期维护
```bash
# 清理旧日志
sudo logrotate -f /etc/logrotate.conf

# 清理上传文件（自动）
# 应用会自动清理24小时前的文件

# 更新依赖
cd /var/www/file-transfer-assistant
npm audit fix
```

## 备份和恢复

### 1. 备份脚本
```bash
#!/bin/bash
# backup.sh
BACKUP_DIR="/backup/file-transfer-assistant"
DATE=$(date +%Y%m%d_%H%M%S)

mkdir -p $BACKUP_DIR

# 备份应用文件
tar -czf $BACKUP_DIR/app_$DATE.tar.gz /var/www/file-transfer-assistant

# 备份配置文件
cp /etc/nginx/sites-available/file-transfer-assistant $BACKUP_DIR/nginx_$DATE.conf

echo "备份完成: $BACKUP_DIR"
```

### 2. 恢复步骤
```bash
# 停止服务
file-app-stop
sudo systemctl stop nginx

# 恢复文件
tar -xzf /backup/file-transfer-assistant/app_YYYYMMDD_HHMMSS.tar.gz -C /

# 恢复配置
cp /backup/file-transfer-assistant/nginx_YYYYMMDD_HHMMSS.conf /etc/nginx/sites-available/file-transfer-assistant

# 重启服务
sudo systemctl start nginx
file-app-start
```

---

## 联系支持

如果在部署过程中遇到问题，请：
1. 查看相关日志文件
2. 检查网络连接和NAT配置
3. 确认防火墙设置
4. 验证系统资源充足

**部署成功后，您的文件传输助手将在NAT环境下正常运行！**