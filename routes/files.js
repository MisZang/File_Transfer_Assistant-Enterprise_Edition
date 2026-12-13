/*
 * 文件传输助手 - 文件列表路由
 * 功能：处理文件列表查询、文件管理和统计信息
 * 依赖：Express, fs-extra, path
 * 路由：GET /api/files, DELETE /api/files/:filename
 */

const express = require('express');
const path = require('path');
const fs = require('fs-extra');
const mime = require('mime-types');
const config = require('../config/config');
const logger = require('../utils/logger');
const fileCleanup = require('../middleware/fileCleanup');
const { requireAdmin } = require('../middleware/adminAuth');

const router = express.Router();

// 上传目录中的保留文件（内部数据，不允许通过文件接口删除/下载）
const RESERVED_FILENAMES = ['message_history.json'];

// 速率限制
const listRateLimitMap = new Map();
const listRateLimit = (req, res, next) => {
    if (!config.security.enableRateLimit) {
        return next();
    }
    
    const clientIP = req.ip || req.connection.remoteAddress;
    const now = Date.now();
    const windowMs = config.security.rateLimitWindow;
    const maxRequests = config.security.rateLimitMax * 3; // 列表查询限制更宽松
    
    if (!listRateLimitMap.has(clientIP)) {
        listRateLimitMap.set(clientIP, { count: 1, resetTime: now + windowMs });
        return next();
    }
    
    const clientData = listRateLimitMap.get(clientIP);
    
    if (now > clientData.resetTime) {
        clientData.count = 1;
        clientData.resetTime = now + windowMs;
        return next();
    }
    
    if (clientData.count >= maxRequests) {
        const resetIn = Math.ceil((clientData.resetTime - now) / 1000);
        return res.status(429).json({
            error: 'Too many requests',
            message: `Rate limit exceeded. Try again in ${resetIn} seconds.`,
            retryAfter: resetIn
        });
    }
    
    clientData.count++;
    next();
};

// 清理过期的速率限制记录
setInterval(() => {
    const now = Date.now();
    for (const [ip, data] of listRateLimitMap.entries()) {
        if (now > data.resetTime) {
            listRateLimitMap.delete(ip);
        }
    }
}, 60000);

