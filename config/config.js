/*
 * 文件传输助手 - 服务器配置文件
 * 功能：定义服务器端口、文件存储路径、清理时间、安全设置等配置
 * 环境变量支持：支持通过环境变量覆盖默认配置
 */

const path = require('path');
const os = require('os');

// 基础配置
const config = {
    // 服务器配置
    server: {
        port: process.env.PORT || 12979,
        httpsPort: process.env.HTTPS_PORT || 3443,
        host: process.env.HOST || '0.0.0.0',
        env: process.env.NODE_ENV || 'development',
        // HTTPS配置
        https: {
            enabled: process.env.ENABLE_HTTPS === 'true',
            keyPath: process.env.SSL_KEY_PATH || path.join(__dirname, '..', 'ssl', 'server.key'),
            certPath: process.env.SSL_CERT_PATH || path.join(__dirname, '..', 'ssl', 'server.crt'),
            // 强制HTTPS重定向
            forceHttps: process.env.FORCE_HTTPS === 'true'
        }
    },
    
    // 文件存储配置
    storage: {
        // 上传文件存储目录
        uploadDir: process.env.UPLOAD_DIR || path.join(__dirname, '..', 'uploads'),
        // 数据目录（消息历史、管理令牌等内部数据，不对外暴露）
        dataDir: process.env.DATA_DIR || path.join(__dirname, '..', 'data'),
        // 临时文件目录
        tempDir: process.env.TEMP_DIR || os.tmpdir(),
        // 文件保留时间（毫秒）- 24小时（对所有文件统一，不再按 .txt 特殊处理）
        fileRetentionTime: parseInt(process.env.FILE_RETENTION_TIME) || 24 * 60 * 60 * 1000,
        // 文字消息保留时间（毫秒）- 8小时
        textRetentionTime: parseInt(process.env.TEXT_RETENTION_TIME) || 8 * 60 * 60 * 1000,
        // 单个文件最大大小（字节）- 100MB
        maxFileSize: parseInt(process.env.MAX_FILE_SIZE) || 100 * 1024 * 1024,
        // 同时上传文件数量限制
        maxFiles: parseInt(process.env.MAX_FILES) || 10
    },
    
    // 清理任务配置
    cleanup: {
        // 清理任务执行间隔（cron表达式）- 每24小时执行一次
        schedule: process.env.CLEANUP_SCHEDULE || '0 0 * * *',
        // 是否启用自动清理
        enabled: process.env.CLEANUP_ENABLED !== 'false',
        // 清理时保留的最小磁盘空间（字节）- 1GB
        minDiskSpace: parseInt(process.env.MIN_DISK_SPACE) || 1024 * 1024 * 1024
    },
    
    // 安全配置
    security: {
        // 允许的文件类型（空数组表示允许所有类型）
        allowedMimeTypes: process.env.ALLOWED_MIME_TYPES ? 
            process.env.ALLOWED_MIME_TYPES.split(',') : [],
        // 禁止的文件扩展名
        blockedExtensions: process.env.BLOCKED_EXTENSIONS ? 
            process.env.BLOCKED_EXTENSIONS.split(',') : 
            ['.exe', '.bat', '.cmd', '.com', '.pif', '.scr', '.vbs', '.js'],
        // 文件名最大长度
        maxFilenameLength: parseInt(process.env.MAX_FILENAME_LENGTH) || 255,
        // 是否启用CORS
        enableCors: process.env.ENABLE_CORS !== 'false',
        // 允许的源（CORS）
        allowedOrigins: process.env.ALLOWED_ORIGINS ? 
            process.env.ALLOWED_ORIGINS.split(',') : ['*'],
        // 重构修复：是否启用请求频率限制（默认启用。原先读不到该字段，限流永远跳过）
        enableRateLimit: process.env.ENABLE_RATE_LIMIT !== 'false',
        // 管理令牌（保护删除/清空等危险操作；为空则启动时自动生成并保存到 data/admin_token.txt）
        adminToken: process.env.ADMIN_TOKEN || null,
        // 请求频率限制（每分钟最大请求数）
        rateLimitMax: parseInt(process.env.RATE_LIMIT_MAX) || 100,
        // 请求频率限制窗口时间（毫秒）
        rateLimitWindow: parseInt(process.env.RATE_LIMIT_WINDOW) || 60 * 1000,
        // HTTPS安全配置
        hsts: {
            enabled: process.env.ENABLE_HSTS === 'true',
            maxAge: parseInt(process.env.HSTS_MAX_AGE) || 31536000, // 1年
            includeSubDomains: process.env.HSTS_INCLUDE_SUBDOMAINS === 'true'
        }
    },
    
    // 日志配置
    logging: {
        // 日志级别
        level: process.env.LOG_LEVEL || 'info',
        // 日志文件路径
        logDir: process.env.LOG_DIR || path.join(__dirname, '..', 'logs'),
        // 是否启用控制台日志输出
        enableConsoleLog: process.env.ENABLE_CONSOLE_LOG !== 'false',
        // 是否启用文件日志输出
        enableFileLog: process.env.ENABLE_FILE_LOG !== 'false',
        // 是否启用访问日志
        enableAccessLog: process.env.ENABLE_ACCESS_LOG !== 'false',
        // 是否启用错误日志
        enableErrorLog: process.env.ENABLE_ERROR_LOG !== 'false',
        // 日志文件最大大小（字节）- 10MB
        maxLogFileSize: parseInt(process.env.MAX_LOG_SIZE) || 10 * 1024 * 1024,
        // 保留的日志文件数量
        maxLogFiles: parseInt(process.env.MAX_LOG_FILES) || 5
    },
    
    // 性能配置
    performance: {
        // 是否启用gzip压缩
        enableCompression: process.env.ENABLE_COMPRESSION !== 'false',
        // 静态文件缓存时间（秒）
        staticCacheTime: parseInt(process.env.STATIC_CACHE_TIME) || 3600,
        // 上传超时时间（毫秒）- 5分钟
        uploadTimeout: parseInt(process.env.UPLOAD_TIMEOUT) || 5 * 60 * 1000,
        // 请求体大小限制（字节）- 110MB（略大于单文件限制）
        bodyLimit: parseInt(process.env.BODY_LIMIT) || 110 * 1024 * 1024
    },
    
    // 监控配置
    monitoring: {
        // 是否启用健康检查端点
        enableHealthCheck: process.env.ENABLE_HEALTH_CHECK !== 'false',
        // 健康检查路径
        healthCheckPath: process.env.HEALTH_CHECK_PATH || '/health',
        // 是否启用指标收集
        enableMetrics: process.env.ENABLE_METRICS !== 'false',
        // 指标收集路径
        metricsPath: process.env.METRICS_PATH || '/metrics'
    },
    
    // 开发配置
    development: {
        // 是否启用详细错误信息
        verboseErrors: process.env.NODE_ENV === 'development',
        // 是否启用热重载
        enableHotReload: process.env.ENABLE_HOT_RELOAD === 'true',
        // 是否启用调试模式
        debugMode: process.env.DEBUG_MODE === 'true'
    }
};

// 配置验证函数
function validateConfig() {
    const errors = [];
    
    // 验证端口号
    if (config.server.port < 1 || config.server.port > 65535) {
        errors.push('Invalid port number');
    }
    
    // 验证文件大小限制
    if (config.storage.maxFileSize <= 0) {
        errors.push('Invalid max file size');
    }
    
    // 验证文件保留时间
    if (config.storage.fileRetentionTime <= 0) {
        errors.push('Invalid file retention time');
    }
    
    // 验证日志配置
    if (!['error', 'warn', 'info', 'debug'].includes(config.logging.level)) {
        errors.push('Invalid log level');
    }
    
    if (errors.length > 0) {
        throw new Error(`Configuration validation failed: ${errors.join(', ')}`);
    }
}

// 获取环境特定配置
function getEnvironmentConfig() {
    const env = config.server.env;
    
    switch (env) {
        case 'production':
            return {
                logging: {
                    ...config.logging,
                    level: 'warn'
                },
                development: {
                    ...config.development,
                    verboseErrors: false,
                    debugMode: false
                },
                security: {
                    ...config.security,
                    rateLimitMax: 50 // 生产环境更严格的限制
                }
            };
        
        case 'test':
            return {
                server: {
                    ...config.server,
                    port: 0 // 随机端口用于测试
                },
                logging: {
                    ...config.logging,
                    level: 'error'
                },
                cleanup: {
                    ...config.cleanup,
                    enabled: false // 测试时禁用自动清理
                }
            };
        
        default: // development
            return {};
    }
}

