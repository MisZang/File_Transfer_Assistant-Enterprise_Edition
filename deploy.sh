#!/bin/bash

# 文件传输助手一键部署脚本
# 支持HTTPS配置，解决CSS/JS加载问题
# 适用于Ubuntu/CentOS服务器

set -e  # 遇到错误立即退出

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 配置变量
PROJECT_NAME="file-transfer-assistant"
GITHUB_REPO="https://github.com/MisZang/Simple-File-Transfer-Assistant.git"
APP_DIR="/opt/${PROJECT_NAME}"
HTTP_PORT=12979
HTTPS_PORT=443
EXTERNAL_IP="192.238.232.38"
INTERNAL_IP="172.16.0.35"
DOMAIN="${EXTERNAL_IP}"  # 可以替换为实际域名

# 日志函数
log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

log_step() {
    echo -e "${BLUE}[STEP]${NC} $1"
}

# 检查是否为root用户
check_root() {
    if [[ $EUID -ne 0 ]]; then
        log_error "此脚本需要root权限运行"
        log_info "请使用: sudo $0"
        exit 1
    fi
}

# 检测操作系统
detect_os() {
    if [[ -f /etc/redhat-release ]]; then
        OS="centos"
        PKG_MANAGER="yum"
    elif [[ -f /etc/lsb-release ]]; then
        OS="ubuntu"
        PKG_MANAGER="apt"
    else
        log_error "不支持的操作系统"
        exit 1
    fi
    log_info "检测到操作系统: $OS"
}

# 更新系统包
update_system() {
    log_step "更新系统包..."
    if [[ $OS == "ubuntu" ]]; then
        apt update && apt upgrade -y
    elif [[ $OS == "centos" ]]; then
        yum update -y
    fi
}

# 安装基础依赖
install_dependencies() {
    log_step "安装基础依赖..."
    
    if [[ $OS == "ubuntu" ]]; then
        apt install -y curl wget git unzip nginx openssl
    elif [[ $OS == "centos" ]]; then
        yum install -y curl wget git unzip nginx openssl
    fi
}

# 安装Node.js
install_nodejs() {
    log_step "安装Node.js..."
    
    # 检查Node.js是否已安装
    if command -v node &> /dev/null; then
        NODE_VERSION=$(node --version)
        log_info "Node.js已安装: $NODE_VERSION"
        
        # 检查版本是否满足要求
        if [[ $(echo $NODE_VERSION | cut -d'v' -f2 | cut -d'.' -f1) -ge 18 ]]; then
            log_info "Node.js版本满足要求"
            return
        else
            log_warn "Node.js版本过低，需要升级"
        fi
    fi
    
    # 安装Node.js 18.x
    curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
    if [[ $OS == "ubuntu" ]]; then
        apt-get install -y nodejs
    elif [[ $OS == "centos" ]]; then
        yum install -y nodejs npm
    fi
    
    # 验证安装
    node --version
    npm --version
}

# 安装PM2
install_pm2() {
    log_step "安装PM2进程管理器..."
    
    if ! command -v pm2 &> /dev/null; then
        npm install -g pm2
        pm2 startup
        log_info "PM2安装完成"
    else
        log_info "PM2已安装"
    fi
}

# 下载项目代码
download_project() {
    log_step "下载项目代码..."
    
    # 如果目录存在，先备份
    if [[ -d $APP_DIR ]]; then
        log_warn "发现现有安装，创建备份..."
        mv $APP_DIR "${APP_DIR}.backup.$(date +%Y%m%d_%H%M%S)"
    fi
    
    # 创建应用目录
    mkdir -p $APP_DIR
    cd $APP_DIR
    
    # 克隆项目
    git clone $GITHUB_REPO .
    
    log_info "项目代码下载完成"
}

# 安装项目依赖
install_project_dependencies() {
    log_step "安装项目依赖..."
    
    cd $APP_DIR
    npm install --production
    
    log_info "项目依赖安装完成"
}

# 生成SSL证书
generate_ssl_certificate() {
    log_step "生成SSL证书..."
    
    SSL_DIR="$APP_DIR/ssl"
    mkdir -p $SSL_DIR
    
    # 生成私钥
    openssl genrsa -out "$SSL_DIR/server.key" 2048
    
    # 生成证书签名请求
    openssl req -new -key "$SSL_DIR/server.key" -out "$SSL_DIR/server.csr" -subj "/C=CN/ST=Beijing/L=Beijing/O=FileTransfer/OU=IT/CN=$DOMAIN"
    
    # 生成自签名证书
    openssl x509 -req -days 365 -in "$SSL_DIR/server.csr" -signkey "$SSL_DIR/server.key" -out "$SSL_DIR/server.crt"
    
    # 设置权限
    chmod 600 "$SSL_DIR/server.key"
    chmod 644 "$SSL_DIR/server.crt"
    
    log_info "SSL证书生成完成"
}

# 配置环境变量
configure_environment() {
    log_step "配置环境变量..."
    
    cd $APP_DIR
    
    # 创建.env文件
    cat > .env << EOF
# 服务器配置
PORT=$HTTP_PORT
HTTPS_PORT=$HTTPS_PORT
HOST=0.0.0.0
NODE_ENV=production

# HTTPS配置
ENABLE_HTTPS=true
SSL_CERT_PATH=./ssl/server.crt
SSL_KEY_PATH=./ssl/server.key
FORCE_HTTPS=true

# 安全配置
ENABLE_HSTS=true
HSTS_MAX_AGE=31536000
HSTS_INCLUDE_SUBDOMAINS=false

# 文件存储配置
UPLOAD_DIR=./uploads
FILE_RETENTION_TIME=86400000
MAX_FILE_SIZE=104857600
MAX_FILES=10

# 安全限制
BLOCKED_EXTENSIONS=.exe,.bat,.cmd,.com,.pif,.scr,.vbs,.js
RATE_LIMIT_MAX=100
RATE_LIMIT_WINDOW=60000

# 日志配置
LOG_LEVEL=info
LOG_DIR=./logs
ENABLE_CONSOLE_LOG=true
ENABLE_FILE_LOG=true

# 清理任务
CLEANUP_ENABLED=true
CLEANUP_SCHEDULE=0 0 * * *

# 监控配置
ENABLE_HEALTH_CHECK=true
ENABLE_METRICS=true
EOF
    
    log_info "环境变量配置完成"
}

# 配置Nginx反向代理
configure_nginx() {
    log_step "配置Nginx反向代理..."
    
    # 创建Nginx配置文件
    cat > /etc/nginx/sites-available/$PROJECT_NAME << EOF
server {
    listen 80;
    server_name $DOMAIN $EXTERNAL_IP;
    
    # 强制重定向到HTTPS
    return 301 https://\$server_name\$request_uri;
}

server {
    listen 443 ssl http2;
    server_name $DOMAIN $EXTERNAL_IP;
    
    # SSL配置
    ssl_certificate $APP_DIR/ssl/server.crt;
    ssl_certificate_key $APP_DIR/ssl/server.key;
    
    # SSL安全配置
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES128-GCM-SHA256:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-RSA-AES128-SHA256:ECDHE-RSA-AES256-SHA384;
    ssl_prefer_server_ciphers on;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;
    
    # HSTS
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    
    # 安全头
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";
    
    # 静态文件缓存
    location ~* \.(css|js|png|jpg|jpeg|gif|ico|svg)\$ {
        proxy_pass http://127.0.0.1:$HTTP_PORT;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
    
    # 主要代理配置
    location / {
        proxy_pass http://127.0.0.1:$HTTP_PORT;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        
        # WebSocket支持
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        
        # 超时配置
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
        
        # 文件上传大小限制
        client_max_body_size 110M;
    }
}
EOF
    
    # 启用站点
    if [[ $OS == "ubuntu" ]]; then
        ln -sf /etc/nginx/sites-available/$PROJECT_NAME /etc/nginx/sites-enabled/
        # 删除默认站点
        rm -f /etc/nginx/sites-enabled/default
    elif [[ $OS == "centos" ]]; then
        ln -sf /etc/nginx/sites-available/$PROJECT_NAME /etc/nginx/conf.d/$PROJECT_NAME.conf
    fi
    
    # 测试Nginx配置
    nginx -t
    
    log_info "Nginx配置完成"
}

# 配置防火墙
configure_firewall() {
    log_step "配置防火墙..."
    
    if command -v ufw &> /dev/null; then
        # Ubuntu UFW
        ufw allow 22/tcp
        ufw allow 80/tcp
        ufw allow 443/tcp
        ufw allow $HTTP_PORT/tcp
        ufw --force enable
    elif command -v firewall-cmd &> /dev/null; then
        # CentOS firewalld
        firewall-cmd --permanent --add-port=22/tcp
        firewall-cmd --permanent --add-port=80/tcp
        firewall-cmd --permanent --add-port=443/tcp
        firewall-cmd --permanent --add-port=$HTTP_PORT/tcp
        firewall-cmd --reload
    else
        log_warn "未检测到防火墙管理工具，请手动配置防火墙"
    fi
    
    log_info "防火墙配置完成"
}

# 启动服务
start_services() {
    log_step "启动服务..."
    
    cd $APP_DIR
    
    # 停止现有的PM2进程
    pm2 delete $PROJECT_NAME 2>/dev/null || true
    
    # 启动应用
    pm2 start server.js --name $PROJECT_NAME
    pm2 save
    
    # 重启Nginx
    systemctl restart nginx
    systemctl enable nginx
    
    log_info "服务启动完成"
}

# 验证部署
verify_deployment() {
    log_step "验证部署..."
    
    # 等待服务启动
    sleep 5
    
    # 检查PM2状态
    pm2 status
    
    # 检查端口监听
    if netstat -tlnp | grep :$HTTP_PORT > /dev/null; then
        log_info "HTTP服务正常运行在端口 $HTTP_PORT"
    else
        log_error "HTTP服务未正常启动"
    fi
    
    if netstat -tlnp | grep :443 > /dev/null; then
        log_info "HTTPS服务正常运行在端口 443"
    else
        log_warn "HTTPS服务未正常启动"
    fi
    
    # 测试HTTP响应
    if curl -s -o /dev/null -w "%{http_code}" http://localhost:$HTTP_PORT | grep -q "200\|301\|302"; then
        log_info "HTTP服务响应正常"
    else
        log_error "HTTP服务响应异常"
    fi
    
    log_info "部署验证完成"
}

# 显示部署信息
show_deployment_info() {
    log_step "部署完成！"
    
    echo -e "${GREEN}===========================================${NC}"
    echo -e "${GREEN}    文件传输助手部署成功！${NC}"
    echo -e "${GREEN}===========================================${NC}"
    echo -e "${BLUE}访问地址:${NC}"
    echo -e "  HTTP:  http://$EXTERNAL_IP:$HTTP_PORT"
    echo -e "  HTTPS: https://$EXTERNAL_IP"
    echo -e "  内网:  http://$INTERNAL_IP:$HTTP_PORT"
    echo ""
    echo -e "${BLUE}管理命令:${NC}"
    echo -e "  查看状态: pm2 status"
    echo -e "  查看日志: pm2 logs $PROJECT_NAME"
    echo -e "  重启服务: pm2 restart $PROJECT_NAME"
    echo -e "  停止服务: pm2 stop $PROJECT_NAME"
    echo ""
    echo -e "${BLUE}配置文件:${NC}"
    echo -e "  应用目录: $APP_DIR"
    echo -e "  配置文件: $APP_DIR/.env"
    echo -e "  SSL证书: $APP_DIR/ssl/"
    echo -e "  Nginx配置: /etc/nginx/sites-available/$PROJECT_NAME"
    echo ""
    echo -e "${YELLOW}注意事项:${NC}"
    echo -e "  1. 首次访问HTTPS可能需要接受自签名证书警告"
    echo -e "  2. 文件将在24小时后自动删除"
    echo -e "  3. 建议定期备份重要数据"
    echo -e "${GREEN}===========================================${NC}"
}

# 主函数
main() {
    log_info "开始部署文件传输助手..."
    
    check_root
    detect_os
    update_system
    install_dependencies
    install_nodejs
    install_pm2
    download_project
    install_project_dependencies
    generate_ssl_certificate
    configure_environment
    configure_nginx
    configure_firewall
    start_services
    verify_deployment
    show_deployment_info
    
    log_info "部署完成！"
}

# 错误处理
trap 'log_error "部署过程中发生错误，请检查日志"; exit 1' ERR

# 执行主函数
main "$@"