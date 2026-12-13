/*
 * 文件传输助手 - 文件清理中间件
 * 功能：实现文件的自动清理，删除超过24小时的文件
 * 依赖：fs-extra, path, config
 * 调用：fileCleanup.cleanupExpiredFiles() 或通过定时任务自动执行
 */

const fs = require('fs-extra');
const path = require('path');
const config = require('../config/config');
const logger = require('../utils/logger');
const messageStore = require('../utils/messageStore');

class FileCleanup {
    constructor() {
        this.uploadDir = config.storage.uploadDir;
        this.retentionTime = config.storage.fileRetentionTime;
        this.isRunning = false;
    }
    
    /**
     * 清理过期文件
     * @returns {Promise<{deletedCount: number, freedSpace: number, errors: Array}>}
     */
    async cleanupExpiredFiles() {
        if (this.isRunning) {
            logger.warn('File cleanup is already running, skipping...');
            return {
                deletedCount: 0,
                freedSpace: 0,
                errors: ['Cleanup already in progress']
            };
        }
        
        this.isRunning = true;
        const startTime = Date.now();
        
        const result = {
            deletedCount: 0,
            freedSpace: 0,
            errors: []
        };
        
        try {
            logger.info('Starting file cleanup process...');
            
            // 检查上传目录是否存在
            if (!await fs.pathExists(this.uploadDir)) {
                logger.warn(`Upload directory does not exist: ${this.uploadDir}`);
                return result;
            }
            
            // 获取目录中的所有文件
            const files = await fs.readdir(this.uploadDir);
            logger.info(`Found ${files.length} files in upload directory`);
            
            if (files.length === 0) {
                logger.info('No files to cleanup');
            } else {
                
            const currentTime = Date.now();
            const expiredFiles = [];
            
            // 检查每个文件是否过期（跳过内部数据文件）
            for (const fileName of files) {
                try {
                    if (fileName === 'message_history.json' || fileName.startsWith('.')) {
                        continue; // 内部数据文件，由消息清理逻辑单独处理
                    }
                    
                    const filePath = path.join(this.uploadDir, fileName);
                    const stats = await fs.stat(filePath);
                    
                    // 跳过目录
                    if (stats.isDirectory()) {
                        continue;
                    }
                    
                    // 计算文件年龄
                    const fileAge = currentTime - stats.mtime.getTime();
                    
                    if (fileAge > this.retentionTime) {
                        expiredFiles.push({
                            name: fileName,
                            path: filePath,
                            size: stats.size,
                            age: fileAge,
                            ageFormatted: this.formatDuration(fileAge)
                        });
                    }
                } catch (error) {
                    logger.error(`Error checking file ${fileName}:`, error);
                    result.errors.push(`Failed to check file ${fileName}: ${error.message}`);
                }
            }
            
            logger.info(`Found ${expiredFiles.length} expired files`);
            
            // 删除过期文件
            for (const file of expiredFiles) {
                try {
                    await fs.unlink(file.path);
                    result.deletedCount++;
                    result.freedSpace += file.size;
                    
                    logger.info(`Deleted expired file: ${file.name} (age: ${file.ageFormatted}, size: ${config.utils.formatFileSize(file.size)})`);
                } catch (error) {
                    logger.error(`Failed to delete file ${file.name}:`, error);
                    result.errors.push(`Failed to delete file ${file.name}: ${error.message}`);
                }
            }
            
            }
            
            // 清理过期的文字消息（按条清理，不再整文件删除）
            await this.cleanupMessageHistory(result);
            
            const duration = Date.now() - startTime;
            logger.info(`File cleanup completed in ${duration}ms: ${result.deletedCount} files deleted, ${config.utils.formatFileSize(result.freedSpace)} freed`);
            
            // 记录清理统计
            await this.recordCleanupStats(result, duration);
            
        } catch (error) {
            logger.error('File cleanup process failed:', error);
            result.errors.push(`Cleanup process failed: ${error.message}`);
        } finally {
            this.isRunning = false;
        }
        
        return result;
    }
    
    /**
     * 清理过期的文字消息
     * 重构修复：原先超过 24 小时后把整个 message_history.json 删掉，
     * 导致文字消息实际永不过期（不到24小时）或全量丢失（到了24小时）。
     * 现在按条剔除超过 textRetentionTime（默认8小时）的消息。
     * @param {Object} result - 清理结果对象
     * @returns {Promise<void>}
     */
    async cleanupMessageHistory(result) {
        try {
            const removalResult = await messageStore.cleanupExpired();
            
            if (removalResult.removedCount > 0) {
                result.deletedCount += removalResult.removedCount;
                result.freedSpace += removalResult.removedSize;
                logger.info(`Pruned ${removalResult.removedCount} expired text messages (${removalResult.remaining} remaining)`);
            }
            
            // 兜底：旧版本可能残留 uploads/message_history.json，已被下载接口拒绝，这里顺手清理
            try {
                const legacyFile = path.join(this.uploadDir, 'message_history.json');
                if (await fs.pathExists(legacyFile)) {
                    // 仅当 messageStore 已迁移完成后才可删（迁移由 messageStore 首次读写时完成）
                    const migrated = await fs.pathExists(path.join(config.storage.dataDir, 'message_history.json'));
                    if (migrated) {
                        await fs.unlink(legacyFile);
                        logger.info('Removed legacy message_history.json from uploads directory');
                    }
                }
            } catch (error) {
                logger.warn('Failed to remove legacy message history:', error.message);
            }
        } catch (error) {
            logger.error('Failed to cleanup message history:', error.message);
            result.errors.push(`Failed to cleanup message history: ${error.message}`);
        }
    }
    
    /**
     * 清理特定文件
     * @param {string} fileName - 要删除的文件名
     * @returns {Promise<boolean>}
     */
    async cleanupFile(fileName) {
        try {
            const filePath = path.join(this.uploadDir, fileName);
            
            // 检查文件是否存在
            if (!await fs.pathExists(filePath)) {
                logger.warn(`File not found for cleanup: ${fileName}`);
                return false;
            }
            
            // 获取文件信息
            const stats = await fs.stat(filePath);
            
            // 删除文件
            await fs.unlink(filePath);
            
            logger.info(`Manually deleted file: ${fileName} (size: ${config.utils.formatFileSize(stats.size)})`);
            return true;
            
        } catch (error) {
            logger.error(`Failed to cleanup file ${fileName}:`, error);
            return false;
        }
    }
    
    /**
     * 获取过期文件列表（不删除）
     * @returns {Promise<Array>}
     */
    async getExpiredFiles() {
        try {
            if (!await fs.pathExists(this.uploadDir)) {
                return [];
            }
            
            const files = await fs.readdir(this.uploadDir);
            const currentTime = Date.now();
            const expiredFiles = [];
            
            for (const fileName of files) {
                try {
                    const filePath = path.join(this.uploadDir, fileName);
                    const stats = await fs.stat(filePath);
                    
                    if (stats.isDirectory()) {
                        continue;
                    }
                    
                    const fileAge = currentTime - stats.mtime.getTime();
                    
                    if (fileAge > this.retentionTime) {
                        expiredFiles.push({
                            name: fileName,
                            size: stats.size,
                            sizeFormatted: config.utils.formatFileSize(stats.size),
                            age: fileAge,
                            ageFormatted: this.formatDuration(fileAge),
                            uploadTime: stats.mtime.toISOString(),
                            expiryTime: new Date(stats.mtime.getTime() + this.retentionTime).toISOString()
                        });
                    }
                } catch (error) {
                    logger.error(`Error checking file ${fileName}:`, error);
                }
            }
            
            return expiredFiles;
        } catch (error) {
            logger.error('Failed to get expired files:', error);
            return [];
        }
    }
    
    /**
     * 获取存储统计信息
     * @returns {Promise<Object>}
     */
    async getStorageStats() {
        try {
            if (!await fs.pathExists(this.uploadDir)) {
                return {
                    totalFiles: 0,
                    totalSize: 0,
                    totalSizeFormatted: '0 B',
                    expiredFiles: 0,
                    expiredSize: 0,
                    expiredSizeFormatted: '0 B'
                };
            }
            
            const files = await fs.readdir(this.uploadDir);
            const currentTime = Date.now();
            
            let totalFiles = 0;
            let totalSize = 0;
            let expiredFiles = 0;
            let expiredSize = 0;
            
            for (const fileName of files) {
                try {
                    const filePath = path.join(this.uploadDir, fileName);
                    const stats = await fs.stat(filePath);
                    
                    if (stats.isDirectory()) {
                        continue;
                    }
                    
                    totalFiles++;
                    totalSize += stats.size;
                    
                    const fileAge = currentTime - stats.mtime.getTime();
                    if (fileAge > this.retentionTime) {
                        expiredFiles++;
                        expiredSize += stats.size;
                    }
                } catch (error) {
                    logger.error(`Error checking file ${fileName}:`, error);
                }
            }
            
            return {
                totalFiles,
                totalSize,
                totalSizeFormatted: config.utils.formatFileSize(totalSize),
                expiredFiles,
                expiredSize,
                expiredSizeFormatted: config.utils.formatFileSize(expiredSize)
            };
        } catch (error) {
            logger.error('Failed to get storage stats:', error);
            return {
                error: error.message
            };
        }
    }
    
