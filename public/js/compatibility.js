
/*
 * 浏览器兼容性检查和错误处理
 */
(function() {
    'use strict';
    
    // 检查浏览器支持
    function checkBrowserSupport() {
        const features = {
            fetch: typeof fetch !== 'undefined',
            promise: typeof Promise !== 'undefined',
            abortController: typeof AbortController !== 'undefined',
            blob: typeof Blob !== 'undefined',
            url: typeof URL !== 'undefined'
        };
        
        const unsupported = Object.keys(features).filter(key => !features[key]);
        
        if (unsupported.length > 0) {
            console.warn('浏览器不支持以下功能:', unsupported);
            showCompatibilityWarning(unsupported);
        }
        
        return unsupported.length === 0;
    }
    
    function showCompatibilityWarning(unsupported) {
        const warning = document.createElement('div');
        warning.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            background: #ff6b6b;
            color: white;
            padding: 10px;
            text-align: center;
            z-index: 10000;
            font-family: Arial, sans-serif;
        `;
        warning.innerHTML = `
            ⚠️ 浏览器兼容性警告：您的浏览器不支持 ${unsupported.join(', ')}。
            建议使用 Chrome 60+、Firefox 55+ 或 Safari 12+ 以获得最佳体验。
        `;
        
        document.body.insertBefore(warning, document.body.firstChild);
        
        setTimeout(() => {
            if (warning.parentNode) {
                warning.parentNode.removeChild(warning);
            }
        }, 10000);
    }
    
    // 全局错误处理
    function setupErrorHandling() {
        // 捕获未处理的Promise错误
        window.addEventListener('unhandledrejection', function(event) {
            console.error('未处理的Promise错误:', event.reason);
            
            // 防止浏览器扩展相关的错误显示给用户
            if (event.reason && event.reason.message && 
                event.reason.message.includes('message channel closed')) {
                event.preventDefault();
                console.log('已忽略浏览器扩展相关错误');
            }
        });
        
        // 捕获全局错误
        window.addEventListener('error', function(event) {
            console.error('全局错误:', event.error);
            
            // 防止某些扩展错误影响用户体验
            if (event.filename && event.filename.includes('extension://')) {
                event.preventDefault();
                console.log('已忽略浏览器扩展错误');
            }
        });
    }
    
    // 页面加载完成后执行检查
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() {
            checkBrowserSupport();
            setupErrorHandling();
        });
    } else {
        checkBrowserSupport();
        setupErrorHandling();
    }
})();