// 获取文件列表
router.get('/', listRateLimit, async (req, res) => {
    const requestLogger = logger.child({ requestId: req.id });
    
    try {
        // 解析查询参数
        const {
            page = 1,
            limit = 50,
            sort = 'uploadTime',
            order = 'desc',
            filter = 'all',
            search = ''
        } = req.query;
        
        const pageNum = Math.max(1, parseInt(page));
        const limitNum = Math.min(100, Math.max(1, parseInt(limit))); // 限制最大100条
        const sortField = ['uploadTime', 'size', 'name'].includes(sort) ? sort : 'uploadTime';
        const sortOrder = order === 'asc' ? 'asc' : 'desc';
        
        // 检查上传目录是否存在
        if (!await fs.pathExists(config.storage.uploadDir)) {
            return res.json({
                files: [],
                pagination: {
                    page: pageNum,
                    limit: limitNum,
                    total: 0,
                    totalPages: 0
                },
                stats: {
                    totalFiles: 0,
                    totalSize: 0,
                    totalSizeFormatted: '0 B'
                }
            });
        }
        
        // 读取目录中的所有文件
        const fileNames = await fs.readdir(config.storage.uploadDir);
        const files = [];
        const currentTime = Date.now();
        
        // 处理每个文件
        for (const fileName of fileNames) {
            try {
                const filePath = path.join(config.storage.uploadDir, fileName);
                const stats = await fs.stat(filePath);
                
                // 跳过目录
                if (!stats.isFile()) {
                    continue;
                }
                
                // 跳过消息历史文件（系统内部使用，不向用户展示）
                if (fileName === 'message_history.json') {
                    continue;
                }
                
                const originalName = extractOriginalFilename(fileName);
                const fileAge = currentTime - stats.mtime.getTime();
                
                // 根据文件类型确定过期时间
                const retentionTime = getFileRetentionTime(fileName);
                const isExpired = fileAge > retentionTime;
                const remainingTime = Math.max(0, retentionTime - fileAge);
                
                // 根据过滤条件筛选
                if (filter === 'expired' && !isExpired) continue;
                if (filter === 'active' && isExpired) continue;
                
                // 根据搜索条件筛选
                if (search && !originalName.toLowerCase().includes(search.toLowerCase())) {
                    continue;
                }
                
                const fileInfo = {
                    id: fileName,
                    filename: fileName,
                    originalName: originalName,
                    size: stats.size,
                    sizeFormatted: config.utils.formatFileSize(stats.size),
                    mimeType: mime.lookup(originalName) || 'application/octet-stream',
                    uploadTime: stats.birthtime.toISOString(),
                    lastModified: stats.mtime.toISOString(),
                    expiryTime: new Date(stats.mtime.getTime() + retentionTime).toISOString(),
                    remainingTime: remainingTime,
                    remainingTimeFormatted: formatRemainingTime(remainingTime),
                    isExpired: isExpired,
                    downloadUrl: `/api/download/${fileName}`,
                    icon: getFileIcon(originalName)
                };
                
                files.push(fileInfo);
                
            } catch (error) {
                requestLogger.error(`Error processing file ${fileName}:`, error);
            }
        }
        
        // 排序
        files.sort((a, b) => {
            let aValue, bValue;
            
            switch (sortField) {
                case 'size':
                    aValue = a.size;
                    bValue = b.size;
                    break;
                case 'name':
                    aValue = a.originalName.toLowerCase();
                    bValue = b.originalName.toLowerCase();
                    break;
                case 'uploadTime':
                default:
                    aValue = new Date(a.uploadTime).getTime();
                    bValue = new Date(b.uploadTime).getTime();
                    break;
            }
            
            if (sortOrder === 'asc') {
                return aValue > bValue ? 1 : -1;
            } else {
                return aValue < bValue ? 1 : -1;
            }
        });
        
        // 分页
        const total = files.length;
        const totalPages = Math.ceil(total / limitNum);
        const startIndex = (pageNum - 1) * limitNum;
        const endIndex = startIndex + limitNum;
        const paginatedFiles = files.slice(startIndex, endIndex);
        
        // 计算统计信息
        const totalSize = files.reduce((sum, file) => sum + file.size, 0);
        const expiredFiles = files.filter(file => file.isExpired);
        const expiredSize = expiredFiles.reduce((sum, file) => sum + file.size, 0);
        
        requestLogger.info(`File list requested: ${total} files found`, {
            page: pageNum,
            limit: limitNum,
            sort: sortField,
            order: sortOrder,
            filter,
            search,
            clientIP: req.ip
        });
        
        res.json({
            files: paginatedFiles,
            pagination: {
                page: pageNum,
                limit: limitNum,
                total: total,
                totalPages: totalPages,
                hasNext: pageNum < totalPages,
                hasPrev: pageNum > 1
            },
            stats: {
                totalFiles: total,
                totalSize: totalSize,
                totalSizeFormatted: config.utils.formatFileSize(totalSize),
                expiredFiles: expiredFiles.length,
                expiredSize: expiredSize,
                expiredSizeFormatted: config.utils.formatFileSize(expiredSize),
                activeFiles: total - expiredFiles.length
            },
            filters: {
                current: filter,
                available: ['all', 'active', 'expired']
            },
            sorting: {
                field: sortField,
                order: sortOrder,
                available: ['uploadTime', 'size', 'name']
            }
        });
        
    } catch (error) {
        requestLogger.error('Failed to get file list:', error);
        res.status(500).json({
            error: 'Failed to retrieve file list',
            code: 'LIST_ERROR'
        });
    }
});

