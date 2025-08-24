# 部署文档 - 文件传输助手

## 概述

本文档详细说明了文件传输助手在Ubuntu 24.04 LTS系统上的部署方法，包括一键部署和手动部署两种方式。

## 系统要求

### 硬件要求
- CPU: 1核心以上
- 内存: 1GB以上
- 存储: 10GB以上可用空间
- 网络: 稳定的互联网连接

### 软件要求
- 操作系统: Ubuntu 24.04 LTS
- 用户权限: 具有sudo权限的非root用户
- 网络端口: 80, 443 (HTTP/HTTPS)

## 一键部署（推荐）

### 1. 准备工作

```bash
# 1. 下载项目文件
git clone <repository-url> file-transfer-assistant
cd file-transfer-assistant

# 2. 给部署脚本执行权限
chmod +x deploy.sh

# 3. 运行部署脚本
./deploy.sh
```

### 2. 部署过程

部署脚本将自动完成以下步骤：

1. **系统检查**: 验证Ubuntu版本和用户权限
2. **系统更新**: 更新系统包到最新版本
3. **依赖安装**: 安装Node.js, PM2, Nginx等必要组件
4. **环境配置**: 创建应用目录，设置权限
5. **应用部署**: 复制文件，安装依赖
6. **服务配置**: 配置Nginx反向代理和PM2进程管理
7. **防火墙设置**: 配置UFW防火墙规则
8. **服务启动**: 启动所有服务
9. **健康检查**: 验证部署是否成功

### 3. 部署完成

部署成功后，您将看到类似以下的输出：

```
=== 部署完成 ===

应用访问地址：
  本地访问: http://localhost
  外网访问: http://YOUR_SERVER_IP

管理命令：
  启动应用: file-app-start
  停止应用: file-app-stop
  重启应用: file-app-restart
  查看状态: file-app-status
```

## 手动部署

如果您需要更多控制或一键部署失败，可以按照以下步骤手动部署：

### 1. 系统准备

```bash
# 更新系统
sudo apt update && sudo apt upgrade -y

# 安装基础依赖
sudo apt install -y curl wget git unzip build-essential
```

### 2. 安装Node.js

```bash
# 添加NodeSource仓库
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -

# 安装Node.js
sudo apt-get install -y nodejs

# 验证安装
node --version
npm --version
```

### 3. 安装PM2

```bash
# 全局安装PM2
sudo npm install -g pm2

# 设置开机自启
sudo pm2 startup

# 验证安装
pm2 --version
```

### 4. 安装Nginx

```bash
# 安装Nginx
sudo apt install -y nginx

# 启动并设置开机自启
sudo systemctl start nginx
sudo systemctl enable nginx

# 验证安装
nginx -v
```

### 5. 部署应用

```bash
# 创建应用目录
sudo mkdir -p /var/www/file-transfer-assistant
sudo chown $USER:$USER /var/www/file-transfer-assistant

# 复制应用文件
cp -r ./* /var/www/file-transfer-assistant/

# 进入应用目录
cd /var/www/file-transfer-assistant

# 安装依赖
npm install --production

# 创建必要目录
mkdir -p uploads logs
sudo chown -R $USER:www-data uploads logs
sudo chmod -R 775 uploads logs
```

### 6. 配置Nginx

创建Nginx配置文件：

```bash
sudo nano /etc/nginx/sites-available/file-transfer-assistant
```

添加以下配置：

```nginx
server {
    listen 80;
    server_name YOUR_DOMAIN_OR_IP;
    
    client_max_body_size 100M;
    
    location / {
        root /var/www/file-transfer-assistant/public;
        try_files $uri $uri/ @proxy;
        
        location ~* \.(css|js|png|jpg|jpeg|gif|ico|svg)$ {
            expires 1y;
            add_header Cache-Control "public, immutable";
        }
    }
    
    location @proxy {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
    
    location /api/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
    
    access_log /var/log/nginx/file-transfer-assistant.access.log;
    error_log /var/log/nginx/file-transfer-assistant.error.log;
}
```

启用站点：

```bash
# 启用站点
sudo ln -s /etc/nginx/sites-available/file-transfer-assistant /etc/nginx/sites-enabled/

# 删除默认站点
sudo rm /etc/nginx/sites-enabled/default

# 测试配置
sudo nginx -t

# 重载Nginx
sudo systemctl reload nginx
```

### 7. 配置PM2

创建PM2配置文件：

```bash
cd /var/www/file-transfer-assistant
nano ecosystem.config.js
```

添加以下配置：

```javascript
module.exports = {
  apps: [{
    name: 'file-transfer-assistant',
    script: 'server.js',
    cwd: '/var/www/file-transfer-assistant',
    instances: 1,
    exec_mode: 'fork',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    log_file: '/var/www/file-transfer-assistant/logs/combined.log',
    out_file: '/var/www/file-transfer-assistant/logs/out.log',
    error_file: '/var/www/file-transfer-assistant/logs/error.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    merge_logs: true,
    max_memory_restart: '500M',
    restart_delay: 4000,
    max_restarts: 10,
    min_uptime: '10s'
  }]
};
```

### 8. 启动应用

```bash
# 启动应用
pm2 start ecosystem.config.js

# 保存PM2配置
pm2 save

# 查看状态
pm2 list
pm2 logs file-transfer-assistant
```

### 9. 配置防火墙

```bash
# 重置防火墙
sudo ufw --force reset

# 设置默认策略
sudo ufw default deny incoming
sudo ufw default allow outgoing

# 允许必要端口
sudo ufw allow ssh
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# 启用防火墙
sudo ufw --force enable

# 查看状态
sudo ufw status
```

## 应用管理

### 常用命令

```bash
# 查看应用状态
pm2 list
pm2 show file-transfer-assistant

# 重启应用
pm2 restart file-transfer-assistant

# 停止应用
pm2 stop file-transfer-assistant

# 查看日志
pm2 logs file-transfer-assistant
pm2 logs file-transfer-assistant --lines 100

# 监控应用
pm2 monit
```

### 管理脚本（一键部署后可用）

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

## 配置说明

### 应用配置

主要配置文件位于 `config/config.js`，包含以下配置项：

- **服务器配置**: 端口、主机地址
- **文件存储**: 上传目录、文件保留时间、最大文件大小
- **安全设置**: 允许的文件类型、CORS配置
- **性能设置**: 压缩、缓存、超时时间

### Nginx配置

- **配置文件**: `/etc/nginx/sites-available/file-transfer-assistant`
- **访问日志**: `/var/log/nginx/file-transfer-assistant.access.log`
- **错误日志**: `/var/log/nginx/file-transfer-assistant.error.log`

### PM2配置

- **配置文件**: `/var/www/file-transfer-assistant/ecosystem.config.js`
- **应用日志**: `/var/www/file-transfer-assistant/logs/`

## 监控和维护

### 日志监控

```bash
# 实时查看应用日志
pm2 logs file-transfer-assistant --lines 0

# 查看Nginx访问日志
sudo tail -f /var/log/nginx/file-transfer-assistant.access.log

# 查看Nginx错误日志
sudo tail -f /var/log/nginx/file-transfer-assistant.error.log

# 查看系统日志
sudo journalctl -u nginx -f
```

### 性能监控

```bash
# PM2监控面板
pm2 monit

# 系统资源监控
htop
df -h
free -h
```

### 定期维护

```bash
# 清理PM2日志
pm2 flush

# 清理旧的日志文件
sudo find /var/log/nginx/ -name "*.log" -mtime +30 -delete

# 检查磁盘空间
df -h /var/www/file-transfer-assistant/uploads

# 更新系统包
sudo apt update && sudo apt upgrade
```

## SSL/HTTPS配置（可选）

### 使用Let's Encrypt

```bash
# 安装Certbot
sudo apt install -y certbot python3-certbot-nginx

# 获取SSL证书
sudo certbot --nginx -d your-domain.com

# 自动续期
sudo crontab -e
# 添加以下行：
# 0 12 * * * /usr/bin/certbot renew --quiet
```

### 手动SSL配置

如果您有自己的SSL证书，可以修改Nginx配置：

```nginx
server {
    listen 443 ssl http2;
    server_name your-domain.com;
    
    ssl_certificate /path/to/your/certificate.crt;
    ssl_certificate_key /path/to/your/private.key;
    
    # SSL配置
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES128-GCM-SHA256:ECDHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers off;
    
    # 其他配置...
}

# HTTP重定向到HTTPS
server {
    listen 80;
    server_name your-domain.com;
    return 301 https://$server_name$request_uri;
}
```

## 故障排除

### 常见问题

#### 1. 应用无法启动

```bash
# 检查端口占用
sudo netstat -tlnp | grep :3000

# 检查PM2状态
pm2 list
pm2 logs file-transfer-assistant

# 检查应用配置
cd /var/www/file-transfer-assistant
node server.js
```

#### 2. Nginx配置错误

```bash
# 测试Nginx配置
sudo nginx -t

# 检查Nginx状态
sudo systemctl status nginx

# 查看Nginx错误日志
sudo tail -f /var/log/nginx/error.log
```

#### 3. 文件上传失败

```bash
# 检查uploads目录权限
ls -la /var/www/file-transfer-assistant/uploads

# 检查磁盘空间
df -h

# 检查Nginx上传大小限制
sudo grep client_max_body_size /etc/nginx/sites-available/file-transfer-assistant
```

#### 4. 防火墙问题

```bash
# 检查防火墙状态
sudo ufw status

# 检查端口监听
sudo netstat -tlnp | grep -E ':(80|443|3000)'

# 临时关闭防火墙测试
sudo ufw disable
```

### 日志分析

#### 应用日志

```bash
# 查看最近的错误
pm2 logs file-transfer-assistant --err --lines 50

# 查看特定时间的日志
grep "2024-01-01" /var/www/file-transfer-assistant/logs/combined.log
```

#### Nginx日志

```bash
# 分析访问日志
sudo awk '{print $1}' /var/log/nginx/file-transfer-assistant.access.log | sort | uniq -c | sort -nr

# 查找错误请求
sudo grep " 4[0-9][0-9] \| 5[0-9][0-9] " /var/log/nginx/file-transfer-assistant.access.log
```

## 备份和恢复

### 备份

```bash
#!/bin/bash
# 创建备份脚本

BACKUP_DIR="/backup/file-transfer-assistant"
DATE=$(date +%Y%m%d_%H%M%S)

# 创建备份目录
mkdir -p $BACKUP_DIR

# 备份应用文件
tar -czf $BACKUP_DIR/app_$DATE.tar.gz -C /var/www file-transfer-assistant

# 备份Nginx配置
cp /etc/nginx/sites-available/file-transfer-assistant $BACKUP_DIR/nginx_$DATE.conf

# 备份PM2配置
pm2 save
cp ~/.pm2/dump.pm2 $BACKUP_DIR/pm2_$DATE.dump

echo "备份完成: $BACKUP_DIR"
```

### 恢复

```bash
#!/bin/bash
# 恢复脚本

BACKUP_FILE="$1"

if [ -z "$BACKUP_FILE" ]; then
    echo "用法: $0 <backup_file.tar.gz>"
    exit 1
fi

# 停止服务
pm2 stop file-transfer-assistant
sudo systemctl stop nginx

# 恢复应用文件
sudo tar -xzf $BACKUP_FILE -C /var/www/

# 恢复权限
sudo chown -R $USER:www-data /var/www/file-transfer-assistant
sudo chmod -R 755 /var/www/file-transfer-assistant
sudo chmod -R 775 /var/www/file-transfer-assistant/uploads
sudo chmod -R 775 /var/www/file-transfer-assistant/logs

# 启动服务
sudo systemctl start nginx
pm2 start /var/www/file-transfer-assistant/ecosystem.config.js

echo "恢复完成"
```

## 性能优化

### 系统优化

```bash
# 调整文件描述符限制
echo "* soft nofile 65536" | sudo tee -a /etc/security/limits.conf
echo "* hard nofile 65536" | sudo tee -a /etc/security/limits.conf

# 调整内核参数
echo "net.core.somaxconn = 65536" | sudo tee -a /etc/sysctl.conf
echo "net.ipv4.tcp_max_syn_backlog = 65536" | sudo tee -a /etc/sysctl.conf
sudo sysctl -p
```

### Nginx优化

```nginx
# 在http块中添加
worker_processes auto;
worker_connections 1024;

# 启用gzip压缩
gzip on;
gzip_vary on;
gzip_min_length 1024;
gzip_types text/plain text/css text/xml text/javascript application/javascript application/xml+rss application/json;

# 缓存配置
open_file_cache max=1000 inactive=20s;
open_file_cache_valid 30s;
open_file_cache_min_uses 2;
open_file_cache_errors on;
```

### PM2优化

```javascript
// ecosystem.config.js
module.exports = {
  apps: [{
    name: 'file-transfer-assistant',
    script: 'server.js',
    instances: 'max', // 使用所有CPU核心
    exec_mode: 'cluster',
    max_memory_restart: '1G',
    node_args: '--max-old-space-size=1024',
    // 其他配置...
  }]
};
```

## 安全建议

### 系统安全

```bash
# 禁用root登录
sudo sed -i 's/PermitRootLogin yes/PermitRootLogin no/' /etc/ssh/sshd_config
sudo systemctl restart ssh

# 配置fail2ban
sudo apt install -y fail2ban
sudo systemctl enable fail2ban
sudo systemctl start fail2ban

# 自动安全更新
sudo apt install -y unattended-upgrades
sudo dpkg-reconfigure -plow unattended-upgrades
```

### 应用安全

1. **定期更新依赖**:
   ```bash
   cd /var/www/file-transfer-assistant
   npm audit
   npm update
   ```

2. **监控文件上传**:
   - 定期检查uploads目录
   - 监控异常大文件
   - 检查可疑文件类型

3. **访问控制**:
   - 配置IP白名单（如需要）
   - 设置访问频率限制
   - 监控异常访问模式

## 联系支持

如果您在部署过程中遇到问题，请：

1. 检查本文档的故障排除部分
2. 查看应用和系统日志
3. 确认系统要求是否满足
4. 联系技术支持并提供详细的错误信息

---

**注意**: 本文档基于Ubuntu 24.04 LTS系统编写，其他版本可能需要适当调整。建议在生产环境部署前先在测试环境验证。