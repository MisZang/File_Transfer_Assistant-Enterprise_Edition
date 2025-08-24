#!/bin/bash

# 快速部署脚本 - 文件传输助手 NAT环境
# 使用方法: bash quick-deploy.sh

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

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

echo "======================================"
echo "  文件传输助手 - NAT环境快速部署"
echo "======================================"
echo
echo "服务器信息:"
echo "  内网IP: 172.16.0.35"
echo "  公网IP: 192.238.232.38"
echo "  系统要求: Ubuntu 24.04 LTS"
echo

# 检查是否为root用户
if [[ $EUID -ne 0 ]]; then
    log_error "此脚本需要root权限运行"
    log_info "请使用: sudo bash quick-deploy.sh"
    exit 1
fi

# 检查部署脚本是否存在
if [[ ! -f "deploy-nat.sh" ]]; then
    log_error "未找到部署脚本 deploy-nat.sh"
    log_info "请确保 deploy-nat.sh 文件在当前目录"
    exit 1
fi

# 检查应用文件
if [[ ! -f "package.json" ]]; then
    log_error "未找到应用文件 package.json"
    log_info "请确保在项目根目录运行此脚本"
    exit 1
fi

log_info "环境检查通过，开始部署..."
echo

# 确认部署
read -p "确认开始部署？这将安装Node.js、PM2、Nginx等服务 [y/N]: " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    log_info "部署已取消"
    exit 0
fi

echo
log_info "开始执行部署脚本..."
echo

# 设置执行权限
chmod +x deploy-nat.sh

# 执行部署脚本
if bash deploy-nat.sh; then
    echo
    log_success "======================================"
    log_success "         部署成功完成！"
    log_success "======================================"
    echo
    log_info "访问地址:"
    echo "  公网访问: http://192.238.232.38"
    echo "  内网访问: http://172.16.0.35"
    echo
    log_info "管理命令:"
    echo "  file-app-start    # 启动应用"
    echo "  file-app-stop     # 停止应用"
    echo "  file-app-restart  # 重启应用"
    echo "  file-app-status   # 查看状态"
    echo
    log_info "查看详细说明: cat NAT-DEPLOYMENT.md"
    echo
else
    echo
    log_error "======================================"
    log_error "         部署失败！"
    log_error "======================================"
    echo
    log_info "故障排除步骤:"
    echo "  1. 检查网络连接"
    echo "  2. 确认系统版本 (推荐 Ubuntu 24.04)"
    echo "  3. 查看错误日志"
    echo "  4. 重新运行部署脚本"
    echo
    exit 1
fi