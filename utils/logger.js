/*
 * 文件传输助手 - 日志工具模块
 * 功能：提供统一的日志记录功能，支持不同级别的日志输出和文件记录
 * 依赖：fs-extra, path
 * 使用：const logger = require('./utils/logger'); logger.info('message');
 */

const fs = require('fs-extra');
const path = require('path');
const config = require('../config/config');

// 日志级别定义
const LOG_LEVELS = {
    ERROR: 0,
    WARN: 1,
    INFO: 2,
    DEBUG: 3
};

// 日志级别颜色（控制台输出）
const LOG_COLORS = {
    ERROR: '\x1b[31m', // 红色
    WARN: '\x1b[33m',  // 黄色
    INFO: '\x1b[36m',  // 青色
    DEBUG: '\x1b[37m', // 白色
    RESET: '\x1b[0m'   // 重置
};

class Logger {
    constructor() {
        this.logLevel = this.getLogLevel();
        this.logDir = config.logging.logDir;
        this.enableFileLog = config.logging.enableFileLog;
        this.enableConsoleLog = config.logging.enableConsoleLog;
        this.maxLogFileSize = config.logging.maxLogFileSize || 10 * 1024 * 1024; // 10MB
        this.maxLogFiles = config.logging.maxLogFiles || 5;
        
        // 确保日志目录存在
        this.ensureLogDir();
    }
    
    // 获取当前日志级别
    getLogLevel() {
        const level = (config.logging.level || 'INFO').toUpperCase();
        return LOG_LEVELS[level] !== undefined ? LOG_LEVELS[level] : LOG_LEVELS.INFO;
    }
    
    // 确保日志目录存在
    async ensureLogDir() {
        if (this.enableFileLog) {
            try {
                await fs.ensureDir(this.logDir);
            } catch (error) {
                console.error('Failed to create log directory:', error);
            }
        }
    }
    
    // 格式化日志消息
    formatMessage(level, message, meta = {}) {
        const timestamp = new Date().toISOString();
        const pid = process.pid;
        
        let formattedMessage = `[${timestamp}] [${level}] [PID:${pid}]`;
        
        // 添加请求ID（如果存在）
        if (meta.requestId) {
            formattedMessage += ` [REQ:${meta.requestId}]`;
        }
        
        formattedMessage += ` ${message}`;
        
        // 添加额外的元数据
        if (Object.keys(meta).length > 0) {
            const metaStr = JSON.stringify(meta, null, 2);
            formattedMessage += `\n${metaStr}`;
        }
        
        return formattedMessage;
    }
    
    // 控制台输出
    logToConsole(level, formattedMessage) {
        if (!this.enableConsoleLog) return;
        
        const color = LOG_COLORS[level] || LOG_COLORS.RESET;
        const coloredMessage = `${color}${formattedMessage}${LOG_COLORS.RESET}`;
        
        if (level === 'ERROR') {
            console.error(coloredMessage);
        } else if (level === 'WARN') {
            console.warn(coloredMessage);
        } else {
            console.log(coloredMessage);
        }
    }
    
    // 文件输出
    async logToFile(level, formattedMessage) {
        if (!this.enableFileLog) return;
        
        try {
            const logFileName = this.getLogFileName(level);
            const logFilePath = path.join(this.logDir, logFileName);
            
            // 检查文件大小，如果超过限制则轮转
            await this.rotateLogFileIfNeeded(logFilePath);
            
            // 写入日志
            await fs.appendFile(logFilePath, formattedMessage + '\n');
        } catch (error) {
            console.error('Failed to write log to file:', error);
        }
    }
    
    // 获取日志文件名
    getLogFileName(level) {
        const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
        return `${level.toLowerCase()}-${date}.log`;
    }
    
    // 日志文件轮转
    async rotateLogFileIfNeeded(logFilePath) {
        try {
            const stats = await fs.stat(logFilePath);
            
            if (stats.size >= this.maxLogFileSize) {
                // 生成备份文件名
                const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
                const backupPath = `${logFilePath}.${timestamp}.bak`;
                
                // 移动当前日志文件为备份
                await fs.move(logFilePath, backupPath);
                
                // 清理旧的备份文件
                await this.cleanupOldLogFiles(path.dirname(logFilePath));
            }
        } catch (error) {
            if (error.code !== 'ENOENT') {
                console.error('Error during log rotation:', error);
            }
        }
    }
    
    // 清理旧的日志备份文件
    async cleanupOldLogFiles(logDir) {
        try {
            const files = await fs.readdir(logDir);
            const backupFiles = files
                .filter(file => file.endsWith('.bak'))
                .map(file => ({
                    name: file,
                    path: path.join(logDir, file),
                    stat: null
                }));
            
            // 获取文件统计信息
            for (const file of backupFiles) {
                try {
                    file.stat = await fs.stat(file.path);
                } catch (error) {
                    // 忽略无法访问的文件
                }
            }
            
            // 按修改时间排序（最新的在前）
            const sortedFiles = backupFiles
                .filter(file => file.stat)
                .sort((a, b) => b.stat.mtime - a.stat.mtime);
            
            // 删除超过限制数量的旧文件
            if (sortedFiles.length > this.maxLogFiles) {
                const filesToDelete = sortedFiles.slice(this.maxLogFiles);
                
                for (const file of filesToDelete) {
                    try {
                        await fs.unlink(file.path);
                        console.log(`Deleted old log file: ${file.name}`);
                    } catch (error) {
                        console.error(`Failed to delete log file ${file.name}:`, error);
                    }
                }
            }
        } catch (error) {
            console.error('Error cleaning up old log files:', error);
        }
    }
    
    // 通用日志方法
    async log(level, message, meta = {}) {
        const levelValue = LOG_LEVELS[level];
        
        // 检查日志级别
        if (levelValue > this.logLevel) {
            return;
        }
        
        // 处理错误对象
        if (message instanceof Error) {
            meta.error = {
                name: message.name,
                message: message.message,
                stack: message.stack
            };
            message = message.message;
        }
        
        // 格式化消息
        const formattedMessage = this.formatMessage(level, message, meta);
        
        // 输出到控制台
        this.logToConsole(level, formattedMessage);
        
        // 输出到文件
        await this.logToFile(level, formattedMessage);
    }
    
    // 便捷方法
    async error(message, meta = {}) {
        await this.log('ERROR', message, meta);
    }
    
    async warn(message, meta = {}) {
        await this.log('WARN', message, meta);
    }
    
    async info(message, meta = {}) {
        await this.log('INFO', message, meta);
    }
    
    async debug(message, meta = {}) {
        await this.log('DEBUG', message, meta);
    }
    
    // 创建子日志器（带有固定的元数据）
    child(meta = {}) {
        const childLogger = Object.create(this);
        childLogger.defaultMeta = { ...this.defaultMeta, ...meta };
        
        // 重写日志方法以包含默认元数据
        ['error', 'warn', 'info', 'debug'].forEach(method => {
            childLogger[method] = async (message, additionalMeta = {}) => {
                const combinedMeta = { ...childLogger.defaultMeta, ...additionalMeta };
                await this[method](message, combinedMeta);
            };
        });
        
        return childLogger;
    }
    
    // 获取日志统计信息
    async getLogStats() {
        if (!this.enableFileLog) {
            return { message: 'File logging is disabled' };
        }
        
        try {
            const files = await fs.readdir(this.logDir);
            const logFiles = files.filter(file => file.endsWith('.log') || file.endsWith('.bak'));
            
            let totalSize = 0;
            const fileStats = [];
            
            for (const file of logFiles) {
                try {
                    const filePath = path.join(this.logDir, file);
                    const stats = await fs.stat(filePath);
                    
                    totalSize += stats.size;
                    fileStats.push({
                        name: file,
                        size: stats.size,
                        sizeFormatted: this.formatFileSize(stats.size),
                        modified: stats.mtime.toISOString()
                    });
                } catch (error) {
                    // 忽略无法访问的文件
                }
            }
            
            return {
                totalFiles: fileStats.length,
                totalSize,
                totalSizeFormatted: this.formatFileSize(totalSize),
                files: fileStats.sort((a, b) => new Date(b.modified) - new Date(a.modified))
            };
        } catch (error) {
            return { error: error.message };
        }
    }
    
    // 格式化文件大小
    formatFileSize(bytes) {
        if (bytes === 0) return '0 B';
        
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
}

// 创建全局日志器实例
const logger = new Logger();

// 导出日志器
module.exports = logger;

// 导出Logger类（用于测试或创建自定义实例）
module.exports.Logger = Logger;
module.exports.LOG_LEVELS = LOG_LEVELS;