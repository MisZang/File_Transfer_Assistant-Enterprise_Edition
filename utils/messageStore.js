/*
 * 文件传输助手 - 消息历史存储模块
 * 功能：带互斥队列锁的消息历史读写，解决并发发送时"读-改-写"覆盖丢消息的问题
 * 存储：数据目录（uploads 之外），避免历史文件被当作普通文件直接下载
 */

const fs = require('fs-extra');
const path = require('path');
const config = require('../config/config');
const logger = require('../utils/logger');

// 历史文件存放在独立数据目录，绝不能放 uploads（会被下载接口直接吐出全部内容）
const DATA_FILE = path.join(config.storage.dataDir, 'message_history.json');
// 旧版本曾将其放在 uploads 目录下，启动时自动迁移
const LEGACY_FILE = path.join(config.storage.uploadDir, 'message_history.json');

// 历史上限
const MAX_MESSAGES = 100;

// ---- 串行锁：所有读-改-写操作排队执行 ----
let lock = Promise.resolve();
function withLock(fn) {
    const run = lock.then(() => fn());
    lock = run.catch(() => { /* 防止队列中断 */ });
    return run;
}

let initialized = false;
async function ensureInit() {
    if (initialized) return;
    await fs.ensureDir(config.storage.dataDir);
    if (!await fs.pathExists(DATA_FILE) && await fs.pathExists(LEGACY_FILE)) {
        try {
            await fs.move(LEGACY_FILE, DATA_FILE, { overwrite: true });
            logger.info('Legacy message_history.json migrated out of uploads directory');
        } catch (error) {
            logger.warn('Failed to migrate legacy message history:', error.message);
        }
    }
    initialized = true;
}

async function loadRaw() {
    await ensureInit();
    try {
        const content = await fs.readFile(DATA_FILE, 'utf8');
        const parsed = JSON.parse(content);
        return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        // 文件不存在或损坏，返回空，让后续写入修复
        return [];
    }
}

async function saveAll(messages) {
    await ensureInit();
    // 先写临时文件再原子重命名，避免读到半截 JSON
    const tmpFile = DATA_FILE + '.tmp';
    await fs.writeFile(tmpFile, JSON.stringify(messages, null, 2), 'utf8');
    await fs.move(tmpFile, DATA_FILE, { overwrite: true });
}

function isExpired(message, now = Date.now()) {
    const retention = config.storage.textRetentionTime;
    let ts = message && message.timestamp;
    if (typeof ts === 'string') ts = Date.parse(ts);
    if (typeof ts !== 'number' || Number.isNaN(ts)) ts = 0;
    return (now - ts) > retention;
}

function pruneExpired(messages, now = Date.now()) {
    const kept = [];
    let removedCount = 0;
    let removedSize = 0;
    for (const m of messages) {
        if (isExpired(m, now)) {
            removedCount++;
            removedSize += (typeof m.size === 'number') ? m.size : 0;
        } else {
            kept.push(m);
        }
    }
    return { kept, removedCount, removedSize };
}

const messageStore = {
    /**
     * 追加一条消息（带锁）。若历史中已存在相同内容哈希且未过期，返回重复标记，不重复入库内容判断。
     */
    append(messageData) {
        return withLock(async () => {
            let messages = await loadRaw();
            const { kept } = pruneExpired(messages);
            messages = kept;

            // 相同内容哈希去重（在锁内判定，避免并发误判）
            const duplicate = messages.find(
                m => m && m.contentHash === messageData.contentHash
            ) || null;

            if (!duplicate) {
                messages.unshift(messageData);
                if (messages.length > MAX_MESSAGES) {
                    messages = messages.slice(0, MAX_MESSAGES);
                }
                await saveAll(messages);
            } else {
                // 即使重复，也保存一条历史记录（标记 isDuplicate），保持前端行为一致
                messages.unshift(messageData);
                if (messages.length > MAX_MESSAGES) {
                    messages = messages.slice(0, MAX_MESSAGES);
                }
                await saveAll(messages);
            }

            return {
                duplicate: Boolean(duplicate),
                total: messages.length
            };
        });
    },

    /**
     * 获取最近的消息（自动剔除过期记录并回写）
     */
    getRecent(limit = 50) {
        return withLock(async () => {
            const messages = await loadRaw();
            const { kept, removedCount } = pruneExpired(messages);
            if (removedCount > 0) {
                try {
                    await saveAll(kept);
                } catch (error) {
                    logger.error('Failed to persist pruned message history:', error.message);
                }
            }
            return kept.slice(0, limit);
        });
    },

    /**
     * 清空历史（需管理员鉴权后调用）
     */
    clear() {
        return withLock(async () => {
            await ensureInit();
            try {
                await fs.unlink(DATA_FILE);
            } catch (error) {
                if (error.code !== 'ENOENT') throw error;
            }
        });
    },

    /**
     * 定时清理任务调用的过期清理
     */
    async cleanupExpired() {
        return withLock(async () => {
            const messages = await loadRaw();
            const { kept, removedCount, removedSize } = pruneExpired(messages);
            if (removedCount > 0) {
                await saveAll(kept);
                logger.info(`Message history pruned: ${removedCount} expired messages removed`);
            }
            return {
                removedCount,
                removedSize,
                remaining: kept.length
            };
        });
    }
};

module.exports = messageStore;
