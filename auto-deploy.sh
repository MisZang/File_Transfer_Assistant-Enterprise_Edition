#!/bin/bash

# 文件传输助手自动部署脚本
# 一键从GitHub下载并部署到服务器
# 专为 192.238.232.38:12979 环境优化
# 解决HTTPS和静态资源加载问题

set -e

# 脚本信息
SCRIPT_VERSION="1.0.0"
SCRIPT_NAME="File Transfer Assistant Auto Deploy"
GITHUB_REPO="https://github.com/MisZang/Simple-File-Transfer-Assistant.git"
RAW_BASE_URL="https://raw.githubusercontent.com/MisZang/Simple-File-Transfer-Assistant/main"

# 服务器配置
PROJECT_NAME="file-transfer-assistant"
APP_DIR="/opt/file-transfer-assistant"
HTTP_PORT=12979
HTTPS_PORT=443
EXTERNAL_IP="192.238.232.38"
INTERNAL_IP="172.16.0.35"

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m'

# 日志函数
log_info() { echo -e "${GREEN}[INFO]${NC} $1"; }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1"; }
log_step() { echo -e "${BLUE}[STEP]${NC} $1"; }
log_success() { echo -e "${GREEN}[SUCCESS]${NC} $1"; }
log_debug() { echo -e "${PURPLE}[DEBUG]${NC} $1"; }

# 显示横幅
show_banner() {
    echo -e "${CYAN}"
    echo "╔══════════════════════════════════════════════════════════════╗"
    echo "║                                                              ║"
    echo "║           文件传输助手 - 自动部署脚本                        ║"
    echo "║              File Transfer Assistant                         ║"
    echo "║                                                              ║"
    echo "║  版本: $SCRIPT_VERSION                                          ║"
    echo "║  目标: https://192.238.232.38                                ║"
    echo "║  功能: 一键部署 + HTTPS配置 + 静态资源优化                    ║"
    echo "║                                                              ║"
    echo "╚══════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
}

# 检查系统要求
check_requirements() {
    log_step "检查系统要求..."
    
    # 检查root权限
    if [[ $EUID -ne 0 ]]; then
        log_error "此脚本需要root权限运行"
        echo "请使用: curl -fsSL $RAW_BASE_URL/auto-deploy.sh | sudo bash"
        exit 1
    fi
    
    # 检查操作系统
    if [[ ! -f /etc/lsb-release ]] && [[ ! -f /etc/debian_version ]]; then
        log_error "此脚本仅支持Ubuntu/Debian系统"
        exit 1
    fi
    
    # 检查网络连接
    if ! ping -c 1 github.com &> /dev/null; then
        log_error "无法连接到GitHub，请检查网络连接"
        exit 1
    fi
    
    # 检查磁盘空间（至少2GB）
    AVAILABLE_SPACE=$(df / | awk 'NR==2 {print $4}')
    if [[ $AVAILABLE_SPACE -lt 2097152 ]]; then
        log_error "磁盘空间不足，至少需要2GB可用空间"
        exit 1
    fi
    
    log_success "系统要求检查通过"
}

# 安装系统依赖
install_system_dependencies() {
    log_step "安装系统依赖..."
    
    # 更新包列表
    apt update -qq
    
    # 安装基础工具
    apt install -y curl wget git unzip software-properties-common apt-transport-https ca-certificates gnupg lsb-release
    
    # 安装Nginx
    if ! command -v nginx &> /dev/null; then
        apt install -y nginx
        log_info "Nginx安装完成"
    else
        log_info "Nginx已安装"
    fi
    
    # 安装OpenSSL
    if ! command -v openssl &> /dev/null; then
        apt install -y openssl
        log_info "OpenSSL安装完成"
    else
        log_info "OpenSSL已安装"
    fi
    
    log_success "系统依赖安装完成"
}

