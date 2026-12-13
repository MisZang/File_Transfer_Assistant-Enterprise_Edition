/*
 * 文件传输助手 - 前端交互逻辑
 * 功能：实现文件上传、下载、列表获取、拖拽交互等功能
 * 依赖：原生JavaScript ES6+，无外部依赖
 * 兼容性：现代浏览器 (Chrome 60+, Firefox 55+, Safari 12+)
 */

class FileTransferApp {
    constructor() {
        this.apiBase = '/api';
        this.maxFileSize = 100 * 1024 * 1024; // 100MB
        this.allowedTypes = []; // 允许所有类型
        this.uploadQueue = [];
        this.isUploading = false;
        
        // 文件列表分页状态（重构修复：原先不带分页参数，超过 50 个后旧文件在界面上“消失”）
        this.filesPage = 1;
        this.filesPageSize = 50;
        this.filesTotalPages = 1;
        this.filesTotal = 0;
        
        // 管理令牌（删除文件、清空历史需要；首次使用时输入一次，存入 localStorage）
        this.adminToken = localStorage.getItem('fta_admin_token') || '';
        
        // 自动刷新相关配置
        this.autoRefreshInterval = 5000; // 5秒刷新一次
        this.fileListTimer = null;
        this.messageHistoryTimer = null;
        
        // 请求频率限制
        this.lastFileListRequest = 0;
        this.lastMessageHistoryRequest = 0;
        this.minRequestInterval = 4000; // 最小请求间隔4秒
        this.isInitialized = false; // 初始化标志
        
        // 刷新监控相关配置
        this.refreshTimeout = 5000; // 5秒超时
        this.lastFileListUpdate = Date.now();
        this.lastMessageHistoryUpdate = Date.now();
        this.refreshMonitorTimer = null;
        
        this.initializeElements();
        this.bindEvents();
        this.loadFileList(true); // 初始化时强制加载
        this.loadMessageHistory(true); // 从服务器加载消息历史记录，初始化时强制加载
        
        // 启动自动刷新
        this.startAutoRefresh();
        
        // 启动刷新监控
        this.startRefreshMonitor();
        
        // 标记为已初始化
        this.isInitialized = true;
    }

    /**
     * 初始化DOM元素引用
     */
    initializeElements() {
        // 选项卡相关元素
        this.fileTabBtn = document.getElementById('fileTabBtn');
        this.textTabBtn = document.getElementById('textTabBtn');
        this.fileUploadSection = document.getElementById('fileUploadSection');
        this.textTransferSection = document.getElementById('textTransferSection');
        
        // 上传相关元素
        this.dropZone = document.getElementById('dropZone');
        this.fileInput = document.getElementById('fileInput');
        this.selectFileBtn = document.getElementById('selectFileBtn');
        this.uploadProgress = document.getElementById('uploadProgress');
        this.progressFill = document.getElementById('progressFill');
        this.progressText = document.getElementById('progressText');
        this.uploadMessage = document.getElementById('uploadMessage');
        
        // 文字传输相关元素
        this.textTitle = document.getElementById('textTitle');
        this.textContent = document.getElementById('textContent');
        this.charCount = document.getElementById('charCount');
        this.sendTextBtn = document.getElementById('sendTextBtn');
        this.refreshTextBtn = document.getElementById('refreshTextBtn');
        this.textStatus = document.getElementById('textStatus');
        
        // 消息历史相关元素
        this.textMessages = document.getElementById('textMessages');
        this.messagesContainer = document.getElementById('messagesContainer');
        this.messagesEmpty = document.getElementById('messagesEmpty');
        this.clearHistoryBtn = document.getElementById('clearHistoryBtn');
        
        // 文件列表相关元素
        this.filesContainer = document.getElementById('filesContainer');
        this.filesEmpty = document.getElementById('filesEmpty');
        this.filesList = document.getElementById('filesList');
        this.refreshBtn = document.getElementById('refreshBtn');
        this.viewAllBtn = document.getElementById('viewAllBtn');
        
        // 模态框和通知元素
        this.modal = document.getElementById('modal');
        this.modalTitle = document.getElementById('modalTitle');
        this.modalBody = document.getElementById('modalBody');
        this.modalClose = document.getElementById('modalClose');

        this.toast = document.getElementById('toast');
        this.toastIcon = document.getElementById('toastIcon');
        this.toastMessage = document.getElementById('toastMessage');
        
        // 底部链接
        this.aboutBtn = document.getElementById('aboutBtn');
        this.helpBtn = document.getElementById('helpBtn');
    }

