# BUG 报告

本文档用于记录项目中发现的BUG及其分析。

## 1. 动态刷新功能失效

- **问题描述**:
  - 发送历史模块没有自动加载 `message_history.json` 的最新内容。
  - 文件列表没有自动扫描 `uploads` 目录并更新。

- **根本原因分析**:
  - **前端问题**: 前端 `public/js/app.js` 中虽然包含了自动刷新逻辑 (`startAutoRefresh` 方法)，但该方法在页面加载时并未被调用。`FileTransferApp` 类的构造函数中缺少对 `this.startAutoRefresh()` 的调用。
  - **后端正常**: 后端接口 `/api/text/history` 和 `/api/files` 在被调用时能够正确返回最新的数据。问题在于前端没有定时调用这些接口。

- **解决方案**:
  - 在 `public/js/app.js` 的 `FileTransferApp` 类的构造函数末尾，添加 `this.startAutoRefresh()` 调用，以启动定时器，实现每6秒自动刷新文件列表和消息历史。