# 安装Node.js
install_nodejs() {
    log_step "安装Node.js..."
    
    # 检查Node.js版本
    if command -v node &> /dev/null; then
        NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
        if [[ $NODE_VERSION -ge 18 ]]; then
            log_info "Node.js已安装且版本满足要求: $(node --version)"
            return
        else
            log_warn "Node.js版本过低，需要升级"
        fi
    fi
    
    # 添加NodeSource仓库
    curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
    
    # 安装Node.js
    apt-get install -y nodejs
    
    # 验证安装
    NODE_VERSION=$(node --version)
    NPM_VERSION=$(npm --version)
    
    log_success "Node.js安装完成: $NODE_VERSION"
    log_info "NPM版本: $NPM_VERSION"
}

# 安装PM2
install_pm2() {
    log_step "安装PM2进程管理器..."
    
    if command -v pm2 &> /dev/null; then
        log_info "PM2已安装: $(pm2 --version)"
        return
    fi
    
    # 全局安装PM2
    npm install -g pm2@latest
    
    # 设置开机自启
    pm2 startup systemd -u root --hp /root
    
    log_success "PM2安装完成"
}

# 下载并部署应用
deploy_application() {
    log_step "下载并部署应用..."
    
    # 备份现有安装
    if [[ -d $APP_DIR ]]; then
        BACKUP_DIR="${APP_DIR}.backup.$(date +%Y%m%d_%H%M%S)"
        log_warn "发现现有安装，备份到: $BACKUP_DIR"
        mv $APP_DIR $BACKUP_DIR
    fi
    
    # 创建应用目录
    mkdir -p $APP_DIR
    cd $APP_DIR
    
    # 克隆项目
    log_info "从GitHub克隆项目..."
    git clone $GITHUB_REPO . --depth=1
    
    # 安装依赖
    log_info "安装项目依赖..."
    npm install --production --silent
    
    # 创建必要目录
    mkdir -p uploads logs ssl
    
    # 设置权限
    chown -R root:root $APP_DIR
    chmod -R 755 $APP_DIR
    chmod 777 $APP_DIR/uploads
    
    log_success "应用部署完成"
}

# 生成SSL证书
generate_ssl_certificates() {
    log_step "生成SSL证书..."
    
    SSL_DIR="$APP_DIR/ssl"
    
    # 生成自签名证书
    openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
        -keyout "$SSL_DIR/server.key" \
        -out "$SSL_DIR/server.crt" \
        -subj "/C=CN/ST=Beijing/L=Beijing/O=FileTransferAssistant/OU=IT/CN=$EXTERNAL_IP" \
        -extensions v3_req \
        -config <(cat /etc/ssl/openssl.cnf <(printf "\n[v3_req]\nsubjectAltName=IP:$EXTERNAL_IP,IP:$INTERNAL_IP"))
    
    # 设置证书权限
    chmod 600 "$SSL_DIR/server.key"
    chmod 644 "$SSL_DIR/server.crt"
    
    # 验证证书
    if openssl x509 -in "$SSL_DIR/server.crt" -text -noout | grep -q "$EXTERNAL_IP"; then
        log_success "SSL证书生成成功"
    else
        log_error "SSL证书生成失败"
        exit 1
    fi
}

