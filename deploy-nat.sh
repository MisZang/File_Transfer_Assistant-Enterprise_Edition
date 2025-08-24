#!/bin/bash

# 文件传输助手 - Ubuntu 24.04 LTS NAT环境一键部署脚本
# 适用于NAT转发环境：内网IP 172.16.0.35 -> 公网IP 192.238.232.38
# 作者: AI Assistant
# 版本: 1.0
# 日期: $(date +%Y-%m-%d)

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 日志函数
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# NAT环境配置
INTERNAL_IP="172.16.0.35"
EXTERNAL_IP="192.238.232.38"
APP_PORT="3000"
NGINX_PORT="80"

# 项目配置
GITHUB_REPO="https://github.com/MisZang/Simple-File-Transfer-Assistant.git"
PROJECT_NAME="Simple-File-Transfer-Assistant"
TEMP_DIR="/tmp/file-transfer-assistant-deploy"

# 检查是否为root用户
check_root() {
    if [[ $EUID -ne 0 ]]; then
        log_error "此脚本需要root权限运行"
        log_info "请使用: sudo bash $0"
        exit 1
    fi
    log_success "Root权限检查通过"
}

# 检查系统版本
check_system() {
    if [[ ! -f /etc/os-release ]]; then
        log_error "无法检测系统版本"
        exit 1
    fi
    
    source /etc/os-release
    
    if [[ "$ID" != "ubuntu" ]]; then
        log_warning "检测到非Ubuntu系统: $ID"
        log_warning "脚本主要针对Ubuntu 24.04 LTS优化，其他系统可能需要手动调整"
    fi
    
    if [[ "$VERSION_ID" != "24.04" ]]; then
        log_warning "检测到Ubuntu版本: $VERSION_ID (推荐: 24.04)"
        log_warning "继续安装可能遇到兼容性问题"
    fi
    
    log_success "系统检查完成: $PRETTY_NAME"
}

# 更新系统
update_system() {
    log_info "更新系统包..."
    apt update -y
    apt upgrade -y
    log_success "系统更新完成"
}

# 安装基础依赖
install_dependencies() {
    log_info "安装基础依赖..."
    apt install -y curl wget git unzip software-properties-common \
                   build-essential apt-transport-https ca-certificates \
                   gnupg lsb-release ufw net-tools
    log_success "基础依赖安装完成"
}

# 下载项目文件
download_project() {
    log_info "从GitHub下载项目文件..."
    
    # 清理临时目录
    if [[ -d "$TEMP_DIR" ]]; then
        rm -rf "$TEMP_DIR"
    fi
    
    # 创建临时目录
    mkdir -p "$TEMP_DIR"
    cd "$TEMP_DIR"
    
    # 克隆项目
    log_info "正在克隆项目: $GITHUB_REPO"
    if git clone "$GITHUB_REPO" "$PROJECT_NAME"; then
        log_success "项目下载成功"
    else
        log_error "项目下载失败，请检查网络连接和仓库地址"
        exit 1
    fi
    
    # 验证关键文件
    PROJECT_PATH="$TEMP_DIR/$PROJECT_NAME"
    if [[ ! -f "$PROJECT_PATH/package.json" ]]; then
        log_error "下载的项目缺少package.json文件"
        exit 1
    fi
    
    if [[ ! -f "$PROJECT_PATH/server.js" ]]; then
        log_error "下载的项目缺少server.js文件"
        exit 1
    fi
    
    log_success "项目文件验证通过"
}

# 安装Node.js
install_nodejs() {
    log_info "安装Node.js..."
    
    # 检查是否已安装
    if command -v node &> /dev/null; then
        NODE_VERSION=$(node --version)
        log_info "检测到已安装的Node.js版本: $NODE_VERSION"
        
        # 检查版本是否满足要求 (>= 18.0.0)
        MAJOR_VERSION=$(echo $NODE_VERSION | cut -d'.' -f1 | sed 's/v//')
        if [[ $MAJOR_VERSION -ge 18 ]]; then
            log_success "Node.js版本满足要求，跳过安装"
            return 0
        else
            log_warning "Node.js版本过低，需要升级"
        fi
    fi
    
    # 安装Node.js 20.x LTS
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
    apt install -y nodejs
    
    # 验证安装
    if command -v node &> /dev/null && command -v npm &> /dev/null; then
        log_success "Node.js安装成功: $(node --version)"
        log_success "npm版本: $(npm --version)"
    else
        log_error "Node.js安装失败"
        exit 1
    fi
}

