/*
 * 文件传输助手 - 管理令牌鉴权中间件
 * 功能：保护删除文件、批量删除、清空历史、手动清理等危险操作
 * 令牌来源：
 *   1. 环境变量 ADMIN_TOKEN（推荐，部署时显式设置）
 *   2. 未设置时自动生成随机令牌，持久化到 data/admin_token.txt（首启生成，重启不变）
 * 请求携带方式：请求头 X-Admin-Token，或查询参数 ?token=xxx
 */

const crypto = require('crypto');
const fs = require('fs-extra');
const path = require('path');
const config = require('../config/config');
const logger = require('../utils/logger');

let cachedToken = null;

function getAdminToken() {
    if (cachedToken) return cachedToken;

    if (config.security.adminToken) {
        cachedToken = config.security.adminToken;
        return cachedToken;
    }

    // 无环境变量：自动生成并持久化
    const tokenFile = path.join(config.storage.dataDir, 'admin_token.txt');
    try {
        if (fs.existsSync(tokenFile)) {
            const existing = fs.readFileSync(tokenFile, 'utf8').trim();
            if (existing) {
                cachedToken = existing;
                return cachedToken;
            }
        }

        fs.ensureDirSync(config.storage.dataDir);
        const generated = crypto.randomBytes(24).toString('hex');
        fs.writeFileSync(tokenFile, generated, { encoding: 'utf8', mode: 0o600 });
        cachedToken = generated;
        logger.info(`Admin token auto-generated and saved to: ${tokenFile}`);
        logger.info('Deletion/clear-history operations now require the admin token.');
        return cachedToken;
    } catch (error) {
        logger.error('Failed to load/generate admin token:', error.message);
        return null;
    }
}

function tokensMatch(provided, expected) {
    try {
        const a = Buffer.from(String(provided));
        const b = Buffer.from(String(expected));
        if (a.length !== b.length) return false;
        return crypto.timingSafeEqual(a, b);
    } catch (error) {
        return false;
    }
}

function requireAdmin(req, res, next) {
    const expected = getAdminToken();
    if (!expected) {
        return res.status(503).json({
            success: false,
            message: '管理令牌不可用，请检查服务器 data/admin_token.txt 或 ADMIN_TOKEN 环境变量',
            code: 'ADMIN_TOKEN_UNAVAILABLE'
        });
    }

    const provided = req.get('X-Admin-Token') || (req.query && req.query.token) || '';
    if (!tokensMatch(provided, expected)) {
        return res.status(401).json({
            success: false,
            message: '需要管理令牌（请在请求头携带 X-Admin-Token）',
            code: 'ADMIN_TOKEN_REQUIRED'
        });
    }
    next();
}

module.exports = { requireAdmin, getAdminToken };