// 删除文件（需要管理令牌，防止任何人删掉别人的文件）
router.delete('/:filename', requireAdmin, listRateLimit, async (req, res) => {
    const requestLogger = logger.child({ requestId: req.id });
    const filename = req.params.filename;
    
    try {
        // 验证文件名
        if (!filename || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
            return res.status(400).json({
                error: 'Invalid filename',
                code: 'INVALID_FILENAME'
            });
        }
        
        // 内部数据文件不允许通过此接口删除
        if (RESERVED_FILENAMES.includes(filename)) {
            return res.status(400).json({
                error: 'Reserved filename',
                code: 'RESERVED_FILENAME'
            });
        }
        
        const filePath = path.join(config.storage.uploadDir, filename);
        
        // 检查文件是否存在
        if (!await fs.pathExists(filePath)) {
            return res.status(404).json({
                error: 'File not found',
                code: 'FILE_NOT_FOUND'
            });
        }
        
        // 获取文件信息（用于日志）
        const stats = await fs.stat(filePath);
        const originalName = extractOriginalFilename(filename);
        
        // 删除文件
        await fs.unlink(filePath);
        
        requestLogger.info(`File deleted manually: ${filename}`, {
            originalName,
            size: stats.size,
            clientIP: req.ip
        });
        
        res.json({
            success: true,
            message: 'File deleted successfully',
            file: {
                filename: filename,
                originalName: originalName,
                size: stats.size,
                sizeFormatted: config.utils.formatFileSize(stats.size)
            }
        });
        
    } catch (error) {
        requestLogger.error(`Failed to delete file ${filename}:`, error);
        res.status(500).json({
            error: 'Failed to delete file',
            code: 'DELETE_ERROR'
        });
    }
});

// 批量删除文件（需要管理令牌）
router.post('/batch-delete', requireAdmin, listRateLimit, async (req, res) => {
    const requestLogger = logger.child({ requestId: req.id });
    const { filenames } = req.body;
    
    try {
        if (!Array.isArray(filenames) || filenames.length === 0) {
            return res.status(400).json({
                error: 'Invalid filenames array',
                code: 'INVALID_INPUT'
            });
        }
        
        if (filenames.length > 50) {
            return res.status(400).json({
                error: 'Too many files to delete at once (max 50)',
                code: 'TOO_MANY_FILES'
            });
        }
        
        const results = {
            success: [],
            failed: [],
            totalDeleted: 0,
            totalSize: 0
        };
        
        for (const filename of filenames) {
            try {
                // 验证文件名
                if (!filename || filename.includes('..') || filename.includes('/') || filename.includes('\\')
                    || RESERVED_FILENAMES.includes(filename)) {
                    results.failed.push({
                        filename,
                        error: 'Invalid filename'
                    });
                    continue;
                }
                
                const filePath = path.join(config.storage.uploadDir, filename);
                
                if (!await fs.pathExists(filePath)) {
                    results.failed.push({
                        filename,
                        error: 'File not found'
                    });
                    continue;
                }
                
                const stats = await fs.stat(filePath);
                const originalName = extractOriginalFilename(filename);
                
                await fs.unlink(filePath);
                
                results.success.push({
                    filename,
                    originalName,
                    size: stats.size
                });
                
                results.totalDeleted++;
                results.totalSize += stats.size;
                
            } catch (error) {
                results.failed.push({
                    filename,
                    error: error.message
                });
            }
        }
        
        requestLogger.info(`Batch delete completed: ${results.totalDeleted} files deleted`, {
            totalSize: results.totalSize,
            failed: results.failed.length,
            clientIP: req.ip
        });
        
        res.json({
            success: true,
            message: `Batch delete completed: ${results.totalDeleted} files deleted`,
            results: {
                ...results,
                totalSizeFormatted: config.utils.formatFileSize(results.totalSize)
            }
        });
        
    } catch (error) {
        requestLogger.error('Batch delete failed:', error);
        res.status(500).json({
            error: 'Batch delete failed',
            code: 'BATCH_DELETE_ERROR'
        });
    }
});

// 手动清理过期文件（需要管理令牌，否则公网上可被任意人触发）
router.post('/cleanup', requireAdmin, listRateLimit, async (req, res) => {
    const requestLogger = logger.child({ requestId: req.id });
    
    try {
        requestLogger.info('Manual cleanup requested', {
            clientIP: req.ip
        });
        
        const result = await fileCleanup.cleanupExpiredFiles();
        
        res.json({
            success: true,
            message: 'Cleanup completed successfully',
            result: {
                deletedCount: result.deletedCount,
                freedSpace: result.freedSpace,
                freedSpaceFormatted: config.utils.formatFileSize(result.freedSpace),
                errors: result.errors
            }
        });
        
    } catch (error) {
        requestLogger.error('Manual cleanup failed:', error);
        res.status(500).json({
            error: 'Cleanup failed',
            code: 'CLEANUP_ERROR'
        });
    }
});

