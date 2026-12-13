/*
 * 文件传输助手 - 文件下载路由
 * 功能：处理文件下载请求，包括文件验证、安全检查和流式传输
 * 依赖：Express, fs-extra, path, mime-types
 * 路由：GET /api/download/:filename
 */

const express = require('express');
const path = require('path');
const fs = require('fs-extra');
const mime = require('mime-types');
const config = require('../config/config');
const logger = require('../utils/logger');
const fileCleanup = require('../middleware/fileCleanup');

const router = express.Router();

// 上传目录中的保留文件（内部数据，绝不允许通过下载接口访问）
const RESERVED_FILENAMES = ['message_history.json'];

// 构建 Content-Disposition：中文等非 ASCII 文件名使用 RFC 5987 的 filename* 形式，
// 同时提供 ASCII 回退，避免中文文件名变成乱码串
function buildContentDisposition(filename) {
    const asciiFallback = filename
        .replace(/[^\x20-\x7E]/g, '_')
        .replace(/"/g, "'");
    return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

// 下载速率限制
const downloadRateLimitMap = new Map();
const downloadRateLimit = (req, res, next) => {
    if (!config.security.enableRateLimit) {
        return next();
    }
    
    const clientIP = req.ip || req.connection.remoteAddress;
    const now = Date.now();
    const windowMs = config.security.rateLimitWindow;
    const maxRequests = config.security.rateLimitMax * 2; // 下载限制稍微宽松一些
    
    if (!downloadRateLimitMap.has(clientIP)) {
        downloadRateLimitMap.set(clientIP, { count: 1, resetTime: now + windowMs });
        return next();
    }
    
    const clientData = downloadRateLimitMap.get(clientIP);
    
    if (now > clientData.resetTime) {
        clientData.count = 1;
        clientData.resetTime = now + windowMs;
        return next();
    }
    
    if (clientData.count >= maxRequests) {
        const resetIn = Math.ceil((clientData.resetTime - now) / 1000);
        return res.status(429).json({
            error: 'Too many download requests',
            message: `Rate limit exceeded. Try again in ${resetIn} seconds.`,
            retryAfter: resetIn
        });
    }
    
    clientData.count++;
    next();
};

// 清理过期的下载速率限制记录
setInterval(() => {
    const now = Date.now();
    for (const [ip, data] of downloadRateLimitMap.entries()) {
        if (now > data.resetTime) {
            downloadRateLimitMap.delete(ip);
        }
    }
}, 60000);

// 文件名验证中间件
const validateFilename = (req, res, next) => {
    const filename = req.params.filename;
    
    if (!filename) {
        return res.status(400).json({
            error: 'Filename is required',
            code: 'MISSING_FILENAME'
        });
    }
    
    // 检查文件名是否包含危险字符
    if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
        return res.status(400).json({
            error: 'Invalid filename',
            code: 'INVALID_FILENAME'
        });
    }
    
    // 检查文件名长度
    if (filename.length > config.security.maxFilenameLength) {
        return res.status(400).json({
            error: 'Filename too long',
            code: 'FILENAME_TOO_LONG'
        });
    }
    
    // 内部数据文件禁止下载（重构前 message_history.json 曾放在 uploads 下可被直接拉取，泄露全部文字内容）
    if (RESERVED_FILENAMES.includes(filename) || filename.startsWith('.')) {
        return res.status(404).json({
            error: 'File not found',
            code: 'FILE_NOT_FOUND'
        });
    }
    
    next();
};

// 文件下载路由
router.get('/:filename', downloadRateLimit, validateFilename, async (req, res) => {
    const requestLogger = logger.child({ requestId: req.id });
    const filename = req.params.filename;
    const filePath = path.join(config.storage.uploadDir, filename);
    
    try {
        // 检查文件是否存在
        if (!await fs.pathExists(filePath)) {
            requestLogger.warn(`Download attempt for non-existent file: ${filename}`, {
                clientIP: req.ip
            });
            
            return res.status(404).json({
                error: 'File not found',
                code: 'FILE_NOT_FOUND',
                message: 'The requested file does not exist or has been deleted'
            });
        }
        
        // 获取文件统计信息
        const stats = await fs.stat(filePath);
        
        // 检查是否是文件（而不是目录）
        if (!stats.isFile()) {
            requestLogger.warn(`Download attempt for non-file: ${filename}`, {
                clientIP: req.ip
            });
            
            return res.status(400).json({
                error: 'Invalid file',
                code: 'NOT_A_FILE'
            });
        }
        
        // 检查文件是否过期
        const isExpired = await fileCleanup.isFileExpired(filename);
        if (isExpired) {
            requestLogger.info(`Download attempt for expired file: ${filename}`, {
                clientIP: req.ip
            });
            
            // 删除过期文件
            try {
                await fs.unlink(filePath);
                requestLogger.info(`Deleted expired file during download attempt: ${filename}`);
            } catch (deleteError) {
                requestLogger.error(`Failed to delete expired file: ${filename}`, deleteError);
            }
            
            return res.status(410).json({
                error: 'File has expired',
                code: 'FILE_EXPIRED',
                message: 'The requested file has exceeded its retention period and has been deleted'
            });
        }
        
        // 解析原始文件名（从唯一文件名中提取）
        const originalName = extractOriginalFilename(filename);
        
        // 获取MIME类型
        const mimeType = mime.lookup(originalName) || 'application/octet-stream';
        
        // 设置响应头（含 UTF-8 文件名）
        res.setHeader('Content-Type', mimeType);
        res.setHeader('Content-Disposition', buildContentDisposition(originalName));
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        
        // 支持断点续传（健壮解析：支持 bytes=0-、bytes=-N 后缀区间、非法值回退到完整下载）
        const range = req.headers.range;
        let rangeSpec = null;
        
        if (range) {
            const match = /^bytes=(\d*)-(\d*)$/.exec(String(range).trim());
            if (match && (match[1] !== '' || match[2] !== '')) {
                if (match[1] === '') {
                    // 后缀区间：bytes=-500 表示最后 500 字节
                    const suffix = parseInt(match[2], 10);
                    if (Number.isFinite(suffix) && suffix > 0) {
                        const start = Math.max(0, stats.size - suffix);
                        rangeSpec = { start, end: stats.size - 1 };
                    }
                } else {
                    const start = parseInt(match[1], 10);
                    const end = match[2] === '' ? stats.size - 1 : parseInt(match[2], 10);
                    if (Number.isFinite(start) && Number.isFinite(end) && end >= start) {
                        rangeSpec = { start, end: Math.min(end, stats.size - 1) };
                    }
                }
            }
        }
        
        if (range && rangeSpec && rangeSpec.start >= stats.size) {
            // 起始位置超出文件大小
            res.setHeader('Content-Range', `bytes */${stats.size}`);
            return res.status(416).json({
                error: 'Range not satisfiable',
                code: 'INVALID_RANGE'
            });
        }
        
        // 无法解析的 Range（如多区间）回退为完整下载，避免 500
        if (rangeSpec) {
            const chunksize = (rangeSpec.end - rangeSpec.start) + 1;
            res.status(206);
            res.setHeader('Content-Range', `bytes ${rangeSpec.start}-${rangeSpec.end}/${stats.size}`);
            res.setHeader('Accept-Ranges', 'bytes');
            res.setHeader('Content-Length', chunksize);
            
            // 创建读取流（指定范围）
            const stream = fs.createReadStream(filePath, { start: rangeSpec.start, end: rangeSpec.end });
            
            requestLogger.info(`Partial download started: ${filename} (${rangeSpec.start}-${rangeSpec.end}/${stats.size})`, {
                originalName,
                size: chunksize,
                clientIP: req.ip,
                userAgent: req.get('User-Agent')
            });
            
            stream.pipe(res);
        } else {
            // 完整文件下载
            res.setHeader('Accept-Ranges', 'bytes');
            
            const stream = fs.createReadStream(filePath);
            
            requestLogger.info(`Download started: ${filename}`, {
                originalName,
                size: stats.size,
                sizeFormatted: config.utils.formatFileSize(stats.size),
                clientIP: req.ip,
                userAgent: req.get('User-Agent')
            });
            
            stream.pipe(res);
        }
        
        // 处理流事件
        res.on('finish', () => {
            requestLogger.info(`Download completed: ${filename}`, {
                originalName,
                clientIP: req.ip
            });
        });
        
        res.on('close', () => {
            if (!res.finished) {
                requestLogger.warn(`Download interrupted: ${filename}`, {
                    originalName,
                    clientIP: req.ip
                });
            }
        });
        
        res.on('error', (error) => {
            requestLogger.error(`Download error: ${filename}`, {
                error: error.message,
                originalName,
                clientIP: req.ip
            });
        });
        
    } catch (error) {
        requestLogger.error(`Download failed: ${filename}`, error);
        
        if (!res.headersSent) {
            res.status(500).json({
                error: 'Download failed',
                code: 'DOWNLOAD_ERROR',
                message: 'An error occurred while processing the download request'
            });
        }
    }
});

// 获取文件信息（不下载）
router.head('/:filename', downloadRateLimit, validateFilename, async (req, res) => {
    const requestLogger = logger.child({ requestId: req.id });
    const filename = req.params.filename;
    const filePath = path.join(config.storage.uploadDir, filename);
    
    try {
        if (!await fs.pathExists(filePath)) {
            return res.status(404).end();
        }
        
        const stats = await fs.stat(filePath);
        
        if (!stats.isFile()) {
            return res.status(400).end();
        }
        
        // 检查文件是否过期
        const isExpired = await fileCleanup.isFileExpired(filename);
        if (isExpired) {
            return res.status(410).end();
        }
        
        const originalName = extractOriginalFilename(filename);
        const mimeType = mime.lookup(originalName) || 'application/octet-stream';
        
        res.setHeader('Content-Type', mimeType);
        res.setHeader('Content-Length', stats.size);
        res.setHeader('Content-Disposition', buildContentDisposition(originalName));
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Last-Modified', stats.mtime.toUTCString());
        
        requestLogger.info(`File info requested: ${filename}`, {
            originalName,
            size: stats.size,
            clientIP: req.ip
        });
        
        res.status(200).end();
        
    } catch (error) {
        requestLogger.error(`File info request failed: ${filename}`, error);
        res.status(500).end();
    }
});

// 获取文件详细信息（JSON响应）
router.get('/:filename/info', downloadRateLimit, validateFilename, async (req, res) => {
    const requestLogger = logger.child({ requestId: req.id });
    const filename = req.params.filename;
    const filePath = path.join(config.storage.uploadDir, filename);
    
    try {
        if (!await fs.pathExists(filePath)) {
            return res.status(404).json({
                error: 'File not found',
                code: 'FILE_NOT_FOUND'
            });
        }
        
        const stats = await fs.stat(filePath);
        
        if (!stats.isFile()) {
            return res.status(400).json({
                error: 'Not a file',
                code: 'NOT_A_FILE'
            });
        }
        
        // 检查文件是否过期
        const isExpired = await fileCleanup.isFileExpired(filename);
        if (isExpired) {
            return res.status(410).json({
                error: 'File has expired',
                code: 'FILE_EXPIRED'
            });
        }
        
        const originalName = extractOriginalFilename(filename);
        const mimeType = mime.lookup(originalName) || 'application/octet-stream';
        const remainingTime = await fileCleanup.getFileRemainingTime(filename);
        
        const fileInfo = {
            filename: filename,
            originalName: originalName,
            size: stats.size,
            sizeFormatted: config.utils.formatFileSize(stats.size),
            mimeType: mimeType,
            uploadTime: stats.birthtime.toISOString(),
            lastModified: stats.mtime.toISOString(),
            expiryTime: new Date(stats.mtime.getTime() + config.storage.fileRetentionTime).toISOString(),
            remainingTime: remainingTime,
            remainingTimeFormatted: remainingTime ? formatRemainingTime(remainingTime) : null,
            downloadUrl: `/api/download/${filename}`,
            isExpired: isExpired
        };
        
        requestLogger.info(`File info retrieved: ${filename}`, {
            originalName,
            clientIP: req.ip
        });
        
        res.json(fileInfo);
        
    } catch (error) {
        requestLogger.error(`Failed to get file info: ${filename}`, error);
        res.status(500).json({
            error: 'Failed to get file information',
            code: 'INFO_ERROR'
        });
    }
});

// 辅助函数：从唯一文件名中提取原始文件名
function extractOriginalFilename(uniqueFilename) {
    // 文件名格式：timestamp_randomString_originalName.ext
    const parts = uniqueFilename.split('_');
    if (parts.length >= 3) {
        // 移除时间戳和随机字符串，保留原始文件名
        return parts.slice(2).join('_');
    }
    return uniqueFilename; // 如果格式不匹配，返回原文件名
}

// 辅助函数：格式化剩余时间
function formatRemainingTime(milliseconds) {
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    
    if (days > 0) {
        return `${days}天${hours % 24}小时`;
    } else if (hours > 0) {
        return `${hours}小时${minutes % 60}分钟`;
    } else if (minutes > 0) {
        return `${minutes}分钟`;
    } else {
        return `${seconds}秒`;
    }
}

// 错误处理中间件
router.use((error, req, res, next) => {
    const requestLogger = logger.child({ requestId: req.id });
    requestLogger.error('Download route error:', error);
    
    if (!res.headersSent) {
        res.status(error.status || 500).json({
            error: error.message || 'Download failed',
            code: error.code || 'DOWNLOAD_ERROR'
        });
    }
});

module.exports = router;