# 安装PM2
install_pm2() {
    log_info "安装PM2进程管理器..."
    
    if command -v pm2 &> /dev/null; then
        log_info "检测到已安装的PM2: $(pm2 --version)"
        log_success "PM2已存在，跳过安装"
        return 0
    fi
    
    npm install -g pm2
    
    # 验证安装
    if command -v pm2 &> /dev/null; then
        log_success "PM2安装成功: $(pm2 --version)"
        
        # 设置PM2开机自启
        pm2 startup
        log_success "PM2开机自启设置完成"
    else
        log_error "PM2安装失败"
        exit 1
    fi
}

# 安装Nginx
install_nginx() {
    log_info "安装Nginx..."
    
    if command -v nginx &> /dev/null; then
        log_info "检测到已安装的Nginx: $(nginx -v 2>&1 | cut -d' ' -f3)"
        log_success "Nginx已存在，跳过安装"
        return 0
    fi
    
    apt install -y nginx
    
    # 启动并设置开机自启
    systemctl start nginx
    systemctl enable nginx
    
    # 验证安装
    if systemctl is-active --quiet nginx; then
        log_success "Nginx安装并启动成功"
    else
        log_error "Nginx安装失败或启动失败"
        exit 1
    fi
}

# 配置防火墙
setup_firewall() {
    log_info "配置防火墙..."
    
    # 重置UFW规则
    ufw --force reset
    
    # 设置默认策略
    ufw default deny incoming
    ufw default allow outgoing
    
    # 允许SSH (端口22)
    ufw allow 22/tcp
    
    # 允许HTTP (端口80)
    ufw allow 80/tcp
    
    # 允许HTTPS (端口443)
    ufw allow 443/tcp
    
    # 允许应用端口 (端口3000) - 仅本地访问
    ufw allow from 127.0.0.1 to any port 3000
    ufw allow from $INTERNAL_IP to any port 3000
    
    # 启用防火墙
    ufw --force enable
    
    log_success "防火墙配置完成"
    ufw status
}

# 设置应用环境
setup_app_environment() {
    log_info "设置应用环境..."
    
    # 创建应用目录
    APP_DIR="/var/www/file-transfer-assistant"
    
    if [[ -d "$APP_DIR" ]]; then
        log_warning "应用目录已存在，备份旧版本..."
        mv "$APP_DIR" "${APP_DIR}.backup.$(date +%Y%m%d_%H%M%S)"
    fi
    
    mkdir -p "$APP_DIR"
    
    # 复制下载的应用文件
    PROJECT_PATH="$TEMP_DIR/$PROJECT_NAME"
    
    if [[ -d "$PROJECT_PATH" ]]; then
        log_info "从下载目录复制应用文件..."
        cp -r "$PROJECT_PATH"/* "$APP_DIR/"
        
        # 复制隐藏文件（如.gitignore等）
        cp -r "$PROJECT_PATH"/.[^.]* "$APP_DIR/" 2>/dev/null || true
    else
        log_error "未找到下载的项目文件，请检查下载步骤"
        exit 1
    fi
    
    # 创建必要的目录
    mkdir -p "$APP_DIR/uploads"
    mkdir -p "$APP_DIR/logs"
    mkdir -p "$APP_DIR/config"
    
    # 设置目录权限
    chown -R www-data:www-data "$APP_DIR"
    chmod -R 755 "$APP_DIR"
    chmod -R 777 "$APP_DIR/uploads"
    chmod -R 755 "$APP_DIR/logs"
    
    # 清理临时目录
    log_info "清理临时文件..."
    rm -rf "$TEMP_DIR"
    
    log_success "应用环境设置完成"
}

# 安装应用依赖
install_app_dependencies() {
    log_info "安装应用依赖..."
    
    cd "/var/www/file-transfer-assistant"
    
    # 安装依赖
    npm install --production
    
    log_success "应用依赖安装完成"
}

# 配置Nginx (NAT环境优化)
setup_nginx_config() {
    log_info "配置Nginx (NAT环境优化)..."
    
    # 创建Nginx配置文件
    cat > /etc/nginx/sites-available/file-transfer-assistant << EOF
server {
    listen 80;
    server_name $EXTERNAL_IP $INTERNAL_IP localhost;
    
    # 客户端最大上传大小
    client_max_body_size 100M;
    
    # 超时设置
    client_body_timeout 60s;
    client_header_timeout 60s;
    
    # 真实IP获取 (NAT环境)
    real_ip_header X-Forwarded-For;
    real_ip_recursive on;
    set_real_ip_from 10.0.0.0/8;
    set_real_ip_from 172.16.0.0/12;
    set_real_ip_from 192.168.0.0/16;
    set_real_ip_from 127.0.0.1;
    
    # 静态文件服务
    location /static/ {
        alias /var/www/file-transfer-assistant/public/;
        expires 1d;
        add_header Cache-Control "public, immutable";
    }
    
    # 上传文件访问
    location /uploads/ {
        alias /var/www/file-transfer-assistant/uploads/;
        expires 1h;
        add_header Cache-Control "public";
    }
    
    # API和动态内容代理
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header X-Forwarded-Host \$host;
        proxy_set_header X-Forwarded-Port \$server_port;
        
        # NAT环境特殊配置
        proxy_set_header X-External-IP $EXTERNAL_IP;
        proxy_set_header X-Internal-IP $INTERNAL_IP;
        
        proxy_cache_bypass \$http_upgrade;
        proxy_redirect off;
        
        # 超时设置
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }
    
    # 健康检查端点
    location /health {
        proxy_pass http://127.0.0.1:3000/api/health;
        access_log off;
    }
    
    # 日志配置
    access_log /var/log/nginx/file-transfer-assistant.access.log;
    error_log /var/log/nginx/file-transfer-assistant.error.log;
    
    # 安全头
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
}
EOF
    
    # 启用站点
    ln -sf /etc/nginx/sites-available/file-transfer-assistant /etc/nginx/sites-enabled/
    
    # 禁用默认站点
    rm -f /etc/nginx/sites-enabled/default
    
    # 测试配置
    if nginx -t; then
        log_success "Nginx配置测试通过"
        systemctl reload nginx
        log_success "Nginx配置重载完成"
    else
        log_error "Nginx配置测试失败"
        exit 1
    fi
}

# 配置PM2
setup_pm2_config() {
    log_info "配置PM2..."
    
    # 创建PM2配置文件
    cat > /var/www/file-transfer-assistant/ecosystem.config.js << EOF
module.exports = {
  apps: [{
    name: 'file-transfer-assistant',
    script: './app.js',
    cwd: '/var/www/file-transfer-assistant',
    instances: 1,
    exec_mode: 'fork',
    env: {
      NODE_ENV: 'production',
      PORT: 3000,
      INTERNAL_IP: '$INTERNAL_IP',
      EXTERNAL_IP: '$EXTERNAL_IP'
    },
    log_file: '/var/www/file-transfer-assistant/logs/combined.log',
    out_file: '/var/www/file-transfer-assistant/logs/out.log',
    error_file: '/var/www/file-transfer-assistant/logs/error.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    merge_logs: true,
    max_restarts: 10,
    min_uptime: '10s',
    max_memory_restart: '500M',
    restart_delay: 4000,
    autorestart: true,
    watch: false
  }]
};
EOF
    
    log_success "PM2配置完成"
}

# 启动应用
start_application() {
    log_info "启动应用..."
    
    cd "/var/www/file-transfer-assistant"
    
    # 停止可能存在的进程
    pm2 delete file-transfer-assistant 2>/dev/null || true
    
    # 启动应用
    pm2 start ecosystem.config.js
    
    # 保存PM2配置
    pm2 save
    
    # 等待应用启动
    sleep 5
    
    # 检查应用状态
    if pm2 list | grep -q "file-transfer-assistant.*online"; then
        log_success "应用启动成功"
    else
        log_error "应用启动失败"
        pm2 logs file-transfer-assistant --lines 20
        exit 1
    fi
}

# 创建管理脚本
create_management_scripts() {
    log_info "创建管理脚本..."
    
    # 创建启动脚本
    cat > /usr/local/bin/file-app-start << 'EOF'
#!/bin/bash
cd /var/www/file-transfer-assistant
pm2 start ecosystem.config.js
echo "文件传输助手已启动"
EOF
    
    # 创建停止脚本
    cat > /usr/local/bin/file-app-stop << 'EOF'
#!/bin/bash
pm2 stop file-transfer-assistant
echo "文件传输助手已停止"
EOF
    
    # 创建重启脚本
    cat > /usr/local/bin/file-app-restart << 'EOF'
#!/bin/bash
cd /var/www/file-transfer-assistant
pm2 restart file-transfer-assistant
echo "文件传输助手已重启"
EOF
    
    # 创建状态查看脚本
    cat > /usr/local/bin/file-app-status << 'EOF'
#!/bin/bash
echo "=== PM2 进程状态 ==="
pm2 list
echo
echo "=== 最近日志 ==="
pm2 logs file-transfer-assistant --lines 10
echo
echo "=== 系统资源 ==="
echo "内存使用:"
free -h
echo "磁盘使用:"
df -h /var/www/file-transfer-assistant
EOF
    
    # 设置执行权限
    chmod +x /usr/local/bin/file-app-*
    
    log_success "管理脚本创建完成"
    log_info "可用命令：file-app-start, file-app-stop, file-app-restart, file-app-status"
}

# 运行健康检查
health_check() {
    log_info "运行健康检查..."
    
    # 检查端口是否监听
    if netstat -tlnp | grep -q ":3000.*LISTEN"; then
        log_success "应用端口3000正在监听"
    else
        log_error "应用端口3000未监听"
        return 1
    fi
    
    # 检查HTTP响应
    if curl -f -s http://localhost:3000/api/health > /dev/null; then
        log_success "应用健康检查通过"
    else
        log_warning "应用健康检查失败，但服务可能仍在启动中"
    fi
    
    # 检查Nginx状态
    if systemctl is-active --quiet nginx; then
        log_success "Nginx服务运行正常"
    else
        log_error "Nginx服务未运行"
        return 1
    fi
    
    return 0
}

# 显示部署信息 (NAT环境)
show_deployment_info() {
    echo
    log_success "=== NAT环境部署完成 ==="
    echo
    log_info "服务器信息："
    echo "  内网IP: $INTERNAL_IP"
    echo "  公网IP: $EXTERNAL_IP"
    echo "  应用端口: $APP_PORT"
    echo
    log_info "应用访问地址："
    echo "  内网访问: http://$INTERNAL_IP"
    echo "  公网访问: http://$EXTERNAL_IP"
    echo "  本地访问: http://localhost"
    echo
    log_warning "NAT环境注意事项："
    echo "  1. 内网IP ($INTERNAL_IP) 仅限内网访问"
    echo "  2. 公网访问请使用: http://$EXTERNAL_IP"
    echo "  3. 确保NAT转发规则正确配置"
    echo "  4. 防火墙已配置允许80端口访问"
    echo
    log_info "管理命令："
    echo "  启动应用: file-app-start"
    echo "  停止应用: file-app-stop"
    echo "  重启应用: file-app-restart"
    echo "  查看状态: file-app-status"
    echo
    log_info "日志位置："
    echo "  应用日志: /var/www/file-transfer-assistant/logs/"
    echo "  Nginx日志: /var/log/nginx/"
    echo "  PM2日志: pm2 logs file-transfer-assistant"
    echo
    log_info "配置文件："
    echo "  应用配置: /var/www/file-transfer-assistant/config/config.js"
    echo "  Nginx配置: /etc/nginx/sites-available/file-transfer-assistant"
    echo "  PM2配置: /var/www/file-transfer-assistant/ecosystem.config.js"
    echo
    log_warning "安全建议："
    echo "  1. 文件会在24小时后自动删除"
    echo "  2. 单个文件最大100MB"
    echo "  3. 请定期检查磁盘空间"
    echo "  4. 建议配置SSL证书以启用HTTPS"
    echo "  5. 定期更新系统和应用依赖"
    echo "  6. 监控服务器资源使用情况"
    echo
}

# 主函数
main() {
    echo "=== 文件传输助手 - Ubuntu 24.04 LTS NAT环境一键部署脚本 ==="
    echo "内网IP: $INTERNAL_IP -> 公网IP: $EXTERNAL_IP"
    echo
    
    # 检查运行环境
    check_root
    check_system
    
    # 系统准备
    update_system
    install_dependencies
    
    # 下载项目
    download_project
    
    # 安装运行环境
    install_nodejs
    install_pm2
    install_nginx
    
    # 配置系统
    setup_firewall
    
    # 部署应用
    setup_app_environment
    install_app_dependencies
    
    # 配置服务
    setup_nginx_config
    setup_pm2_config
    
    # 启动服务
    start_application
    
    # 创建管理工具
    create_management_scripts
    
    # 健康检查
    if health_check; then
        show_deployment_info
        log_success "NAT环境部署成功完成！"
        echo
        log_info "现在可以通过 http://$EXTERNAL_IP 访问您的文件传输助手"
    else
        log_error "部署过程中出现问题，请检查日志"
        exit 1
    fi
}

# 脚本入口
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi