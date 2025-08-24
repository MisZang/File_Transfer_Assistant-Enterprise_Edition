#!/bin/bash

# 文件传输助手 - 自动下载部署脚本
# 使用方法: curl -fsSL https://raw.githubusercontent.com/MisZang/Simple-File-Transfer-Assistant/main/auto-deploy.sh | sudo bash
# 或者: wget -qO- https://raw.githubusercontent.com/MisZang/Simple-File-Transfer-Assistant/main/auto-deploy.sh | sudo bash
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

# 项目配置
GITHUB_REPO="https://github.com/MisZang/Simple-File-Transfer-Assistant.git"
RAW_SCRIPT_URL="https://raw.githubusercontent.com/MisZang/Simple-File-Transfer-Assistant/main/deploy-nat.sh"
TEMP_DIR="/tmp/file-transfer-auto-deploy"

# 检查是否为root用户
check_root() {
    if [[ $EUID -ne 0 ]]; then
        log_error "此脚本需要root权限运行"
        log_info "请使用: sudo bash $0"
        log_info "或者: curl -fsSL $RAW_SCRIPT_URL | sudo bash"
        exit 1
    fi
    log_success "Root权限检查通过"
}

# 检查网络连接
check_network() {
    log_info "检查网络连接..."
    
    if ! ping -c 1 github.com &> /dev/null; then
        log_error "无法连接到GitHub，请检查网络连接"
        exit 1
    fi
    
    log_success "网络连接正常"
}

# 安装基础工具
install_basic_tools() {
    log_info "安装基础工具..."
    
    # 更新包列表
    apt update -y
    
    # 安装必要工具
    apt install -y curl wget git
    
    log_success "基础工具安装完成"
}

# 下载部署脚本
download_deploy_script() {
    log_info "下载部署脚本..."
    
    # 清理临时目录
    if [[ -d "$TEMP_DIR" ]]; then
        rm -rf "$TEMP_DIR"
    fi
    
    # 创建临时目录
    mkdir -p "$TEMP_DIR"
    cd "$TEMP_DIR"
    
    # 下载部署脚本
    if curl -fsSL "$RAW_SCRIPT_URL" -o "deploy-nat.sh"; then
        log_success "部署脚本下载成功"
    else
        log_error "部署脚本下载失败"
        exit 1
    fi
    
    # 设置执行权限
    chmod +x "deploy-nat.sh"
    
    log_success "部署脚本准备完成"
}

# 执行部署
run_deployment() {
    log_info "开始执行部署..."
    
    cd "$TEMP_DIR"
    
    # 执行部署脚本
    if bash "deploy-nat.sh"; then
        log_success "部署执行成功"
    else
        log_error "部署执行失败"
        exit 1
    fi
}

# 清理临时文件
cleanup() {
    log_info "清理临时文件..."
    
    if [[ -d "$TEMP_DIR" ]]; then
        rm -rf "$TEMP_DIR"
    fi
    
    log_success "清理完成"
}

# 显示使用说明
show_usage() {
    echo
    log_info "=== 文件传输助手自动部署脚本 ==="
    echo
    log_info "使用方法："
    echo "  方法1: curl -fsSL https://raw.githubusercontent.com/MisZang/Simple-File-Transfer-Assistant/main/auto-deploy.sh | sudo bash"
    echo "  方法2: wget -qO- https://raw.githubusercontent.com/MisZang/Simple-File-Transfer-Assistant/main/auto-deploy.sh | sudo bash"
    echo
    log_info "功能说明："
    echo "  1. 自动检查系统环境"
    echo "  2. 从GitHub下载最新的项目代码"
    echo "  3. 自动安装所有依赖"
    echo "  4. 配置Nginx和PM2"
    echo "  5. 启动文件传输服务"
    echo
    log_warning "注意事项："
    echo "  1. 需要root权限执行"
    echo "  2. 适用于Ubuntu 24.04 LTS"
    echo "  3. 需要稳定的网络连接"
    echo "  4. 会自动配置防火墙规则"
    echo
}

# 主函数
main() {
    echo "=== 文件传输助手 - 自动部署脚本 ==="
    echo "GitHub仓库: $GITHUB_REPO"
    echo
    
    # 检查运行环境
    check_root
    check_network
    
    # 安装基础工具
    install_basic_tools
    
    # 下载并执行部署脚本
    download_deploy_script
    run_deployment
    
    # 清理临时文件
    cleanup
    
    echo
    log_success "=== 自动部署完成 ==="
    log_info "您的文件传输助手已成功部署并启动！"
    echo
}

# 脚本入口
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    # 如果没有参数，显示使用说明
    if [[ $# -eq 0 ]]; then
        show_usage
        echo
        read -p "是否继续执行自动部署？(y/N): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            log_info "部署已取消"
            exit 0
        fi
    fi
    
    main "$@"
fi