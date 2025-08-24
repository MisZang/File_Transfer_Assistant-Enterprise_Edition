/*
 * 文件传输助手 - 文字传输路由
 * 功能：处理文字内容的上传、存储、获取和管理
 * 特性：支持8小时自动销毁、哈希去重、同名文件检测
 * 依赖：Express, multer, crypto, fs
 */

const express = require('express');
const crypto = require('crypto');
const fs = require('fs').promises;
const path = require('path');
const rateLimit = require('express-rate-limit');
const router = express.Router();

// 消息历史文件路径
const MESSAGE_HISTORY_FILE = path.join(__dirname, '../uploads/message_history.json');

// 文字传输速率限制
const textRateLimit = rateLimit({
    windowMs: 1 * 60 * 1000, // 1分钟
    max: 100, // 每1分钟最多100次文字传输
    message: {
        success: false,
        message: '文字传输过于频繁，请稍后再试',
        code: 'RATE_LIMIT_EXCEEDED'
    },
    standardHeaders: true,
    legacyHeaders: false
});

// 不再对所有路由应用速率限制，改为在具体的POST路由中应用
// router.use(textRateLimit);

/**
 * POST /api/text
 * 发送文字内容
 */
router.post('/', textRateLimit, async (req, res) => {
    try {
        const { title, content, type } = req.body;
        
        // 验证输入
        if (!content || typeof content !== 'string') {
            return res.status(400).json({
                success: false,
                message: '文字内容不能为空',
                code: 'INVALID_CONTENT'
            });
        }
        
        if (content.length > 10000) {
            return res.status(400).json({
                success: false,
                message: '文字内容不能超过10000个字符',
                code: 'CONTENT_TOO_LONG'
            });
        }
        
        const textTitle = title && title.trim() ? title.trim() : '未命名文字';
        
        // 计算内容哈希值
        const contentHash = crypto.createHash('sha256').update(content).digest('hex');
        
        // 检查是否存在相同哈希的文件
        const uploadsDir = path.join(__dirname, '../uploads');
        const files = await fs.readdir(uploadsDir).catch(() => []);
        
        for (const file of files) {
            try {
                const filePath = path.join(uploadsDir, file);
                const stats = await fs.stat(filePath);
                
                if (stats.isFile() && file.endsWith('.txt')) {
                    const existingContent = await fs.readFile(filePath, 'utf8');
                    const existingHash = crypto.createHash('sha256').update(existingContent).digest('hex');
                    
                    if (existingHash === contentHash) {
                        // 找到相同内容，生成新的消息ID但标记为重复
                        const messageId = `msg_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
                        const timestamp = Date.now();
                        
                        console.log(`检测到重复内容: ${textTitle}`);
                        
                        // 保存到消息历史（重复内容）
                        const messageData = {
                            id: messageId,
                            title: textTitle,
                            content: content,
                            filename: null, // 不生成文件
                            shareUrl: null, // 无分享链接
                            timestamp: timestamp,
                            uploadTime: timestamp,
                            contentHash,
                            size: Buffer.byteLength(content, 'utf8'),
                            isDuplicate: true
                        };
                        
                        await saveMessageToHistory(messageData);
                        
                        return res.json({
                            success: true,
                            message: '检测到相同内容，已保存到发送历史',
                            data: {
                                id: messageId,
                                title: textTitle,
                                content: content,
                                timestamp: timestamp,
                                uploadTime: timestamp,
                                contentHash,
                                size: Buffer.byteLength(content, 'utf8'),
                                shareUrl: null,
                                isDuplicate: true
                            }
                        });
                    }
                }
            } catch (error) {
                // 忽略单个文件的错误，继续检查其他文件
                continue;
            }
        }
        
        // 生成唯一消息ID
        const messageId = `msg_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
        const timestamp = Date.now();
        
        console.log(`文字消息保存成功: ${textTitle} (${content.length} 字符)`);
        
        // 仅保存到消息历史，不生成文件
        const messageData = {
            id: messageId,
            title: textTitle,
            content: content,
            filename: null, // 不生成文件
            shareUrl: null, // 无分享链接
            timestamp: timestamp,
            uploadTime: timestamp,
            contentHash,
            size: Buffer.byteLength(content, 'utf8'),
            isDuplicate: false
        };
        
        await saveMessageToHistory(messageData);
        
        res.json({
            success: true,
            message: '文字发送成功',
            data: {
                id: messageId,
                title: textTitle,
                content: content,
                timestamp: timestamp,
                uploadTime: timestamp,
                contentHash,
                size: Buffer.byteLength(content, 'utf8'),
                shareUrl: null,
                isDuplicate: false
            }
        });
        
    } catch (error) {
        console.error('文字传输失败:', error);
        res.status(500).json({
            success: false,
            message: '服务器内部错误',
            code: 'INTERNAL_ERROR'
        });
    }
});

/**
 * 获取文件信息
 */
async function getFileInfo(filename, filePath, stats) {
    const uploadTime = stats.birthtime;
    const lastModified = stats.mtime;
    const size = stats.size;
    
    // 文字内容8小时后过期
    const expiryTime = new Date(uploadTime.getTime() + 8 * 60 * 60 * 1000);
    const now = new Date();
    const isExpired = now > expiryTime;
    const remainingTime = Math.max(0, expiryTime.getTime() - now.getTime());
    
    return {
        id: crypto.createHash('md5').update(filename + uploadTime.toISOString()).digest('hex'),
        filename: filename,
        originalName: filename.replace('.txt', ''),
        size: size,
        mimeType: 'text/plain',
        uploadTime: uploadTime.toISOString(),
        lastModified: lastModified.toISOString(),
        expiryTime: expiryTime.toISOString(),
        remainingTime: remainingTime,
        isExpired: isExpired,
        downloadUrl: `/download/${filename}`,
        icon: '📝',
        type: 'text'
    };
}

/**
 * 清理文件名，移除不安全字符
 */
function sanitizeFilename(filename) {
    return filename
        .replace(/[^\w\s-_.()\u4e00-\u9fff]/g, '') // 保留中文、英文、数字、常用符号
        .replace(/\s+/g, '_') // 空格替换为下划线
        .substring(0, 50); // 限制长度
}

/**
 * 检查文件是否存在
 */
async function fileExists(filePath) {
    try {
        await fs.access(filePath);
        return true;
    } catch {
        return false;
    }
}

/**
 * 保存消息到历史记录
 */
async function saveMessageToHistory(messageData) {
    try {
        let messages = [];
        
        // 尝试读取现有历史记录
        try {
            const historyContent = await fs.readFile(MESSAGE_HISTORY_FILE, 'utf8');
            messages = JSON.parse(historyContent);
        } catch (error) {
            // 文件不存在或格式错误，使用空数组
            messages = [];
        }
        
        // 添加新消息到开头
        messages.unshift(messageData);
        
        // 限制历史记录数量（最多保存100条）
        if (messages.length > 100) {
            messages = messages.slice(0, 100);
        }
        
        // 确保目录存在
        await fs.mkdir(path.dirname(MESSAGE_HISTORY_FILE), { recursive: true });
        
        // 保存到文件
        await fs.writeFile(MESSAGE_HISTORY_FILE, JSON.stringify(messages, null, 2), 'utf8');
        
        console.log(`消息已保存到历史记录: ${messageData.title}`);
    } catch (error) {
        console.error('保存消息历史失败:', error);
        // 不抛出错误，避免影响主要功能
    }
}

/**
 * 获取消息历史记录
 */
async function getMessageHistory(limit = 50) {
    try {
        const historyContent = await fs.readFile(MESSAGE_HISTORY_FILE, 'utf8');
        const messages = JSON.parse(historyContent);
        
        // 过滤掉已过期的消息（文件不存在）
        const validMessages = [];
        for (const message of messages) {
            // 如果没有文件名（纯文字消息），直接添加到有效消息中
            if (!message.filename) {
                validMessages.push(message);
            } else {
                const filePath = path.join(__dirname, '../uploads', message.filename);
                if (await fileExists(filePath)) {
                    validMessages.push(message);
                }
            }
        }
        
        // 如果有消息被过滤掉，更新历史文件
        if (validMessages.length !== messages.length) {
            await fs.writeFile(MESSAGE_HISTORY_FILE, JSON.stringify(validMessages, null, 2), 'utf8');
        }
        
        return validMessages.slice(0, limit);
    } catch (error) {
        console.error('读取消息历史失败:', error);
        return [];
    }
}

/**
 * GET /api/text/history
 * 获取消息历史记录
 */
router.get('/history', async (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 50;
        const messages = await getMessageHistory(Math.min(limit, 100));
        
        res.json({
            success: true,
            data: messages,
            total: messages.length
        });
    } catch (error) {
        console.error('获取消息历史失败:', error);
        res.status(500).json({
            success: false,
            message: '获取消息历史失败',
            code: 'HISTORY_ERROR'
        });
    }
});

/**
 * DELETE /api/text/history
 * 清空消息历史记录
 */
router.delete('/history', async (req, res) => {
    try {
        // 删除历史文件
        try {
            await fs.unlink(MESSAGE_HISTORY_FILE);
        } catch (error) {
            // 文件不存在也算成功
            if (error.code !== 'ENOENT') {
                throw error;
            }
        }
        
        console.log('消息历史已清空');
        
        res.json({
            success: true,
            message: '消息历史已清空'
        });
    } catch (error) {
        console.error('清空消息历史失败:', error);
        res.status(500).json({
            success: false,
            message: '清空消息历史失败',
            code: 'CLEAR_HISTORY_ERROR'
        });
    }
});

module.exports = router;