// 合并环境配置
const environmentConfig = getEnvironmentConfig();
const finalConfig = {
    ...config,
    ...environmentConfig,
    server: { ...config.server, ...environmentConfig.server },
    storage: { ...config.storage, ...environmentConfig.storage },
    cleanup: { ...config.cleanup, ...environmentConfig.cleanup },
    security: { ...config.security, ...environmentConfig.security },
    logging: { ...config.logging, ...environmentConfig.logging },
    performance: { ...config.performance, ...environmentConfig.performance },
    monitoring: { ...config.monitoring, ...environmentConfig.monitoring },
    development: { ...config.development, ...environmentConfig.development }
};

// 验证最终配置
validateConfig();

// 工具函数
const utils = {
    // 格式化文件大小
    formatFileSize(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    },
    
    // 检查文件扩展名是否被禁止
    isBlockedExtension(filename) {
        const ext = path.extname(filename).toLowerCase();
        return finalConfig.security.blockedExtensions.includes(ext);
    },
    
    // 检查MIME类型是否被允许
    isAllowedMimeType(mimeType) {
        if (finalConfig.security.allowedMimeTypes.length === 0) {
            return true; // 允许所有类型
        }
        return finalConfig.security.allowedMimeTypes.includes(mimeType);
    },
    
    // 生成安全的文件名
    sanitizeFilename(filename) {
        if (typeof filename !== 'string' || !filename.trim()) {
            return 'unnamed';
        }
        // 移除危险字符与控制字符
        let sanitized = filename.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
        // 去掉末尾的点或空格（防止 "xxx.exe." 绕过扩展名黑名单，也避免 Windows 保留名问题）
        sanitized = sanitized.replace(/[.\s]+$/, '');
        if (!sanitized.trim()) {
            return 'unnamed';
        }
        
        // 限制长度
        if (sanitized.length > finalConfig.security.maxFilenameLength) {
            const ext = path.extname(sanitized);
            const name = path.basename(sanitized, ext);
            const maxNameLength = finalConfig.security.maxFilenameLength - ext.length;
            sanitized = name.substring(0, maxNameLength) + ext;
        }
        
        return sanitized;
    },
    
    // 获取文件过期时间
    getFileExpirationTime(uploadTime) {
        return new Date(uploadTime.getTime() + finalConfig.storage.fileRetentionTime);
    },
    
    // 检查文件是否过期
    isFileExpired(uploadTime) {
        const expirationTime = this.getFileExpirationTime(uploadTime);
        return new Date() > expirationTime;
    }
};

module.exports = {
    ...finalConfig,
    utils,
    validateConfig
};

// 如果直接运行此文件，输出配置信息
if (require.main === module) {
    console.log('File Transfer Assistant Configuration:');
    console.log('=====================================');
    console.log(`Environment: ${finalConfig.server.env}`);
    console.log(`Server: ${finalConfig.server.host}:${finalConfig.server.port}`);
    console.log(`Upload Directory: ${finalConfig.storage.uploadDir}`);
    console.log(`Max File Size: ${utils.formatFileSize(finalConfig.storage.maxFileSize)}`);
    console.log(`File Retention: ${finalConfig.storage.fileRetentionTime / (1000 * 60 * 60)} hours`);
    console.log(`Cleanup Enabled: ${finalConfig.cleanup.enabled}`);
    console.log(`Log Level: ${finalConfig.logging.level}`);
    console.log('=====================================');
}