# 配置应用环境
configure_application() {
    log_step "配置应用环境..."
    
    # 创建环境配置文件
    cat > $APP_DIR/.env << EOF
# ================================
# 文件传输助手 - 生产环境配置
# 自动生成于: $(date)
# ================================

# 服务器基础配置
PORT=$HTTP_PORT
HTTPS_PORT=$HTTPS_PORT
HOST=0.0.0.0
NODE_ENV=production

# HTTPS配置
ENABLE_HTTPS=true
SSL_CERT_PATH=./ssl/server.crt
SSL_KEY_PATH=./ssl/server.key
FORCE_HTTPS=false
ENABLE_HSTS=true
HSTS_MAX_AGE=31536000

# 文件存储配置
UPLOAD_DIR=./uploads
TEMP_DIR=/tmp
FILE_RETENTION_TIME=86400000
MAX_FILE_SIZE=104857600
MAX_FILES=10

# 安全配置
BLOCKED_EXTENSIONS=.exe,.bat,.cmd,.com,.pif,.scr,.vbs,.msi
ALLOWED_ORIGINS=*
RATE_LIMIT_MAX=200
RATE_LIMIT_WINDOW=60000
MAX_FILENAME_LENGTH=255

# 日志配置
LOG_LEVEL=info
LOG_DIR=./logs
ENABLE_CONSOLE_LOG=true
ENABLE_FILE_LOG=true
ENABLE_ACCESS_LOG=true
MAX_LOG_SIZE=10485760
MAX_LOG_FILES=5

# 性能配置
ENABLE_COMPRESSION=true
STATIC_CACHE_TIME=3600
UPLOAD_TIMEOUT=300000
BODY_LIMIT=115343360

# 清理任务配置
CLEANUP_ENABLED=true
CLEANUP_SCHEDULE=0 2 * * *
MIN_DISK_SPACE=1073741824

# 监控配置
ENABLE_HEALTH_CHECK=true
HEALTH_CHECK_PATH=/health
ENABLE_METRICS=true
METRICS_PATH=/metrics
EOF
    
    log_success "应用环境配置完成"
}

# 配置Nginx
configure_nginx() {
    log_step "配置Nginx反向代理..."
    
    # 创建Nginx配置文件
    cat > /etc/nginx/sites-available/$PROJECT_NAME << 'EOF'
# 文件传输助手 Nginx 配置
# 优化HTTPS和静态资源加载

# HTTP服务器 - 重定向到HTTPS
server {
    listen 80;
    listen [::]:80;
    server_name 192.238.232.38;
    
    # 安全头
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    
    # 重定向到HTTPS
    location / {
        return 301 https://$server_name$request_uri;
    }
    
    # Let's Encrypt验证（如果需要）
    location /.well-known/acme-challenge/ {
        root /var/www/html;
    }
}

# HTTPS服务器
server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name 192.238.232.38;
    
    # SSL配置
    ssl_certificate /opt/file-transfer-assistant/ssl/server.crt;
    ssl_certificate_key /opt/file-transfer-assistant/ssl/server.key;
    
    # SSL安全配置
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES128-GCM-SHA256:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-RSA-AES128-SHA256:ECDHE-RSA-AES256-SHA384;
    ssl_prefer_server_ciphers on;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;
    ssl_stapling on;
    ssl_stapling_verify on;
    
    # 安全头
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;
    add_header X-Frame-Options DENY always;
    add_header X-Content-Type-Options nosniff always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    
    # Gzip压缩
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css text/xml text/javascript application/javascript application/xml+rss application/json;
    
    # 静态资源优化 - 解决CSS/JS加载问题
    location ~* \.(css|js|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot|map)$ {
        proxy_pass http://127.0.0.1:12979;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # 缓存设置
        expires 1y;
        add_header Cache-Control "public, immutable";
        
        # 解决跨域问题
        add_header Access-Control-Allow-Origin "*" always;
        add_header Access-Control-Allow-Methods "GET, POST, OPTIONS" always;
        add_header Access-Control-Allow-Headers "DNT,User-Agent,X-Requested-With,If-Modified-Since,Cache-Control,Content-Type,Range" always;
        
        # 预检请求处理
        if ($request_method = 'OPTIONS') {
            add_header Access-Control-Allow-Origin "*";
            add_header Access-Control-Allow-Methods "GET, POST, OPTIONS";
            add_header Access-Control-Allow-Headers "DNT,User-Agent,X-Requested-With,If-Modified-Since,Cache-Control,Content-Type,Range";
            add_header Access-Control-Max-Age 1728000;
            add_header Content-Type "text/plain; charset=utf-8";
            add_header Content-Length 0;
            return 204;
        }
    }
    
    # API请求
    location /api/ {
        proxy_pass http://127.0.0.1:12979;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # 文件上传大小限制
        client_max_body_size 110M;
        
        # 超时设置
        proxy_connect_timeout 60s;
        proxy_send_timeout 300s;
        proxy_read_timeout 300s;
        
        # 缓冲设置
        proxy_buffering off;
        proxy_request_buffering off;
    }
    
    # 健康检查和监控
    location ~ ^/(health|metrics)$ {
        proxy_pass http://127.0.0.1:12979;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        access_log off;
    }
    
    # 主页面和其他请求
    location / {
        proxy_pass http://127.0.0.1:12979;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # WebSocket支持
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        
        # 缓存设置
        proxy_cache_bypass $http_upgrade;
    }
    
    # 错误页面
    error_page 404 /404.html;
    error_page 500 502 503 504 /50x.html;
    
    # 访问日志
    access_log /var/log/nginx/file-transfer-assistant.access.log;
    error_log /var/log/nginx/file-transfer-assistant.error.log;
}
EOF
    
    # 启用站点
    ln -sf /etc/nginx/sites-available/$PROJECT_NAME /etc/nginx/sites-enabled/
    
    # 删除默认站点
    rm -f /etc/nginx/sites-enabled/default
    
    # 测试Nginx配置
    if nginx -t; then
        log_success "Nginx配置验证通过"
    else
        log_error "Nginx配置验证失败"
        exit 1
    fi
}