    /**
     * 记录清理统计信息
     * @param {Object} result - 清理结果
     * @param {number} duration - 清理耗时
     */
    async recordCleanupStats(result, duration) {
        try {
            const statsFile = path.join(config.logging.logDir, 'cleanup-stats.json');
            
            let stats = [];
            if (await fs.pathExists(statsFile)) {
                try {
                    const content = await fs.readFile(statsFile, 'utf8');
                    stats = JSON.parse(content);
                } catch (error) {
                    logger.warn('Failed to read existing cleanup stats, starting fresh');
                    stats = [];
                }
            }
            
            // 添加新的统计记录
            stats.push({
                timestamp: new Date().toISOString(),
                deletedCount: result.deletedCount,
                freedSpace: result.freedSpace,
                freedSpaceFormatted: config.utils.formatFileSize(result.freedSpace),
                duration,
                errors: result.errors.length,
                errorMessages: result.errors
            });
            
            // 只保留最近100条记录
            if (stats.length > 100) {
                stats = stats.slice(-100);
            }
            
            // 写入文件
            await fs.writeFile(statsFile, JSON.stringify(stats, null, 2));
        } catch (error) {
            logger.error('Failed to record cleanup stats:', error);
        }
    }
    
    /**
     * 获取清理历史统计
     * @returns {Promise<Array>}
     */
    async getCleanupHistory() {
        try {
            const statsFile = path.join(config.logging.logDir, 'cleanup-stats.json');
            
            if (!await fs.pathExists(statsFile)) {
                return [];
            }
            
            const content = await fs.readFile(statsFile, 'utf8');
            return JSON.parse(content);
        } catch (error) {
            logger.error('Failed to get cleanup history:', error);
            return [];
        }
    }
    
    /**
     * 格式化时间间隔
     * @param {number} milliseconds - 毫秒数
     * @returns {string}
     */
    formatDuration(milliseconds) {
        const seconds = Math.floor(milliseconds / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);
        
        if (days > 0) {
            return `${days}天${hours % 24}小时`;
        } else if (hours > 0) {
            return `${hours}小时${minutes % 60}分钟`;
        } else if (minutes > 0) {
            return `${minutes}分钟${seconds % 60}秒`;
        } else {
            return `${seconds}秒`;
        }
    }
    
    /**
     * 检查文件是否过期
     * @param {string} fileName - 文件名
     * @returns {Promise<boolean>}
     */
    async isFileExpired(fileName) {
        try {
            const filePath = path.join(this.uploadDir, fileName);
            
            if (!await fs.pathExists(filePath)) {
                return true; // 文件不存在，视为过期
            }
            
            const stats = await fs.stat(filePath);
            const fileAge = Date.now() - stats.mtime.getTime();
            
            // 根据文件类型确定过期时间
            const retentionTime = this.getFileRetentionTime(fileName);
            
            return fileAge > retentionTime;
        } catch (error) {
            logger.error(`Error checking if file ${fileName} is expired:`, error);
            return false;
        }
    }
    
    /**
     * 获取文件剩余时间
     * @param {string} fileName - 文件名
     * @returns {Promise<number|null>} 剩余毫秒数，null表示文件不存在或出错
     */
    async getFileRemainingTime(fileName) {
        try {
            const filePath = path.join(this.uploadDir, fileName);
            
            if (!await fs.pathExists(filePath)) {
                return null;
            }
            
            const stats = await fs.stat(filePath);
            const fileAge = Date.now() - stats.mtime.getTime();
            
            // 根据文件类型确定过期时间
            const retentionTime = this.getFileRetentionTime(fileName);
            const remainingTime = retentionTime - fileAge;
            
            return Math.max(0, remainingTime);
        } catch (error) {
            logger.error(`Error getting remaining time for file ${fileName}:`, error);
            return null;
        }
    }
    
    /**
     * 根据文件类型获取保留时间
     * 重构修复：所有上传文件统一按配置的保留时间（默认24小时），
     * 不再对 .txt 特殊处理（原先 .txt 文件被误按文字消息的 8 小时清理）。
     * @param {string} fileName - 文件名
     * @returns {number} 保留时间（毫秒）
     */
    getFileRetentionTime(fileName) {
        return this.retentionTime;
    }
}

// 创建单例实例
const fileCleanup = new FileCleanup();

// 导出实例和类
module.exports = fileCleanup;
module.exports.FileCleanup = FileCleanup;