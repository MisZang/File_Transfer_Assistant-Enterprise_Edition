#!/bin/bash
# 文件传输助手 - 服务器重启脚本

echo "正在重启文件传输助手服务..."

# 停止现有服务
pm2 stop file-transfer-assistant 2>/dev/null || true

# 等待服务完全停止
sleep 2

# 重新启动服务
pm2 start server.js --name "file-transfer-assistant" --watch

echo "服务重启完成！"
echo "访问地址："
echo "  HTTPS: https://192.238.232.38:3443"
echo "  HTTP:  http://192.238.232.38:12979"

# 显示服务状态
pm2 status