    /**
     * 绑定事件监听器
     */
    bindEvents() {
        // 文件选择和拖拽事件
        if (this.selectFileBtn && this.fileInput) {
            this.selectFileBtn.addEventListener('click', () => this.fileInput.click());
            this.fileInput.addEventListener('change', (e) => this.handleFileSelect(e));
        }
        
        // 拖拽事件
        if (this.dropZone && this.fileInput) {
            this.dropZone.addEventListener('click', () => this.fileInput.click());
            this.dropZone.addEventListener('dragover', (e) => this.handleDragOver(e));
            this.dropZone.addEventListener('dragleave', (e) => this.handleDragLeave(e));
            this.dropZone.addEventListener('drop', (e) => this.handleDrop(e));
        }
        
        // 按钮事件
        if (this.refreshBtn) {
            this.refreshBtn.addEventListener('click', () => this.refreshContent());
        }
        if (this.viewAllBtn) {
            this.viewAllBtn.addEventListener('click', () => {
                this.filesPage = 1;
                this.loadFileList(true);
            });
        }
        
        // 模态框事件
        if (this.modalClose) {
            this.modalClose.addEventListener('click', () => this.closeModal());
        }
        if (this.modal) {
            this.modal.addEventListener('click', (e) => {
                if (e.target === this.modal) this.closeModal();
            });
        }
        
        // 选项卡切换事件
        if (this.fileTabBtn) {
            this.fileTabBtn.addEventListener('click', () => this.switchTab('file'));
        }
        if (this.textTabBtn) {
            this.textTabBtn.addEventListener('click', () => this.switchTab('text'));
        }
        
        // 文字传输事件
        if (this.textContent) {
            this.textContent.addEventListener('input', () => this.updateCharCount());
        }
        if (this.sendTextBtn) {
            this.sendTextBtn.addEventListener('click', () => this.sendText());
        }
        if (this.refreshTextBtn) {
            this.refreshTextBtn.addEventListener('click', () => {
                // 添加刷新动画
                this.refreshTextBtn.classList.add('refreshing');
                this.refreshContent();
                // 移除动画类
                setTimeout(() => {
                    this.refreshTextBtn.classList.remove('refreshing');
                }, 1000);
            });
        }
        if (this.clearHistoryBtn) {
            // 重构修复：原先错绑了 clearText()（只清空输入框），点击后历史根本不会被清空
            this.clearHistoryBtn.addEventListener('click', () => this.clearMessageHistory());
        }
        
        // 底部链接事件
        if (this.aboutBtn) {
            this.aboutBtn.addEventListener('click', () => this.showAbout());
        }
        if (this.helpBtn) {
            this.helpBtn.addEventListener('click', () => this.showHelp());
        }
        
        // 键盘事件
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') this.closeModal();
        });
        
        // 防止页面默认拖拽行为
        document.addEventListener('dragover', (e) => e.preventDefault());
        document.addEventListener('drop', (e) => e.preventDefault());
        
        // 页面可见性变化事件
        document.addEventListener('visibilitychange', () => this.handleVisibilityChange());
        
        // 抑制浏览器扩展相关的错误信息
        window.addEventListener('error', (e) => {
            // 忽略浏览器扩展相关的错误
            if (e.message && e.message.includes('extension')) {
                e.preventDefault();
                return false;
            }
        });
        
        // 抑制未处理的Promise拒绝（通常由浏览器扩展引起）
        window.addEventListener('unhandledrejection', (e) => {
            if (e.reason && e.reason.message && 
                (e.reason.message.includes('Extension') || 
                 e.reason.message.includes('extension') ||
                 e.reason.message.includes('connection') ||
                 e.reason.message.includes('runtime') ||
                 e.reason.message.includes('listener indicated an asynchronous response') ||
                 e.reason.message.includes('message channel closed'))) {
                e.preventDefault();
                return false;
            }
        });
        
        // 抑制Chrome扩展相关的异步监听器错误
        window.addEventListener('error', (e) => {
            if (e.error && e.error.message && 
                (e.error.message.includes('listener indicated an asynchronous response') ||
                 e.error.message.includes('message channel closed'))) {
                e.preventDefault();
                return false;
            }
        }, true);
    }

    /**
     * 处理文件选择
     */
    handleFileSelect(event) {
        const files = Array.from(event.target.files);
        this.processFiles(files);
        // 清空input以允许重复选择同一文件
        event.target.value = '';
    }

    /**
     * 处理拖拽悬停
     */
    handleDragOver(event) {
        event.preventDefault();
        this.dropZone.classList.add('drag-over');
    }

    /**
     * 处理拖拽离开
     */
    handleDragLeave(event) {
        event.preventDefault();
        if (!this.dropZone.contains(event.relatedTarget)) {
            this.dropZone.classList.remove('drag-over');
        }
    }

    /**
     * 处理文件拖拽放置
     */
    handleDrop(event) {
        event.preventDefault();
        this.dropZone.classList.remove('drag-over');
        
        const files = Array.from(event.dataTransfer.files);
        this.processFiles(files);
    }

    /**
     * 处理文件列表
     */
    processFiles(files) {
        if (files.length === 0) return;
        
        // 验证文件
        const validFiles = files.filter(file => this.validateFile(file));
        
        if (validFiles.length === 0) {
            this.showToast('❌', '没有有效的文件可以上传', 'error');
            return;
        }
        
        // 添加到上传队列
        this.uploadQueue.push(...validFiles);
        
        // 开始上传
        if (!this.isUploading) {
            this.startUpload();
        }
    }

    /**
     * 验证文件
     */
    validateFile(file) {
        // 检查文件大小
        if (file.size > this.maxFileSize) {
            this.showToast('❌', `文件 "${file.name}" 超过大小限制 (${this.formatFileSize(this.maxFileSize)})`, 'error');
            return false;
        }
        
        // 检查文件类型（如果有限制）
        if (this.allowedTypes.length > 0) {
            const fileType = file.type || this.getFileTypeFromName(file.name);
            if (!this.allowedTypes.includes(fileType)) {
                this.showToast('❌', `文件类型 "${fileType}" 不被支持`, 'error');
                return false;
            }
        }
        
        return true;
    }

    /**
     * 开始上传文件
     */
    async startUpload() {
        if (this.uploadQueue.length === 0 || this.isUploading) return;
        
        this.isUploading = true;
        this.showUploadProgress();
        
        while (this.uploadQueue.length > 0) {
            const file = this.uploadQueue.shift();
            try {
                await this.uploadFile(file);
            } catch (error) {
                console.error('Upload error:', error);
                this.showUploadMessage(`上传失败: ${error.message}`, 'error');
            }
        }
        
        this.isUploading = false;
        this.hideUploadProgress();
        this.loadFileList(); // 刷新文件列表
    }

    /**
     * 上传单个文件
     */
    uploadFile(file) {
        return new Promise((resolve, reject) => {
            const formData = new FormData();
            formData.append('file', file);
            
            const xhr = new XMLHttpRequest();
            
            // 上传进度
            xhr.upload.addEventListener('progress', (e) => {
                if (e.lengthComputable) {
                    const percentComplete = (e.loaded / e.total) * 100;
                    this.updateProgress(percentComplete, `上传中... ${Math.round(percentComplete)}%`);
                }
            });
            
            // 上传完成
            xhr.addEventListener('load', () => {
                if (xhr.status === 200) {
                    try {
                        const response = JSON.parse(xhr.responseText);
                        this.showUploadMessage(`文件 "${file.name}" 上传成功`, 'success');
                        resolve(response);
                    } catch (error) {
                        reject(new Error('服务器响应格式错误'));
                    }
                } else {
                    try {
                        const error = JSON.parse(xhr.responseText);
                        // 重构修复：后端错误字段是 error 而非 message，原先永远只提示“上传失败”
                        const reason = error.error || error.message || `上传失败 (${xhr.status})`;
                        reject(new Error(reason));
                    } catch {
                        reject(new Error(`上传失败 (${xhr.status})`));
                    }
                }
            });
            
            // 上传错误
            xhr.addEventListener('error', () => {
                reject(new Error('网络错误'));
            });
            
            // 上传超时
            xhr.addEventListener('timeout', () => {
                reject(new Error('上传超时'));
            });
            
            xhr.timeout = 300000; // 5分钟超时
            xhr.open('POST', `${this.apiBase}/upload`);
            xhr.send(formData);
        });
    }

    /**
     * 加载文件列表
     */
    async loadFileList(force = false) {
        // 检查请求频率限制（除非强制刷新）
        const now = Date.now();
        if (!force && now - this.lastFileListRequest < this.minRequestInterval) {
            console.log('请求过于频繁，跳过此次文件列表加载');
            return;
        }
        
        try {
            this.lastFileListRequest = now;
            
            // 携带分页参数，后端默认只返 50 条，不带参数时旧文件在界面上丢失
            const response = await fetch(
                `${this.apiBase}/files?page=${this.filesPage}&limit=${this.filesPageSize}&sort=uploadTime&order=desc`
            );
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            
            const data = await response.json();
            const pagination = data.pagination || {};
            this.filesTotalPages = Math.max(1, pagination.totalPages || 1);
            this.filesTotal = pagination.total || (data.files || []).length;
            this.renderFileList(data.files || []);
            this.lastFileListUpdate = Date.now(); // 更新文件列表刷新时间戳
            
        } catch (error) {
            console.error('Load files error:', error);
            this.showToast('❌', '加载文件列表失败', 'error');
            this.renderFileList([]);
        }
    }

    /**
     * 渲染文件列表
     */
    renderFileList(files) {
        if (files.length === 0 && this.filesPage <= 1) {
            this.filesEmpty.style.display = 'block';
            this.filesList.style.display = 'none';
            return;
        }
        
        this.filesEmpty.style.display = 'none';
        this.filesList.style.display = 'block';
        
        const itemsHtml = files.map(file => this.createFileItem(file)).join('');
        const pagerHtml = this.createPaginationBar();
        this.filesList.innerHTML = itemsHtml + pagerHtml;
        
        // 绑定下载事件
        this.filesList.querySelectorAll('.download-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.downloadFile(btn.dataset.filename);
            });
        });
        
        // 绑定删除事件（需要管理令牌）
        this.filesList.querySelectorAll('.delete-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.deleteFile(btn.dataset.filename, btn.dataset.originalname);
            });
        });
        
        // 绑定分页事件
        this.filesList.querySelectorAll('.page-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const target = parseInt(btn.dataset.page, 10);
                if (Number.isFinite(target) && target >= 1 && target <= this.filesTotalPages) {
                    this.goToFilesPage(target);
                }
            });
        });
    }
    
    /**
     * 生成分页条
     */
    createPaginationBar() {
        if (this.filesTotalPages <= 1) {
            return this.filesTotal > 0 ? `
                <div class="pagination-bar" style="display:flex;justify-content:center;padding:10px 0;font-size:12px;">
                    <span>共 ${this.filesTotal} 个文件</span>
                </div>` : '';
        }
        
        const prevDisabled = this.filesPage <= 1 ? 'disabled' : '';
        const nextDisabled = this.filesPage >= this.filesTotalPages ? 'disabled' : '';
        
        return `
            <div class="pagination-bar" style="display:flex;justify-content:center;align-items:center;gap:14px;padding:12px 0;">
                <button class="page-btn" data-page="${this.filesPage - 1}" ${prevDisabled}
                    style="padding:5px 14px;border:1px solid #d1d5db;border-radius:6px;background:transparent;font-size:13px;cursor:pointer;${prevDisabled ? 'opacity:0.5;cursor:not-allowed;' : ''}">上一页</button>
                <span style="font-size:13px;">第 ${this.filesPage} / ${this.filesTotalPages} 页 · 共 ${this.filesTotal} 个文件</span>
                <button class="page-btn" data-page="${this.filesPage + 1}" ${nextDisabled}
                    style="padding:5px 14px;border:1px solid #d1d5db;border-radius:6px;background:transparent;font-size:13px;cursor:pointer;${nextDisabled ? 'opacity:0.5;cursor:not-allowed;' : ''}">下一页</button>
            </div>
        `;
    }
    
    /**
     * 跳转到指定页
     */
    goToFilesPage(page) {
        this.filesPage = page;
        this.loadFileList(true);
    }
    
    /**
     * HTML 转义（重构修复：原先直接拼 innerHTML，文件名可注入脚本）
     */
    escapeHtml(text) {
        if (text === null || text === undefined) return '';
        return String(text)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    /**
     * 创建文件项HTML
     */
    createFileItem(file) {
        const icon = this.getFileIcon(file.originalName);
        const size = this.formatFileSize(file.size);
        const uploadTime = this.formatDate(file.uploadTime);
        // 重构修复：剩余时间改用后端返回的口径（后端过期时间因类型而异，前端硬编码 24 小时会误导）
        const timeLeft = file.remainingTimeFormatted || this.getTimeLeft(file.uploadTime, file.expiryTime);
        const safeName = this.escapeHtml(file.originalName);
        const safeTitle = safeName.replace(/"/g, '&quot;');
        
        return `
            <div class="file-item" data-filename="${this.escapeHtml(file.filename)}">
                <div class="file-icon">${icon}</div>
                <div class="file-info">
                    <div class="file-name" title="${safeTitle}">${safeName}</div>
                    <div class="file-meta">
                        <span>大小: ${size}</span>
                        <span>上传时间: ${uploadTime}</span>
                        <span class="time-left">剩余: ${timeLeft}</span>
                    </div>
                </div>
                <div class="file-actions">
                    <button class="download-btn" data-filename="${this.escapeHtml(file.filename)}" title="下载文件">
                        📥 下载
                    </button>
                    <button class="delete-btn" data-filename="${this.escapeHtml(file.filename)}" data-originalname="${safeTitle}" title="删除文件（需要管理令牌）">
                        🗑 删除
                    </button>
                </div>
            </div>
        `;
    }

    /**
     * 下载文件
     */
    downloadFile(filename) {
        const link = document.createElement('a');
        link.href = `${this.apiBase}/download/${encodeURIComponent(filename)}`;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        this.showToast('📥', `开始下载 "${filename}"`, 'info');
    }

    /**
     * 显示上传进度
     */
    showUploadProgress() {
        this.uploadProgress.style.display = 'block';
        this.updateProgress(0, '准备上传...');
    }

    /**
     * 隐藏上传进度
     */
    hideUploadProgress() {
        setTimeout(() => {
            this.uploadProgress.style.display = 'none';
        }, 1000);
    }

    /**
     * 更新进度条
     */
    updateProgress(percent, text) {
        this.progressFill.style.width = `${percent}%`;
        this.progressText.textContent = text;
    }

    /**
     * 显示上传消息
     */
    showUploadMessage(message, type = 'info') {
        this.uploadMessage.textContent = message;
        this.uploadMessage.className = `upload-message ${type}`;
        this.uploadMessage.style.display = 'block';
        
        setTimeout(() => {
            this.uploadMessage.style.display = 'none';
        }, 5000);
    }



    /**
     * 显示Toast通知
     */
    showToast(icon, message, type = 'info') {
        // 防护性检查，避免元素为null时出错
        if (!this.toastIcon || !this.toastMessage || !this.toast) {
            console.warn('Toast elements not found, skipping toast display');
            return;
        }
        
        this.toastIcon.textContent = icon;
        this.toastMessage.textContent = message;
        this.toast.className = `toast ${type}`;
        this.toast.style.display = 'block';
        
        setTimeout(() => {
            if (this.toast) {
                this.toast.style.display = 'none';
            }
        }, 4000);
    }

    /**
     * 显示模态框
     */
    showModal(title, content) {
        this.modalTitle.textContent = title;
        this.modalBody.innerHTML = content;
        this.modal.style.display = 'flex';
        document.body.style.overflow = 'hidden';
    }

    /**
     * 关闭模态框
     */
    closeModal() {
        this.modal.style.display = 'none';
        document.body.style.overflow = '';
    }

    /**
     * 显示关于信息
     */
    showAbout() {
        const content = `
            <div style="text-align: center; padding: 20px;">
                <div style="font-size: 3rem; margin-bottom: 16px;">📁</div>
                <h3 style="margin-bottom: 16px;">文件传输助手</h3>
                <p style="color: var(--text-secondary); margin-bottom: 20px;">版本 1.0.0</p>
                <div style="text-align: left; line-height: 1.8;">
                    <p><strong>功能特性：</strong></p>
                    <ul style="margin: 10px 0; padding-left: 20px;">
                        <li>无需登录，即传即用</li>
                        <li>支持拖拽上传</li>
                        <li>文件24小时自动清理</li>
                        <li>响应式设计，适配移动端</li>
                        <li>苹果风格界面设计</li>
                    </ul>
                    <p style="margin-top: 20px;"><strong>技术栈：</strong></p>
                    <p style="color: var(--text-secondary);">前端：HTML5 + CSS3 + JavaScript<br>后端：Node.js + Express.js</p>
                </div>
            </div>
        `;
        this.showModal('关于', content);
    }

    /**
     * 显示帮助信息
     */
    showHelp() {
        const content = `
            <div style="line-height: 1.8;">
                <h4 style="margin-bottom: 16px;">📤 如何上传文件？</h4>
                <ul style="margin-bottom: 24px; padding-left: 20px;">
                    <li>点击"选择文件"按钮选择文件</li>
                    <li>或直接拖拽文件到上传区域</li>
                    <li>支持同时上传多个文件</li>
                    <li>单个文件最大支持 100MB</li>
                </ul>
                
                <h4 style="margin-bottom: 16px;">📥 如何下载文件？</h4>
                <ul style="margin-bottom: 24px; padding-left: 20px;">
                    <li>在文件列表中点击"下载"按钮</li>
                    <li>文件将自动开始下载</li>
                    <li>支持所有常见文件类型</li>
                </ul>
                
                <h4 style="margin-bottom: 16px;">⏰ 文件保存时间</h4>
                <ul style="margin-bottom: 24px; padding-left: 20px;">
                    <li>文件上传后保存24小时</li>
                    <li>24小时后自动删除</li>
                    <li>请及时下载重要文件</li>
                </ul>
                
                <h4 style="margin-bottom: 16px;">❓ 常见问题</h4>
                <ul style="padding-left: 20px;">
                    <li><strong>上传失败？</strong> 检查网络连接和文件大小</li>
                    <li><strong>找不到文件？</strong> 可能已被自动清理</li>
                    <li><strong>下载缓慢？</strong> 与网络环境有关</li>
                </ul>
            </div>
        `;
        this.showModal('使用帮助', content);
    }

    /**
     * 获取文件图标
     */
    getFileIcon(filename) {
        if (!filename || typeof filename !== 'string') {
            return '📄'; // 默认文件图标
        }
        const ext = filename.split('.').pop().toLowerCase();
        const iconMap = {
            // 图片
            'jpg': '🖼️', 'jpeg': '🖼️', 'png': '🖼️', 'gif': '🖼️', 'bmp': '🖼️', 'svg': '🖼️', 'webp': '🖼️',
            // 视频
            'mp4': '🎬', 'avi': '🎬', 'mov': '🎬', 'wmv': '🎬', 'flv': '🎬', 'mkv': '🎬', 'webm': '🎬',
            // 音频
            'mp3': '🎵', 'wav': '🎵', 'flac': '🎵', 'aac': '🎵', 'ogg': '🎵', 'm4a': '🎵',
            // 文档
            'pdf': '📄', 'doc': '📝', 'docx': '📝', 'txt': '📄', 'rtf': '📄',
            'xls': '📊', 'xlsx': '📊', 'csv': '📊',
            'ppt': '📊', 'pptx': '📊',
            // 压缩包
            'zip': '🗜️', 'rar': '🗜️', '7z': '🗜️', 'tar': '🗜️', 'gz': '🗜️',
            // 代码
            'js': '💻', 'html': '💻', 'css': '💻', 'json': '💻', 'xml': '💻',
            'py': '🐍', 'java': '☕', 'cpp': '💻', 'c': '💻', 'php': '💻',
            // 其他
            'exe': '⚙️', 'msi': '⚙️', 'dmg': '💿', 'iso': '💿'
        };
        return iconMap[ext] || '📄';
    }

    /**
     * 格式化文件大小
     */
    formatFileSize(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    /**
     * 格式化日期
     */
    formatDate(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        const diff = now - date;
        
        if (diff < 60000) { // 1分钟内
            return '刚刚';
        } else if (diff < 3600000) { // 1小时内
            return `${Math.floor(diff / 60000)}分钟前`;
        } else if (diff < 86400000) { // 24小时内
            return `${Math.floor(diff / 3600000)}小时前`;
        } else {
            return date.toLocaleDateString('zh-CN', {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        }
    }

    /**
     * 获取剩余时间（优先用后端返回的到期时间，避免前端硬编码 24 小时）
     */
    getTimeLeft(uploadTime, expiryTime) {
        const expireDate = expiryTime ? new Date(expiryTime) : new Date(new Date(uploadTime).getTime() + 24 * 60 * 60 * 1000);
        const now = new Date();
        const timeLeft = expireDate - now;
        
        if (timeLeft <= 0) {
            return '已过期';
        }
        
        const hours = Math.floor(timeLeft / (1000 * 60 * 60));
        const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));
        
        if (hours > 0) {
            return `${hours}小时${minutes}分钟`;
        } else {
            return `${minutes}分钟`;
        }
    }
    
    /**
     * 携带管理令牌的受保护请求（401 时提示输入令牌并重试一次）
     */
    async adminFetch(url, options = {}) {
        const doFetch = async (token) => {
            const headers = Object.assign({}, options.headers || {});
            if (token) {
                headers['X-Admin-Token'] = token;
            }
            return fetch(url, Object.assign({}, options, { headers }));
        };
        
        let response = await doFetch(this.adminToken);
        
        if (response.status === 401) {
            const input = window.prompt('该操作需要管理令牌（详见服务器 data/admin_token.txt 或环境变量 ADMIN_TOKEN）：');
            if (input && input.trim()) {
                this.adminToken = input.trim();
                localStorage.setItem('fta_admin_token', this.adminToken);
                response = await doFetch(this.adminToken);
            }
        }
        
        return response;
    }
    
    /**
     * 删除文件（需管理令牌）
     */
    async deleteFile(filename, originalName) {
        if (!confirm(`确定要删除文件 "${originalName || filename}" 吗？`)) {
            return;
        }
        
        try {
            const response = await this.adminFetch(`${this.apiBase}/files/${encodeURIComponent(filename)}`, {
                method: 'DELETE'
            });
            
            const result = await response.json();
            
            if (response.ok && result.success) {
                this.showToast('🗑', '文件已删除', 'success');
                this.loadFileList(true);
            } else {
                this.showToast('❌', result.message || result.error || '删除失败', 'error');
            }
        } catch (error) {
            console.error('Delete file failed:', error);
            this.showToast('❌', '删除失败，请稍后重试', 'error');
        }
    }

    /**
     * 从文件名获取文件类型
     */
    getFileTypeFromName(filename) {
        const ext = filename.split('.').pop().toLowerCase();
        const typeMap = {
            'jpg': 'image/jpeg', 'jpeg': 'image/jpeg', 'png': 'image/png', 'gif': 'image/gif',
            'pdf': 'application/pdf', 'txt': 'text/plain', 'doc': 'application/msword',
            'zip': 'application/zip', 'mp3': 'audio/mpeg', 'mp4': 'video/mp4'
        };
        return typeMap[ext] || 'application/octet-stream';
    }

    /**
     * 切换选项卡
     */
    switchTab(tab) {
        // 更新选项卡按钮状态
        this.fileTabBtn.classList.toggle('active', tab === 'file');
        this.textTabBtn.classList.toggle('active', tab === 'text');
        
        // 切换显示区域
        this.fileUploadSection.style.display = tab === 'file' ? 'block' : 'none';
        this.textTransferSection.style.display = tab === 'text' ? 'block' : 'none';
        
        // 隐藏状态消息
        this.hideUploadProgress();
        this.hideTextStatus();
    }

    /**
     * 更新字符计数
     */
    updateCharCount() {
        const count = this.textContent.value.length;
        this.charCount.textContent = count;
        
        // 更新发送按钮状态
        this.sendTextBtn.disabled = count === 0 || count > 10000;
    }

    /**
     * 发送文字
     */
    async sendText() {
        const title = this.textTitle.value.trim();
        const content = this.textContent.value.trim();
        
        if (!content) {
            this.showTextStatus('请输入文字内容', 'error');
            return;
        }
        
        if (content.length > 10000) {
            this.showTextStatus('文字内容不能超过10000个字符', 'error');
            return;
        }
        
        try {
            this.sendTextBtn.disabled = true;
            this.showTextStatus('正在发送...', 'info');
            
            const requestData = {
                title: title || '未命名文字',
                content: content,
                type: 'text'
            };

            const response = await fetch(`${this.apiBase}/text`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(requestData)
            });
            
            const result = await response.json();
            
            if (response.ok && result.success) {
                this.showTextStatus('文字发送成功！', 'success');
                
                this.clearText();
                this.loadFileList(); // 刷新文件列表
                this.loadMessageHistory(); // 重新加载消息历史
            } else {
                throw new Error(result.message || '发送失败');
            }
        } catch (error) {
            console.error('发送文字失败:', error);
            this.showTextStatus(`发送失败: ${error.message}`, 'error');
        } finally {
            this.sendTextBtn.disabled = false;
        }
    }

    /**
     * 清空文字输入
     */
    clearText() {
        this.textTitle.value = '';
        this.textContent.value = '';
        this.updateCharCount();
        this.hideTextStatus();
    }

    /**
     * 显示文字传输状态
     */
    showTextStatus(message, type = 'info') {
        this.textStatus.textContent = message;
        this.textStatus.className = `text-status ${type}`;
        this.textStatus.style.display = 'block';
        
        // 自动隐藏成功和错误消息
        if (type === 'success' || type === 'error') {
            setTimeout(() => {
                this.hideTextStatus();
            }, 5000);
        }
    }

    /**
     * 隐藏文字传输状态
     */
    hideTextStatus() {
        this.textStatus.style.display = 'none';
    }

    /**
     * 计算文字内容的哈希值
     */
    async calculateTextHash(content) {
        const encoder = new TextEncoder();
        const data = encoder.encode(content);
        const hashBuffer = await crypto.subtle.digest('SHA-256', data);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    }

    /**
     * 添加消息到历史记录（发送成功后刷新历史）
     */
    addMessageToHistory(message) {
        // 不再使用本地存储，直接刷新服务器历史记录
        this.loadMessageHistory();
    }

    /**
     * 从服务器加载消息历史记录
     */
    async loadMessageHistory(force = false) {
        // 检查请求频率限制（除非强制刷新）
        const now = Date.now();
        if (!force && now - this.lastMessageHistoryRequest < this.minRequestInterval) {
            console.log('请求过于频繁，跳过此次消息历史加载');
            return;
        }
        
        try {
            this.lastMessageHistoryRequest = now;
            const response = await fetch(`${this.apiBase}/text/history?limit=50`);
            const result = await response.json();
            
            if (response.ok && result.success) {
                this.renderMessageHistory(result.data || []);
                this.lastMessageHistoryUpdate = Date.now(); // 更新消息历史刷新时间戳
            } else {
                console.error('Failed to load message history:', result.message);
                this.renderMessageHistory([]);
            }
        } catch (error) {
            console.error('Failed to load message history:', error);
            this.renderMessageHistory([]);
        }
    }

    /**
     * 获取消息历史记录（兼容性方法，现在返回空数组）
     */
    getMessageHistory() {
        // 此方法已废弃，消息历史现在从服务器获取
        return [];
    }

    /**
     * 渲染消息历史记录
     */
    renderMessageHistory(messages = []) {
        if (messages.length === 0) {
            this.messagesEmpty.style.display = 'block';
            this.messagesContainer.innerHTML = '';
            this.messagesContainer.appendChild(this.messagesEmpty);
            return;
        }
        
        this.messagesEmpty.style.display = 'none';
        this.messagesContainer.innerHTML = '';
        
        messages.forEach(message => {
            const messageElement = this.createMessageItem(message);
            this.messagesContainer.appendChild(messageElement);
        });
    }

    /**
     * 创建消息项元素
     */
    createMessageItem(message) {
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message-item';
        messageDiv.setAttribute('data-content', message.content);
        
        const messageHeader = document.createElement('div');
        messageHeader.className = 'message-header';
        
        const messageTitle = document.createElement('h4');
        messageTitle.className = 'message-title';
        messageTitle.textContent = message.title;
        
        const messageTime = document.createElement('span');
        messageTime.className = 'message-time';
        messageTime.textContent = this.formatDate(message.timestamp);
        
        messageHeader.appendChild(messageTitle);
        messageHeader.appendChild(messageTime);
        
        const messageContent = document.createElement('div');
        messageContent.className = 'message-content';
        messageContent.textContent = message.content;
        
        const messageActions = document.createElement('div');
        messageActions.className = 'message-actions';
        
        // 只显示复制提示，不显示分享链接（因为消息不再生成文件）
        const copyHint = document.createElement('span');
        copyHint.className = 'copy-hint';
        copyHint.textContent = '点击复制内容';
        
        messageActions.appendChild(copyHint);
        
        messageDiv.appendChild(messageHeader);
        messageDiv.appendChild(messageContent);
        messageDiv.appendChild(messageActions);
        
        // 添加点击复制功能
        messageDiv.addEventListener('click', () => {
            this.copyMessageContent(message.content);
        });
        
        return messageDiv;
    }

    /**
     * 复制消息内容
     */
    async copyMessageContent(content) {
        try {
            await navigator.clipboard.writeText(content);
            this.showToast('✅', '内容已复制到剪贴板', 'success');
        } catch (error) {
            console.error('Failed to copy content:', error);
            // 降级方案
            const textArea = document.createElement('textarea');
            textArea.value = content;
            document.body.appendChild(textArea);
            textArea.select();
            try {
                document.execCommand('copy');
                this.showToast('✅', '内容已复制到剪贴板', 'success');
            } catch (fallbackError) {
                this.showToast('❌', '复制失败，请手动复制', 'error');
            }
            document.body.removeChild(textArea);
        }
    }

    /**
     * 清空消息历史记录（需管理令牌）
     */
    async clearMessageHistory() {
        if (confirm('确定要清空所有消息历史吗？此操作不可撤销。')) {
            try {
                // 发送清空请求到服务器（携带管理令牌）
                const response = await this.adminFetch(`${this.apiBase}/text/history`, {
                    method: 'DELETE'
                });
                
                if (response.ok) {
                    this.renderMessageHistory([]);
                    this.showToast('🗑', '消息历史已清空', 'info');
                } else {
                    const result = await response.json().catch(() => ({}));
                    this.showToast('❌', result.message || '清空失败（需要管理令牌）', 'error');
                }
            } catch (error) {
                console.error('Clear message history failed:', error);
                this.showToast('❌', '清空失败，请稍后重试', 'error');
            }
        }
    }

    /**
     * 启动自动刷新
     */
    startAutoRefresh() {
        // 启动文件列表自动刷新
        this.fileListTimer = setInterval(() => {
            this.loadFileList();
        }, this.autoRefreshInterval);

        // 启动消息历史自动刷新
        this.messageHistoryTimer = setInterval(() => {
            this.loadMessageHistory();
        }, this.autoRefreshInterval);
    }

    /**
     * 停止自动刷新
     */
    stopAutoRefresh() {
        if (this.fileListTimer) {
            clearInterval(this.fileListTimer);
            this.fileListTimer = null;
        }
        if (this.messageHistoryTimer) {
            clearInterval(this.messageHistoryTimer);
            this.messageHistoryTimer = null;
        }
        this.stopRefreshMonitor();
    }

    /**
     * 重启自动刷新
     */
    restartAutoRefresh() {
        this.stopAutoRefresh();
        this.startAutoRefresh();
    }

    /**
     * 页面可见性变化处理
     */
    handleVisibilityChange() {
        // 如果还未初始化完成，跳过处理
        if (!this.isInitialized) {
            return;
        }
        
        if (document.hidden) {
            // 页面隐藏时停止自动刷新
            this.stopAutoRefresh();
            this.stopRefreshMonitor();
        } else {
            // 页面显示时重启自动刷新
            this.startAutoRefresh();
            this.startRefreshMonitor();
            // 立即刷新一次（强制刷新）
            this.loadFileList(true);
            this.loadMessageHistory(true);
        }
    }

    /**
     * 手动刷新内容
     */
    async refreshContent() {
        this.showToast('🔄', '正在刷新...', 'info');
        
        try {
            // 手动刷新时强制执行，绕过频率限制
            await Promise.all([
                this.loadFileList(true),
                this.loadMessageHistory(true)
            ]);
            
        } catch (error) {
            console.error('Refresh failed:', error);
        }
        
        this.restartAutoRefresh();
    }

    /**
     * 启动刷新监控
     */
    startRefreshMonitor() {
        this.refreshMonitorTimer = setInterval(() => {
            const now = Date.now();
            const fileListTimeout = now - this.lastFileListUpdate > this.refreshTimeout;
            const messageHistoryTimeout = now - this.lastMessageHistoryUpdate > this.refreshTimeout;
            
            if (fileListTimeout || messageHistoryTimeout) {
                this.showRefreshAlert();
            }
        }, 1000); // 每秒检查一次
    }

    /**
     * 停止刷新监控
     */
    stopRefreshMonitor() {
        if (this.refreshMonitorTimer) {
            clearInterval(this.refreshMonitorTimer);
            this.refreshMonitorTimer = null;
        }
    }

    /**
     * 显示刷新提醒（控制台输出）
     */
    showRefreshAlert() {
        console.warn('⚠️ 检测到页面内容超过5秒未刷新，可能存在网络问题。建议手动刷新页面。');
        console.log('💡 提示：您可以点击刷新按钮或按F5刷新页面');
        // 重置时间戳，避免重复提醒
        this.lastFileListUpdate = Date.now();
        this.lastMessageHistoryUpdate = Date.now();
    }
}

// 页面加载完成后初始化应用
document.addEventListener('DOMContentLoaded', () => {
    window.fileTransferApp = new FileTransferApp();
});

// 导出类以供测试使用
if (typeof module !== 'undefined' && module.exports) {
    module.exports = FileTransferApp;
}