# 配置防火墙
configure_firewall() {
    log_step "配置防火墙规则..."
    
    # 检查UFW是否安装
    if ! command -v ufw &> /dev/null; then
        apt install -y ufw
    fi
    
    # 配置防火墙规则
    ufw --force reset
    ufw default deny incoming
    ufw default allow outgoing
    
    # 允许必要端口
    ufw allow 22/tcp comment 'SSH'
    ufw allow 80/tcp comment 'HTTP'
    ufw allow 443/tcp comment 'HTTPS'
    ufw allow $HTTP_PORT/tcp comment 'App Internal'
    
    # 启用防火墙
    ufw --force enable
    
    log_success "防火墙配置完成"
}

# 启动服务
start_services() {
    log_step "启动服务..."
    
    cd $APP_DIR
    
    # 停止现有PM2进程
    pm2 delete $PROJECT_NAME 2>/dev/null || true
    
    # 启动应用
    pm2 start server.js --name $PROJECT_NAME --max-memory-restart 500M
    
    # 保存PM2配置
    pm2 save
    
    # 重启并启用Nginx
    systemctl restart nginx
    systemctl enable nginx
    
    log_success "服务启动完成"
}

# 验证部署
verify_deployment() {
    log_step "验证部署状态..."
    
    # 等待服务启动
    sleep 5
    
    # 检查PM2状态
    if pm2 list | grep -q "$PROJECT_NAME.*online"; then
        log_success "应用服务运行正常"
    else
        log_error "应用服务启动失败"
        pm2 logs $PROJECT_NAME --lines 20
        exit 1
    fi
    
    # 检查端口监听
    if netstat -tlnp | grep -q ":$HTTP_PORT.*LISTEN"; then
        log_success "HTTP端口 $HTTP_PORT 监听正常"
    else
        log_error "HTTP端口 $HTTP_PORT 未正常监听"
        exit 1
    fi
    
    if netstat -tlnp | grep -q ":443.*LISTEN"; then
        log_success "HTTPS端口 443 监听正常"
    else
        log_warn "HTTPS端口 443 未监听（可能由应用内部处理）"
    fi
    
    # 测试HTTP响应
    if curl -s -o /dev/null -w "%{http_code}" http://localhost:$HTTP_PORT | grep -qE "200|301|302"; then
        log_success "HTTP服务响应正常"
    else
        log_error "HTTP服务响应异常"
        exit 1
    fi
    
    # 测试HTTPS响应（忽略证书验证）
    if curl -k -s -o /dev/null -w "%{http_code}" https://localhost | grep -qE "200|301|302"; then
        log_success "HTTPS服务响应正常"
    else
        log_warn "HTTPS服务响应可能异常，请手动检查"
    fi
    
    log_success "部署验证完成"
}

# 显示部署结果
show_deployment_result() {
    echo -e "\n${GREEN}╔══════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${GREEN}║                    🎉 部署成功完成！ 🎉                      ║${NC}"
    echo -e "${GREEN}╚══════════════════════════════════════════════════════════════╝${NC}\n"
    
    echo -e "${BLUE}📍 访问地址:${NC}"
    echo -e "   🔒 HTTPS: ${GREEN}https://$EXTERNAL_IP${NC} (推荐)"
    echo -e "   🌐 HTTP:  ${YELLOW}http://$EXTERNAL_IP:$HTTP_PORT${NC} (自动重定向到HTTPS)"
    echo -e "   🏠 内网:  ${CYAN}http://$INTERNAL_IP:$HTTP_PORT${NC}\n"
    
    echo -e "${BLUE}🛠️  管理命令:${NC}"
    echo -e "   查看状态: ${GREEN}pm2 status${NC}"
    echo -e "   查看日志: ${GREEN}pm2 logs $PROJECT_NAME${NC}"
    echo -e "   重启应用: ${GREEN}pm2 restart $PROJECT_NAME${NC}"
    echo -e "   停止应用: ${GREEN}pm2 stop $PROJECT_NAME${NC}"
    echo -e "   重启Nginx: ${GREEN}systemctl restart nginx${NC}\n"
    
    echo -e "${BLUE}📁 重要文件:${NC}"
    echo -e "   应用目录: ${CYAN}$APP_DIR${NC}"
    echo -e "   配置文件: ${CYAN}$APP_DIR/.env${NC}"
    echo -e "   SSL证书: ${CYAN}$APP_DIR/ssl/${NC}"
    echo -e "   Nginx配置: ${CYAN}/etc/nginx/sites-available/$PROJECT_NAME${NC}\n"
    
    echo -e "${YELLOW}⚠️  重要提醒:${NC}"
    echo -e "   1. 首次访问HTTPS需要接受自签名证书警告"
    echo -e "   2. CSS和JS资源现在应该可以正常加载"
    echo -e "   3. 文件会在24小时后自动删除"
    echo -e "   4. 建议定期检查服务状态和日志\n"
    
    echo -e "${BLUE}🔧 故障排除:${NC}"
    echo -e "   如果遇到问题，请运行: ${GREEN}pm2 logs $PROJECT_NAME${NC}"
    echo -e "   查看Nginx日志: ${GREEN}tail -f /var/log/nginx/error.log${NC}\n"
    
    echo -e "${GREEN}✅ 部署完成！请访问 https://$EXTERNAL_IP 开始使用${NC}\n"
}

# 清理函数
cleanup() {
    if [[ $? -ne 0 ]]; then
        log_error "部署过程中发生错误"
        echo -e "\n${RED}🔧 故障排除建议:${NC}"
        echo -e "1. 检查网络连接: ping github.com"
        echo -e "2. 检查系统日志: journalctl -xe"
        echo -e "3. 检查应用日志: pm2 logs $PROJECT_NAME"
        echo -e "4. 重新运行脚本: curl -fsSL $RAW_BASE_URL/auto-deploy.sh | sudo bash\n"
    fi
}

# 主函数
main() {
    # 设置错误处理
    trap cleanup EXIT
    
    # 显示横幅
    show_banner
    
    # 执行部署步骤
    check_requirements
    install_system_dependencies
    install_nodejs
    install_pm2
    deploy_application
    generate_ssl_certificates
    configure_application
    configure_nginx
    configure_firewall
    start_services
    verify_deployment
    show_deployment_result
    
    # 移除错误处理
    trap - EXIT
}

# 执行主函数
main "$@"