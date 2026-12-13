/*
 * 文件传输助手 - 文字传输路由
 * 功能：处理文字内容的上传、存储、获取和管理
 * 特性：8小时自动过期、内容哈希去重、并发安全（互斥锁）、历史数据独立存储
 * 依赖：Express, express-rate-limit, crypto, messageStore
 */

const express = require('express');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const messageStore = require('../utils/messageStore');
const { requireAdmin } = require('../middleware/adminAuth');

const router = express.Router();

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

/**
 * POST /api/text
 * 发送文字内容
 */
router.post('/', textRateLimit, async (req, res) => {
    try {
        const { title, content } = req.body;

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

        const textTitle = title && String(title).trim() ? String(title).trim() : '未命名文字';

        // 计算内容哈希值
        const contentHash = crypto.createHash('sha256').update(content).digest('hex');

        const messageId = `msg_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
        const timestamp = Date.now();

        const messageData = {
            id: messageId,
            title: textTitle,
            content: content,
            filename: null, // 文字消息不落盘为文件
            shareUrl: null,
            timestamp: timestamp,
            uploadTime: timestamp,
            contentHash,
            size: Buffer.byteLength(content, 'utf8'),
            isDuplicate: false
        };

        // 带锁追加：在写入时判定是否与现有未过期消息内容重复
        const result = await messageStore.append(messageData);
        const isDuplicate = result.duplicate;

        res.json({
            success: true,
            message: isDuplicate ? '检测到相同内容，已保存到发送历史' : '文字发送成功',
            data: {
                id: messageId,
                title: textTitle,
                content: content,
                timestamp: timestamp,
                uploadTime: timestamp,
                contentHash,
                size: Buffer.byteLength(content, 'utf8'),
                shareUrl: null,
                isDuplicate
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
 * GET /api/text/history
 * 获取消息历史记录（自动剔除已过期的消息）
 */
router.get('/history', async (req, res) => {
    try {
        const limit = parseInt(req.query.limit) || 50;
        const messages = await messageStore.getRecent(Math.min(limit, 100));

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
 * 清空消息历史记录（需要管理令牌）
 */
router.delete('/history', requireAdmin, async (req, res) => {
    try {
        await messageStore.clear();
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