// 获取存储统计信息
router.get('/stats', listRateLimit, async (req, res) => {
    const requestLogger = logger.child({ requestId: req.id });
    
    try {
        const storageStats = await fileCleanup.getStorageStats();
        const cleanupHistory = await fileCleanup.getCleanupHistory();
        
        // 获取最近的清理记录
        const recentCleanups = cleanupHistory.slice(-10).reverse();
        
        requestLogger.info('Storage stats requested', {
            clientIP: req.ip
        });
        
        res.json({
            storage: storageStats,
            cleanup: {
                enabled: config.cleanup.enabled,
                schedule: config.cleanup.schedule,
                retentionTime: config.storage.fileRetentionTime,
                retentionHours: Math.round(config.storage.fileRetentionTime / (1000 * 60 * 60)),
                recentCleanups: recentCleanups
            },
            limits: {
                maxFileSize: config.storage.maxFileSize,
                maxFileSizeFormatted: config.utils.formatFileSize(config.storage.maxFileSize),
                maxConcurrentUploads: config.storage.maxConcurrentUploads
            }
        });
        
    } catch (error) {
        requestLogger.error('Failed to get storage stats:', error);
        res.status(500).json({
            error: 'Failed to get storage statistics',
            code: 'STATS_ERROR'
        });
    }
});

// 辅助函数：从唯一文件名中提取原始文件名
function extractOriginalFilename(uniqueFilename) {
    const parts = uniqueFilename.split('_');
    if (parts.length >= 3) {
        return parts.slice(2).join('_');
    }
    return uniqueFilename;
}

// 辅助函数：格式化剩余时间
function formatRemainingTime(milliseconds) {
    if (milliseconds <= 0) return '已过期';
    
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

// 辅助函数：获取文件图标
function getFileIcon(filename) {
    const ext = path.extname(filename).toLowerCase();
    
    const iconMap = {
        // 图片
        '.jpg': 'image', '.jpeg': 'image', '.png': 'image', '.gif': 'image', '.bmp': 'image', '.svg': 'image', '.webp': 'image',
        // 文档
        '.pdf': 'pdf', '.doc': 'document', '.docx': 'document', '.txt': 'text', '.rtf': 'document',
        // 表格
        '.xls': 'spreadsheet', '.xlsx': 'spreadsheet', '.csv': 'spreadsheet',
        // 演示文稿
        '.ppt': 'presentation', '.pptx': 'presentation',
        // 压缩文件
        '.zip': 'archive', '.rar': 'archive', '.7z': 'archive', '.tar': 'archive', '.gz': 'archive',
        // 音频
        '.mp3': 'audio', '.wav': 'audio', '.flac': 'audio', '.aac': 'audio', '.ogg': 'audio',
        // 视频
        '.mp4': 'video', '.avi': 'video', '.mkv': 'video', '.mov': 'video', '.wmv': 'video', '.flv': 'video',
        // 代码
        '.js': 'code', '.html': 'code', '.css': 'code', '.json': 'code', '.xml': 'code', '.py': 'code', '.java': 'code', '.cpp': 'code', '.c': 'code'
    };
    
    return iconMap[ext] || 'file';
}

/**
 * 获取文件保留时间
 * 重构修复：原先 .txt 一律按 8 小时（文字消息规则）算，
 * 与界面上承诺的 24 小时不一致，导致普通 .txt 文件提前被清理。
 * 现在所有上传文件统一按配置的 24 小时；文字消息的 8 小时规则只在消息历史中生效。
 */
function getFileRetentionTime(fileName) {
    return config.storage.fileRetentionTime;
}

// 错误处理中间件
router.use((error, req, res, next) => {
    const requestLogger = logger.child({ requestId: req.id });
    requestLogger.error('Files route error:', error);
    
    res.status(error.status || 500).json({
        error: error.message || 'Files operation failed',
        code: error.code || 'FILES_ERROR'
    });
});

module.exports = router;