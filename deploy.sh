#!/bin/bash

# File Transfer Assistant - One-Click Deployment Script for Ubuntu 24.04 LTS
# 文件传输助手 - Ubuntu 24.04 LTS 一键部署脚本
# Author: Assistant
# Version: 1.0.0
# Description: 自动化部署脚本，包含环境安装、应用配置、服务启动等完整流程

set -e  # 遇到错误立即退出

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

# 检查是否为root用户
check_root() {
    if [[ $EUID -eq 0 ]]; then
        log_error "请不要使用root用户运行此脚本！"
        log_info "建议创建普通用户：sudo adduser fileapp && sudo usermod -aG sudo fileapp"
        exit 1
    fi
}

# 检查系统版本
check_system() {
    log_info "检查系统版本..."
    
    if [[ ! -f /etc/os-release ]]; then
        log_error "无法检测系统版本"
        exit 1
    fi
    
    . /etc/os-release
    
    if [[ "$ID" != "ubuntu" ]]; then
        log_error "此脚本仅支持Ubuntu系统，当前系统：$ID"
        exit 1
    fi
    
    if [[ "$VERSION_ID" != "24.04" ]]; then
        log_warning "此脚本专为Ubuntu 24.04 LTS设计，当前版本：$VERSION_ID"
        read -p "是否继续？(y/N): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            exit 1
        fi
    fi
    
    log_success "系统检查通过：Ubuntu $VERSION_ID"
}

# 更新系统包
update_system() {
    log_info "更新系统包..."
    sudo apt update
    sudo apt upgrade -y
    log_success "系统包更新完成"
}

# 安装基础依赖
install_dependencies() {
    log_info "安装基础依赖..."
    sudo apt install -y curl wget git unzip build-essential
    log_success "基础依赖安装完成"
}

# 安装Node.js
install_nodejs() {
    log_info "安装Node.js..."
    
    # 检查是否已安装Node.js
    if command -v node &> /dev/null; then
        NODE_VERSION=$(node --version)
        log_info "Node.js已安装，版本：$NODE_VERSION"
        
        # 检查版本是否满足要求（>=18.0.0）
        REQUIRED_VERSION="18.0.0"
        if node -e "process.exit(process.version.slice(1).split('.').map(Number).reduce((a,b,i)=>a+b*Math.pow(1000,2-i),0) >= '$REQUIRED_VERSION'.split('.').map(Number).reduce((a,b,i)=>a+b*Math.pow(1000,2-i),0) ? 0 : 1)"; then
            log_success "Node.js版本满足要求"
            return 0
        else
            log_warning "Node.js版本过低，需要升级"
        fi
    fi
    
    # 安装NodeSource仓库
    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
    sudo apt-get install -y nodejs
    
    # 验证安装
    if command -v node &> /dev/null && command -v npm &> /dev/null; then
        log_success "Node.js安装成功，版本：$(node --version)"
        log_success "npm版本：$(npm --version)"
    else
        log_error "Node.js安装失败"
        exit 1
    fi
}

# 安装PM2
install_pm2() {
    log_info "安装PM2..."
    
    if command -v pm2 &> /dev/null; then
        log_info "PM2已安装，版本：$(pm2 --version)"
        return 0
    fi
    
    sudo npm install -g pm2
    
    # 设置PM2开机自启
    sudo pm2 startup
    
    if command -v pm2 &> /dev/null; then
        log_success "PM2安装成功，版本：$(pm2 --version)"
    else
        log_error "PM2安装失败"
        exit 1
    fi
}

# 安装Nginx
install_nginx() {
    log_info "安装Nginx..."
    
    if command -v nginx &> /dev/null; then
        log_info "Nginx已安装，版本：$(nginx -v 2>&1 | cut -d' ' -f3)"
        return 0
    fi
    
    sudo apt install -y nginx
    
    # 启动并设置开机自启
    sudo systemctl start nginx
    sudo systemctl enable nginx
    
    if command -v nginx &> /dev/null; then
        log_success "Nginx安装成功"
    else
        log_error "Nginx安装失败"
        exit 1
    fi
}

# 配置防火墙
setup_firewall() {
    log_info "配置防火墙..."
    
    # 检查ufw是否安装
    if ! command -v ufw &> /dev/null; then
        sudo apt install -y ufw
    fi
    
    # 配置防火墙规则
    sudo ufw --force reset
    sudo ufw default deny incoming
    sudo ufw default allow outgoing
    sudo ufw allow ssh
    sudo ufw allow 80/tcp
    sudo ufw allow 443/tcp
    sudo ufw --force enable
    
    log_success "防火墙配置完成"
}

