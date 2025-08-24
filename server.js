/*
 * 文件传输助手 - 主服务器文件
 * 功能：Express服务器主入口，配置路由、中间件、错误处理
 * 依赖：Express.js, 各种中间件和路由模块
 * 启动方式：node server.js 或 npm start
 */

const express = require('express');
const path = require('path');
const fs = require('fs-extra');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const cron = require('node-cron');

// 导入配置和工具
const config = require('./config/config');
const logger = require('./utils/logger');
const fileCleanup = require('./middleware/fileCleanup');

// 导入路由
const uploadRoutes = require('./routes/upload');
const downloadRoutes = require('./routes/download');
const filesRoutes = require('./routes/files');
const textRoutes = require('./routes/text');

// 创建Express应用
const app = express();

// 信任代理（用于获取真实IP）
app.set('trust proxy', 1);

// 全局错误处理
process.on('uncaughtException', (error) => {
    logger.error('Uncaught Exception:', error);
    process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
    logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
    process.exit(1);
});

// 优雅关闭处理
process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

let server;

function gracefulShutdown(signal) {
    logger.info(`Received ${signal}. Starting graceful shutdown...`);
    
    if (server) {
        server.close((err) => {
            if (err) {
                logger.error('Error during server shutdown:', err);
                process.exit(1);
            }
            logger.info('Server closed successfully');
            process.exit(0);
        });
        
        // 强制关闭超时
        setTimeout(() => {
            logger.error('Forced shutdown due to timeout');
            process.exit(1);
        }, 10000);
    } else {
        process.exit(0);
    }
}

// 初始化应用
async function initializeApp() {
    try {
        // 确保必要的目录存在
        await ensureDirectories();
        
        // 配置中间件
        setupMiddleware();
        
        // 配置路由
        setupRoutes();
        
        // 配置错误处理
        setupErrorHandling();
        
        // 启动定时清理任务
        if (config.cleanup.enabled) {
            startCleanupScheduler();
        }
        
        // 启动服务器
        startServer();
        
    } catch (error) {
        logger.error('Failed to initialize application:', error);
        process.exit(1);
    }
}

// 确保必要目录存在
async function ensureDirectories() {
    const directories = [
        config.storage.uploadDir,
        config.logging.logDir
    ];
    
    for (const dir of directories) {
        try {
            await fs.ensureDir(dir);
            logger.info(`Directory ensured: ${dir}`);
        } catch (error) {
            logger.error(`Failed to create directory ${dir}:`, error);
            throw error;
        }
    }
}

// 配置中间件
function setupMiddleware() {
    // 安全中间件
    app.use(helmet({
        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                styleSrc: ["'self'", "'unsafe-inline'"],
                scriptSrc: ["'self'"],
                imgSrc: ["'self'", "data:"],
                fontSrc: ["'self'"],
                connectSrc: ["'self'"]
            }
        },
        crossOriginEmbedderPolicy: false
    }));
    
    // CORS配置
    if (config.security.enableCors) {
        const corsOptions = {
            origin: config.security.allowedOrigins.includes('*') ? 
                true : config.security.allowedOrigins,
            methods: ['GET', 'POST', 'DELETE'],
            allowedHeaders: ['Content-Type', 'Authorization'],
            credentials: false,
            maxAge: 86400 // 24小时
        };
        app.use(cors(corsOptions));
    }
    
    // 压缩中间件
    if (config.performance.enableCompression) {
        app.use(compression({
            filter: (req, res) => {
                if (req.headers['x-no-compression']) {
                    return false;
                }
                return compression.filter(req, res);
            },
            threshold: 1024 // 只压缩大于1KB的响应
        }));
    }
    
    // 访问日志
    if (config.logging.enableAccessLog) {
        const accessLogStream = fs.createWriteStream(
            path.join(config.logging.logDir, 'access.log'),
            { flags: 'a' }
        );
        
        app.use(morgan('combined', {
            stream: accessLogStream,
            skip: (req, res) => res.statusCode < 400
        }));
        
        // 控制台日志（开发环境）
        if (config.server.env === 'development') {
            app.use(morgan('dev'));
        }
    }
    
    // 请求解析中间件
    app.use(express.json({ limit: config.performance.bodyLimit }));
    app.use(express.urlencoded({ 
        extended: true, 
        limit: config.performance.bodyLimit 
    }));
    
    // 静态文件服务
    app.use(express.static(path.join(__dirname, 'public'), {
        maxAge: config.performance.staticCacheTime * 1000,
        etag: true,
        lastModified: true
    }));
    
    // 请求超时中间件
    app.use((req, res, next) => {
        req.setTimeout(config.performance.uploadTimeout, () => {
            const error = new Error('Request timeout');
            error.status = 408;
            next(error);
        });
        next();
    });
    
    // 请求ID中间件（用于日志追踪）
    app.use((req, res, next) => {
        req.id = Math.random().toString(36).substr(2, 9);
        res.setHeader('X-Request-ID', req.id);
        next();
    });
    
    // 请求日志中间件
    app.use((req, res, next) => {
        const start = Date.now();
        
        res.on('finish', () => {
            const duration = Date.now() - start;
            logger.info(`${req.method} ${req.url} - ${res.statusCode} - ${duration}ms - ${req.id}`);
        });
        
        next();
    });
}

// 配置路由
function setupRoutes() {
    // API路由
    app.use('/api/upload', uploadRoutes);
    app.use('/api/download', downloadRoutes);
    app.use('/api/files', filesRoutes);
    app.use('/api/text', textRoutes);
    
    // 健康检查端点
    if (config.monitoring.enableHealthCheck) {
        app.get(config.monitoring.healthCheckPath, (req, res) => {
            res.json({
                status: 'healthy',
                timestamp: new Date().toISOString(),
                uptime: process.uptime(),
                version: require('./package.json').version,
                environment: config.server.env
            });
        });
    }
    
    // 指标端点（简单实现）
    if (config.monitoring.enableMetrics) {
        app.get(config.monitoring.metricsPath, async (req, res) => {
            try {
                const uploadStats = await getUploadStats();
                res.json({
                    timestamp: new Date().toISOString(),
                    uptime: process.uptime(),
                    memory: process.memoryUsage(),
                    uploads: uploadStats
                });
            } catch (error) {
                logger.error('Error getting metrics:', error);
                res.status(500).json({ error: 'Failed to get metrics' });
            }
        });
    }
    
    // 根路径重定向到主页
    app.get('/', (req, res) => {
        res.sendFile(path.join(__dirname, 'public', 'index.html'));
    });
    
    // 404处理
    app.use('*', (req, res) => {
        if (req.path.startsWith('/api/')) {
            res.status(404).json({
                error: 'API endpoint not found',
                path: req.path,
                method: req.method
            });
        } else {
            res.status(404).sendFile(path.join(__dirname, 'public', 'index.html'));
        }
    });
}

// 配置错误处理
function setupErrorHandling() {
    // 全局错误处理中间件
    app.use((error, req, res, next) => {
        // 记录错误
        logger.error(`Error in request ${req.id}:`, {
            error: error.message,
            stack: error.stack,
            url: req.url,
            method: req.method,
            ip: req.ip,
            userAgent: req.get('User-Agent')
        });
        
        // 检查响应是否已经发送
        if (res.headersSent) {
            return next(error);
        }
        
        // 设置错误状态码
        const status = error.status || error.statusCode || 500;
        
        // 构建错误响应
        const errorResponse = {
            error: error.message || 'Internal Server Error',
            status: status,
            timestamp: new Date().toISOString(),
            requestId: req.id
        };
        
        // 开发环境包含堆栈信息
        if (config.development.verboseErrors) {
            errorResponse.stack = error.stack;
            errorResponse.details = error.details;
        }
        
        res.status(status).json(errorResponse);
    });
}

// 启动定时清理任务
function startCleanupScheduler() {
    logger.info(`Starting cleanup scheduler: ${config.cleanup.schedule}`);
    
    cron.schedule(config.cleanup.schedule, async () => {
        logger.info('Running scheduled file cleanup...');
        try {
            const result = await fileCleanup.cleanupExpiredFiles();
            logger.info(`Cleanup completed: ${result.deletedCount} files deleted, ${result.freedSpace} bytes freed`);
        } catch (error) {
            logger.error('Cleanup task failed:', error);
        }
    }, {
        scheduled: true,
        timezone: 'Asia/Shanghai'
    });
}

// 获取上传统计信息
async function getUploadStats() {
    try {
        const uploadDir = config.storage.uploadDir;
        const files = await fs.readdir(uploadDir);
        
        let totalSize = 0;
        let fileCount = 0;
        
        for (const file of files) {
            try {
                const filePath = path.join(uploadDir, file);
                const stats = await fs.stat(filePath);
                if (stats.isFile()) {
                    totalSize += stats.size;
                    fileCount++;
                }
            } catch (error) {
                // 忽略单个文件的错误
            }
        }
        
        return {
            fileCount,
            totalSize,
            totalSizeFormatted: config.utils.formatFileSize(totalSize)
        };
    } catch (error) {
        logger.error('Error getting upload stats:', error);
        return {
            fileCount: 0,
            totalSize: 0,
            totalSizeFormatted: '0 B'
        };
    }
}

// 启动服务器
function startServer() {
    server = app.listen(config.server.port, config.server.host, () => {
        logger.info(`File Transfer Assistant started successfully!`);
        logger.info(`Server running on http://${config.server.host}:${config.server.port}`);
        logger.info(`Environment: ${config.server.env}`);
        logger.info(`Upload directory: ${config.storage.uploadDir}`);
        logger.info(`Max file size: ${config.utils.formatFileSize(config.storage.maxFileSize)}`);
        logger.info(`File retention time: ${config.storage.fileRetentionTime / (1000 * 60 * 60)} hours`);
        
        if (config.cleanup.enabled) {
            logger.info(`Auto cleanup enabled: ${config.cleanup.schedule}`);
        }
    });
    
    server.on('error', (error) => {
        if (error.code === 'EADDRINUSE') {
            logger.error(`Port ${config.server.port} is already in use`);
        } else {
            logger.error('Server error:', error);
        }
        process.exit(1);
    });
    
    // 设置服务器超时
    server.timeout = config.performance.uploadTimeout;
    server.keepAliveTimeout = 65000;
    server.headersTimeout = 66000;
}

// 导出app用于测试
module.exports = app;

// 如果直接运行此文件，启动应用
if (require.main === module) {
    initializeApp();
}