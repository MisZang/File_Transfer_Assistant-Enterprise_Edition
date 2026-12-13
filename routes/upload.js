/*
 * 文件传输助手 - 文件上传路由
 * 功能：处理文件上传请求，包括文件验证、存储和响应
 * 依赖：Express, Multer, fs-extra, path
 * 路由：POST /api/upload
 */

const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs-extra');
const crypto = require('crypto');
const mime = require('mime-types');
const config = require('../config/config');
const logger = require('../utils/logger');

const router = express.Router();

// 配置Multer存储
const storage = multer.diskStorage({
    destination: async (req, file, cb) => {
        try {
            // 确保上传目录存在
            await fs.ensureDir(config.storage.uploadDir);
            cb(null, config.storage.uploadDir);
        } catch (error) {
            logger.error('Failed to ensure upload directory:', error);
            cb(error);
        }
    },
    filename: (req, file, cb) => {
        try {
            // 生成唯一文件名
            const timestamp = Date.now();
            const randomString = crypto.randomBytes(8).toString('hex');
            const originalName = Buffer.from(file.originalname, 'latin1').toString('utf8');
            const sanitizedName = config.utils.sanitizeFilename(originalName);
            const ext = path.extname(sanitizedName).toLowerCase();
            const baseName = path.basename(sanitizedName, ext);
            
            // 重构修复：原先限制按 maxFilenameLength(255) 算，加上前缀后总长可达 270+ 字符，
            // 叠加 Windows MAX_PATH 限制后长中文文件名会直接 ENOENT 报错并泄露服务器路径。
            // 现在把唯一文件名总长度控制在 100 字符以内，给路径前缀留足余量。
            const UNIQUE_NAME_BUDGET = 100;
            const prefixLength = `${timestamp}_${randomString}_`.length;
            let maxBaseNameLength = UNIQUE_NAME_BUDGET - prefixLength - ext.length;
            maxBaseNameLength = Math.max(10, maxBaseNameLength);
            const truncatedBaseName = baseName.length > maxBaseNameLength ? 
                baseName.substring(0, maxBaseNameLength) : baseName;
            
            const uniqueFilename = `${timestamp}_${randomString}_${truncatedBaseName}${ext}`;
            
            // 存储原始文件名到请求对象中
            req.originalFilename = originalName;
            req.uniqueFilename = uniqueFilename;
            
            cb(null, uniqueFilename);
        } catch (error) {
            logger.error('Error generating filename:', error);
            cb(new Error('文件名处理失败'));
        }
    }
});

// 文件过滤器
const fileFilter = (req, file, cb) => {
    try {
        const originalName = Buffer.from(file.originalname, 'latin1').toString('utf8');
        // 重构修复：先去掉末尾的点/空格再取扩展名，防止 "evil.exe." 这类尾巴绕过黑名单
        const normalizedName = originalName.replace(/[.\s]+$/, '');
        const ext = path.extname(normalizedName).toLowerCase();
        const mimeType = file.mimetype;
        
        // 检查文件扩展名（黑名单 + 归一化后的双重检查）
        const blockedExts = config.security.blockedExtensions.map(e => e.toLowerCase());
        if (blockedExts.includes(ext)) {
            const error = new Error(`不允许上传该类文件（${ext} 为被禁止的扩展名）`);
            error.code = 'INVALID_FILE_TYPE';
            error.expose = true;
            return cb(error, false);
        }
        
        // 检查MIME类型
        if (config.security.allowedMimeTypes.length > 0 && 
            !config.security.allowedMimeTypes.includes(mimeType)) {
            const error = new Error(`不允许上传该文件类型（${mimeType}）`);
            error.code = 'INVALID_MIME_TYPE';
            error.expose = true;
            return cb(error, false);
        }
        
        // 验证MIME类型与扩展名的一致性
        const expectedMimeType = mime.lookup(ext);
        if (expectedMimeType && expectedMimeType !== mimeType) {
            logger.warn(`MIME type mismatch for file ${originalName}: expected ${expectedMimeType}, got ${mimeType}`);
        }
        
        cb(null, true);
    } catch (error) {
        logger.error('Error in file filter:', error);
        const safeError = new Error('文件校验失败');
        safeError.code = 'FILE_FILTER_ERROR';
        safeError.expose = true;
        cb(safeError, false);
    }
};

// 配置Multer
const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: {
        fileSize: config.storage.maxFileSize,
        files: 1 // 一次只允许上传一个文件
    }
});

// 上传进度跟踪中间件
const trackUploadProgress = (req, res, next) => {
    const contentLength = parseInt(req.headers['content-length']);
    
    if (contentLength) {
        let uploadedBytes = 0;
        
        req.on('data', (chunk) => {
            uploadedBytes += chunk.length;
            const progress = Math.round((uploadedBytes / contentLength) * 100);
            
            // 可以在这里实现实时进度推送（如WebSocket）
            req.uploadProgress = progress;
        });
    }
    
    next();
};

// 速率限制中间件（简单实现）
const rateLimitMap = new Map();
const rateLimit = (req, res, next) => {
    if (!config.security.enableRateLimit) {
        return next();
    }
    
    const clientIP = req.ip || req.connection.remoteAddress;
    const now = Date.now();
    const windowMs = config.security.rateLimitWindow;
    const maxRequests = config.security.rateLimitMax;
    
    if (!rateLimitMap.has(clientIP)) {
        rateLimitMap.set(clientIP, { count: 1, resetTime: now + windowMs });
        return next();
    }
    
    const clientData = rateLimitMap.get(clientIP);
    
    if (now > clientData.resetTime) {
        // 重置计数器
        clientData.count = 1;
        clientData.resetTime = now + windowMs;
        return next();
    }
    
    if (clientData.count >= maxRequests) {
        const resetIn = Math.ceil((clientData.resetTime - now) / 1000);
        return res.status(429).json({
            error: 'Too many upload requests',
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
    for (const [ip, data] of rateLimitMap.entries()) {
        if (now > data.resetTime) {
            rateLimitMap.delete(ip);
        }
    }
}, 60000); // 每分钟清理一次

// 文件上传路由
router.post('/', rateLimit, trackUploadProgress, (req, res) => {
    const uploadSingle = upload.single('file');
    
    uploadSingle(req, res, async (err) => {
        const requestLogger = logger.child({ requestId: req.id });
        
        try {
            // 处理Multer错误
            if (err) {
                if (err instanceof multer.MulterError) {
                    let errorMessage = 'Upload failed';
                    let statusCode = 400;
                    
                    switch (err.code) {
                        case 'LIMIT_FILE_SIZE':
                            errorMessage = `File too large. Maximum size is ${config.utils.formatFileSize(config.storage.maxFileSize)}`;
                            break;
                        case 'LIMIT_FILE_COUNT':
                            errorMessage = 'Too many files. Only one file allowed per upload';
                            break;
                        case 'LIMIT_UNEXPECTED_FILE':
                            errorMessage = 'Unexpected field name. Use "file" as the field name';
                            break;
                        default:
                            errorMessage = err.message;
                    }
                    
                    requestLogger.warn(`Upload failed: ${errorMessage}`, {
                        error: err.code,
                        clientIP: req.ip
                    });
                    
                    return res.status(statusCode).json({
                        success: false,
                        error: errorMessage,
                        code: err.code
                    });
                } else {
                    // 自定义错误（如文件类型不允许）：消息对用户友好，不在响应里带服务器内部信息
                    const friendlyMessage = err.expose && err.message ? err.message : '上传失败，文件未通过校验';
                    requestLogger.warn(`Upload rejected: ${err.code || 'UNKNOWN'}`, {
                        error: err.code,
                        clientIP: req.ip
                    });
                    
                    return res.status(400).json({
                        success: false,
                        error: friendlyMessage,
                        code: err.code || 'UPLOAD_ERROR'
                    });
                }
            }
            
            // 检查是否有文件上传
            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    error: 'No file uploaded',
                    code: 'NO_FILE'
                });
            }
            
            const file = req.file;
            const originalName = req.originalFilename;
            const uniqueFilename = req.uniqueFilename;
            
            // 获取文件信息
            const fileInfo = {
                originalName: originalName,
                filename: uniqueFilename,
                size: file.size,
                sizeFormatted: config.utils.formatFileSize(file.size),
                mimeType: file.mimetype,
                uploadTime: new Date().toISOString(),
                expiryTime: new Date(Date.now() + config.storage.fileRetentionTime).toISOString(),
                path: file.path
            };
            
            // 记录上传日志
            requestLogger.info(`File uploaded successfully: ${originalName}`, {
                filename: uniqueFilename,
                size: file.size,
                mimeType: file.mimetype,
                clientIP: req.ip,
                userAgent: req.get('User-Agent')
            });
            
            // 返回成功响应
            res.json({
                success: true,
                message: 'File uploaded successfully',
                file: {
                    id: uniqueFilename,
                    originalName: originalName,
                    size: file.size,
                    sizeFormatted: fileInfo.sizeFormatted,
                    mimeType: file.mimetype,
                    uploadTime: fileInfo.uploadTime,
                    expiryTime: fileInfo.expiryTime,
                    downloadUrl: `/api/download/${uniqueFilename}`,
                    remainingTime: config.storage.fileRetentionTime
                }
            });
            
        } catch (error) {
            requestLogger.error('Unexpected error during file upload:', error);
            
            // 清理可能已上传的文件
            if (req.file && req.file.path) {
                try {
                    await fs.unlink(req.file.path);
                    requestLogger.info(`Cleaned up failed upload: ${req.file.path}`);
                } catch (cleanupError) {
                    requestLogger.error('Failed to cleanup uploaded file:', cleanupError);
                }
            }
            
            res.status(500).json({
                success: false,
                error: 'Internal server error during upload',
                code: 'INTERNAL_ERROR'
            });
        }
    });
});

// 获取上传配置信息
router.get('/config', (req, res) => {
    res.json({
        maxFileSize: config.storage.maxFileSize,
        maxFileSizeFormatted: config.utils.formatFileSize(config.storage.maxFileSize),
        allowedMimeTypes: config.security.allowedMimeTypes,
        blockedExtensions: config.security.blockedExtensions,
        fileRetentionTime: config.storage.fileRetentionTime,
        fileRetentionHours: Math.round(config.storage.fileRetentionTime / (1000 * 60 * 60)),
        maxConcurrentUploads: config.storage.maxConcurrentUploads
    });
});

// 检查上传状态（用于断点续传等高级功能的预留接口）
router.get('/status/:uploadId', (req, res) => {
    // 这里可以实现上传状态检查逻辑
    // 目前返回简单响应
    res.json({
        uploadId: req.params.uploadId,
        status: 'unknown',
        message: 'Upload status tracking not implemented'
    });
});

// 错误处理中间件
router.use((error, req, res, next) => {
    const requestLogger = logger.child({ requestId: req.id });
    requestLogger.error('Upload route error:', error);
    
    res.status(error.status || 500).json({
        success: false,
        error: error.message || 'Upload failed',
        code: error.code || 'UPLOAD_ERROR'
    });
});

module.exports = router;