# 创建应用目录和用户
setup_app_environment() {
    log_info "设置应用环境..."
    
    APP_DIR="/var/www/file-transfer-assistant"
    
    # 创建应用目录
    sudo mkdir -p $APP_DIR
    sudo chown $USER:$USER $APP_DIR
    
    # 复制应用文件
    log_info "复制应用文件到 $APP_DIR"
    cp -r ./* $APP_DIR/
    
    # 设置正确的权限
    sudo chown -R $USER:www-data $APP_DIR
    sudo chmod -R 755 $APP_DIR
    
    # 创建uploads目录并设置权限
    mkdir -p $APP_DIR/uploads
    sudo chown -R $USER:www-data $APP_DIR/uploads
    sudo chmod -R 775 $APP_DIR/uploads
    
    # 创建logs目录
    mkdir -p $APP_DIR/logs
    sudo chown -R $USER:www-data $APP_DIR/logs
    sudo chmod -R 775 $APP_DIR/logs
    
    log_success "应用环境设置完成"
}

# 安装应用依赖
install_app_dependencies() {
    log_info "安装应用依赖..."
    
    APP_DIR="/var/www/file-transfer-assistant"
    cd $APP_DIR
    
    # 安装生产依赖
    npm install --production
    
    log_success "应用依赖安装完成"
}

# 配置Nginx
setup_nginx_config() {
    log_info "配置Nginx..."
    
    # 获取服务器IP
    SERVER_IP=$(curl -s ifconfig.me || echo "localhost")
    
    # 创建Nginx配置文件
    sudo tee /etc/nginx/sites-available/file-transfer-assistant > /dev/null <<EOF
server {
    listen 80;
    server_name $SERVER_IP localhost;
    
    # 客户端最大上传大小
    client_max_body_size 100M;
    
    # 静态文件服务
    location / {
        root /var/www/file-transfer-assistant/public;
        try_files \$uri \$uri/ @proxy;
        
        # 静态文件缓存
        location ~* \.(css|js|png|jpg|jpeg|gif|ico|svg)\$ {
            expires 1y;
            add_header Cache-Control "public, immutable";
        }
    }
    
    # API代理
    location @proxy {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
        
        # 超时设置
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }
    
    # API路由直接代理
    location /api/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
        
        # 超时设置
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }
    
    # 安全头
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "no-referrer-when-downgrade" always;
    add_header Content-Security-Policy "default-src 'self' http: https: data: blob: 'unsafe-inline'" always;
    
    # 日志
    access_log /var/log/nginx/file-transfer-assistant.access.log;
    error_log /var/log/nginx/file-transfer-assistant.error.log;
}
EOF
    
    # 启用站点
    sudo ln -sf /etc/nginx/sites-available/file-transfer-assistant /etc/nginx/sites-enabled/
    
    # 删除默认站点
    sudo rm -f /etc/nginx/sites-enabled/default
    
    # 测试Nginx配置
    if sudo nginx -t; then
        log_success "Nginx配置测试通过"
        sudo systemctl reload nginx
        log_success "Nginx配置完成"
    else
        log_error "Nginx配置测试失败"
        exit 1
    fi
}

# 配置PM2
setup_pm2_config() {
    log_info "配置PM2..."
    
    APP_DIR="/var/www/file-transfer-assistant"
    cd $APP_DIR
    
    # 创建PM2配置文件
    cat > ecosystem.config.js <<EOF
module.exports = {
  apps: [{
    name: 'file-transfer-assistant',
    script: 'server.js',
    cwd: '$APP_DIR',
    instances: 1,
    exec_mode: 'fork',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    log_file: '$APP_DIR/logs/combined.log',
    out_file: '$APP_DIR/logs/out.log',
    error_file: '$APP_DIR/logs/error.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    merge_logs: true,
    max_memory_restart: '500M',
    node_args: '--max-old-space-size=512',
    restart_delay: 4000,
    max_restarts: 10,
    min_uptime: '10s',
    kill_timeout: 5000
  }]
};
EOF
    
    log_success "PM2配置完成"
}

# 启动应用
start_application() {
    log_info "启动应用..."
    
    APP_DIR="/var/www/file-transfer-assistant"
    cd $APP_DIR
    
    # 停止可能存在的进程
    pm2 delete file-transfer-assistant 2>/dev/null || true
    
    # 启动应用
    pm2 start ecosystem.config.js
    
    # 保存PM2配置
    pm2 save
    
    # 检查应用状态
    sleep 5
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
    sudo tee /usr/local/bin/file-app-start > /dev/null <<'EOF'
#!/bin/bash
cd /var/www/file-transfer-assistant
pm2 start ecosystem.config.js
echo "文件传输助手已启动"
EOF
    
    # 创建停止脚本
    sudo tee /usr/local/bin/file-app-stop > /dev/null <<'EOF'
#!/bin/bash
pm2 stop file-transfer-assistant
echo "文件传输助手已停止"
EOF
    
    # 创建重启脚本
    sudo tee /usr/local/bin/file-app-restart > /dev/null <<'EOF'
#!/bin/bash
cd /var/www/file-transfer-assistant
pm2 restart file-transfer-assistant
echo "文件传输助手已重启"
EOF
    
    # 创建状态查看脚本
    sudo tee /usr/local/bin/file-app-status > /dev/null <<'EOF'
#!/bin/bash
pm2 list
pm2 logs file-transfer-assistant --lines 10
EOF
    
    # 设置执行权限
    sudo chmod +x /usr/local/bin/file-app-*
    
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

# 显示部署信息
show_deployment_info() {
    SERVER_IP=$(curl -s ifconfig.me || echo "localhost")
    
    echo
    log_success "=== 部署完成 ==="
    echo
    log_info "应用访问地址："
    echo "  本地访问: http://localhost"
    echo "  外网访问: http://$SERVER_IP"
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
    log_warning "注意事项："
    echo "  1. 文件会在24小时后自动删除"
    echo "  2. 单个文件最大100MB"
    echo "  3. 请定期检查磁盘空间"
    echo "  4. 建议配置SSL证书以启用HTTPS"
    echo
}

# 主函数
main() {
    echo "=== 文件传输助手 - Ubuntu 24.04 LTS 一键部署脚本 ==="
    echo
    
    # 检查运行环境
    check_root
    check_system
    
    # 系统准备
    update_system
    install_dependencies
    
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
        log_success "部署成功完成！"
    else
        log_error "部署过程中出现问题，请检查日志"
        exit 1
    fi
}

# 脚本入口
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi