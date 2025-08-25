# API 文档 - 文件传输助手

## 概述

文件传输助手提供了一套完整的RESTful API，支持文件上传、下载、列表查看、删除、文本传输等功能。所有API都遵循REST规范，使用JSON格式进行数据交换。

## 基础信息

- **Base URL**: `https://your-domain.com/api` 或 `http://localhost:3000/api`
- **API版本**: v1
- **数据格式**: JSON
- **字符编码**: UTF-8
- **时间格式**: ISO 8601 (YYYY-MM-DDTHH:mm:ss.sssZ)
- **文件保留时间**: 24小时自动清理
- **文本保留时间**: 8小时自动清理

## 通用响应格式

### 成功响应

```json
{
  "success": true,
  "data": {}, // 具体数据
  "message": "操作成功",
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

### 错误响应

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "错误描述",
    "details": {} // 详细错误信息（可选）
  },
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

## 错误码说明

| 错误码 | HTTP状态码 | 描述 |
|--------|------------|------|
| `VALIDATION_ERROR` | 400 | 请求参数验证失败 |
| `FILE_NOT_FOUND` | 404 | 文件不存在 |
| `FILE_EXPIRED` | 410 | 文件已过期 |
| `FILE_TOO_LARGE` | 413 | 文件大小超出限制 |
| `UNSUPPORTED_FILE_TYPE` | 415 | 不支持的文件类型 |
| `RATE_LIMIT_EXCEEDED` | 429 | 请求频率超出限制 |
| `INTERNAL_ERROR` | 500 | 服务器内部错误 |
| `STORAGE_ERROR` | 507 | 存储空间不足 |

## API 接口

### 1. 健康检查

检查服务状态。

**请求**
```
GET /api/health
```

**响应**
```json
{
  "success": true,
  "data": {
    "status": "healthy",
    "uptime": 3600,
    "version": "1.0.0",
    "timestamp": "2024-01-01T12:00:00.000Z"
  },
  "message": "服务运行正常",
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

### 2. 文件上传

上传单个或多个文件。

**请求**
```
POST /api/upload
Content-Type: multipart/form-data
```

**请求参数**
| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| `files` | File[] | 是 | 要上传的文件（支持多文件） |

**请求示例**
```javascript
const formData = new FormData();
formData.append('files', file1);
formData.append('files', file2);

fetch('/api/upload', {
  method: 'POST',
  body: formData
})
```

**响应**
```json
{
  "success": true,
  "data": {
    "files": [
      {
        "id": "1704110400000_abc123_document.pdf",
        "originalName": "document.pdf",
        "filename": "1704110400000_abc123_document.pdf",
        "size": 1048576,
        "mimeType": "application/pdf",
        "uploadTime": "2024-01-01T12:00:00.000Z",
        "expiresAt": "2024-01-02T12:00:00.000Z",
        "downloadUrl": "/api/download/1704110400000_abc123_document.pdf",
        "remainingTime": 86400
      }
    ],
    "totalFiles": 1,
    "totalSize": 1048576
  },
  "message": "文件上传成功",
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

### 3. 获取上传配置

获取上传相关的配置信息。

**请求**
```
GET /api/upload/config
```

**响应**
```json
{
  "success": true,
  "data": {
    "maxFileSize": 104857600,
    "maxFiles": 10,
    "allowedTypes": [
      "image/jpeg",
      "image/png",
      "image/gif",
      "application/pdf",
      "text/plain",
      "application/zip"
    ],
    "blockedExtensions": [
      ".exe",
      ".bat",
      ".cmd",
      ".scr"
    ],
    "retentionHours": 24
  },
  "message": "获取配置成功",
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

### 4. 文字传输

发送文字内容，支持去重和8小时自动销毁。

**请求**
```
POST /api/text
Content-Type: application/json
```

**请求参数**
| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| `title` | string | 否 | 文字标题（默认"未命名文字"） |
| `content` | string | 是 | 文字内容（最大10000字符） |
| `type` | string | 否 | 内容类型标识 |

**请求示例**
```javascript
fetch('/api/text', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    title: '我的笔记',
    content: '这是一段文字内容...'
  })
})
```

**响应**
```json
{
  "success": true,
  "data": {
    "id": "abc123def456",
    "filename": "我的笔记.txt",
    "originalName": "我的笔记",
    "size": 256,
    "mimeType": "text/plain",
    "uploadTime": "2024-01-01T12:00:00.000Z",
    "expiryTime": "2024-01-01T20:00:00.000Z",
    "remainingTime": 28800000,
    "isExpired": false,
    "downloadUrl": "/download/我的笔记.txt",
    "shareUrl": "http://localhost:3000/download/我的笔记.txt",
    "contentHash": "sha256hash...",
    "isDuplicate": false,
    "icon": "📝",
    "type": "text"
  },
  "message": "文字发送成功",
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

**去重响应（检测到相同内容）**
```json
{
  "success": true,
  "data": {
    "id": "existing123",
    "filename": "现有文件.txt",
    "originalName": "现有文件",
    "size": 256,
    "mimeType": "text/plain",
    "uploadTime": "2024-01-01T10:00:00.000Z",
    "expiryTime": "2024-01-01T18:00:00.000Z",
    "remainingTime": 21600000,
    "isExpired": false,
    "downloadUrl": "/download/现有文件.txt",
    "shareUrl": "http://localhost:3000/download/现有文件.txt",
    "isDuplicate": true,
    "icon": "📝",
    "type": "text"
  },
  "message": "检测到相同内容，已指向现有文件",
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

**特性说明**
- 文字内容自动保存为.txt文件
- 8小时后自动销毁（相比文件的24小时）
- 基于SHA-256哈希值进行内容去重
- 同名文件自动添加序号后缀
- 支持中文文件名和内容
- 速率限制：15分钟内最多20次请求

### 5. 文件下载

下载指定文件。

**请求**
```
GET /api/download/:filename
```

**路径参数**
| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| `filename` | string | 是 | 文件名 |

**查询参数**
| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| `download` | boolean | 否 | 是否强制下载（默认false） |

**请求示例**
```
GET /api/download/1704110400000_abc123_document.pdf
GET /api/download/1704110400000_abc123_document.pdf?download=true
```

**响应**
- 成功时返回文件内容
- 支持Range请求（断点续传）
- 设置适当的Content-Type和Content-Disposition头

**错误响应**
```json
{
  "success": false,
  "error": {
    "code": "FILE_NOT_FOUND",
    "message": "文件不存在或已过期"
  },
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

### 6. 获取文件信息

获取文件的元数据信息，不下载文件内容。

**请求**
```
GET /api/download/:filename/info
HEAD /api/download/:filename
```

**响应头**
```
Content-Type: application/json
X-File-Size: 1048576
X-File-Type: application/pdf
X-Upload-Time: 2024-01-01T12:00:00.000Z
X-Expires-At: 2024-01-02T12:00:00.000Z
X-Remaining-Time: 86400
```

**响应体（仅GET请求）**
```json
{
  "success": true,
  "data": {
    "filename": "1704110400000_abc123_document.pdf",
    "originalName": "document.pdf",
    "size": 1048576,
    "mimeType": "application/pdf",
    "uploadTime": "2024-01-01T12:00:00.000Z",
    "expiresAt": "2024-01-02T12:00:00.000Z",
    "remainingTime": 86400,
    "isExpired": false
  },
  "message": "获取文件信息成功",
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

### 7. 文件列表

获取所有可用文件的列表。

**请求**
```
GET /api/files
```

**查询参数**
| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| `page` | number | 否 | 页码（默认1） |
| `limit` | number | 否 | 每页数量（默认20，最大100） |
| `sort` | string | 否 | 排序字段（name, size, uploadTime, expiresAt） |
| `order` | string | 否 | 排序方向（asc, desc，默认desc） |
| `search` | string | 否 | 搜索关键词（文件名） |
| `type` | string | 否 | 文件类型过滤 |

**请求示例**
```
GET /api/files
GET /api/files?page=2&limit=10&sort=size&order=desc
GET /api/files?search=document&type=pdf
```

**响应**
```json
{
  "success": true,
  "data": {
    "files": [
      {
        "id": "1704110400000_abc123_document.pdf",
        "originalName": "document.pdf",
        "filename": "1704110400000_abc123_document.pdf",
        "size": 1048576,
        "mimeType": "application/pdf",
        "uploadTime": "2024-01-01T12:00:00.000Z",
        "expiresAt": "2024-01-02T12:00:00.000Z",
        "downloadUrl": "/api/download/1704110400000_abc123_document.pdf",
        "remainingTime": 86400,
        "icon": "file-pdf"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1,
      "hasNext": false,
      "hasPrev": false
    },
    "summary": {
      "totalFiles": 1,
      "totalSize": 1048576,
      "oldestFile": "2024-01-01T12:00:00.000Z",
      "newestFile": "2024-01-01T12:00:00.000Z"
    }
  },
  "message": "获取文件列表成功",
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

### 8. 删除单个文件

删除指定的文件。

**请求**
```
DELETE /api/files/:filename
```

**路径参数**
| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| `filename` | string | 是 | 文件名 |

**请求示例**
```
DELETE /api/files/1704110400000_abc123_document.pdf
```

**响应**
```json
{
  "success": true,
  "data": {
    "filename": "1704110400000_abc123_document.pdf",
    "originalName": "document.pdf",
    "deletedAt": "2024-01-01T12:00:00.000Z"
  },
  "message": "文件删除成功",
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

### 9. 批量删除文件

批量删除多个文件。

**请求**
```
POST /api/files/batch-delete
Content-Type: application/json
```

**请求体**
```json
{
  "filenames": [
    "1704110400000_abc123_document.pdf",
    "1704110400000_def456_image.jpg"
  ]
}
```

**响应**
```json
{
  "success": true,
  "data": {
    "deleted": [
      {
        "filename": "1704110400000_abc123_document.pdf",
        "originalName": "document.pdf",
        "success": true
      },
      {
        "filename": "1704110400000_def456_image.jpg",
        "originalName": "image.jpg",
        "success": true
      }
    ],
    "failed": [],
    "summary": {
      "total": 2,
      "deleted": 2,
      "failed": 0
    }
  },
  "message": "批量删除完成",
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

### 10. 手动清理过期文件

手动触发过期文件清理。

**请求**
```
POST /api/files/cleanup
```

**响应**
```json
{
  "success": true,
  "data": {
    "cleanupId": "cleanup_1704110400000",
    "startTime": "2024-01-01T12:00:00.000Z",
    "endTime": "2024-01-01T12:00:05.000Z",
    "duration": 5000,
    "filesScanned": 100,
    "filesDeleted": 15,
    "spaceFreed": 157286400,
    "deletedFiles": [
      {
        "filename": "expired_file_1.pdf",
        "size": 1048576,
        "expiredAt": "2024-01-01T11:00:00.000Z"
      }
    ]
  },
  "message": "清理完成",
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

### 11. 存储统计

获取存储空间使用统计。

**请求**
```
GET /api/files/stats
```

**响应**
```json
{
  "success": true,
  "data": {
    "storage": {
      "totalFiles": 25,
      "totalSize": 268435456,
      "averageFileSize": 10737418,
      "largestFile": {
        "filename": "large_video.mp4",
        "size": 52428800
      },
      "oldestFile": {
        "filename": "old_document.pdf",
        "uploadTime": "2024-01-01T08:00:00.000Z",
        "remainingTime": 14400
      }
    },
    "types": {
      "image": {
        "count": 10,
        "size": 52428800
      },
      "document": {
        "count": 8,
        "size": 104857600
      },
      "video": {
        "count": 5,
        "size": 104857600
      },
      "other": {
        "count": 2,
        "size": 6291456
      }
    },
    "cleanup": {
      "lastCleanup": "2024-01-01T06:00:00.000Z",
      "nextCleanup": "2024-01-01T18:00:00.000Z",
      "filesExpiringSoon": 3,
      "totalCleaned": 150,
      "totalSpaceFreed": 1610612736
    },
    "system": {
      "diskSpace": {
        "total": 107374182400,
        "used": 53687091200,
        "available": 53687091200,
        "usagePercent": 50
      },
      "uploadDirectory": "/var/www/file-transfer-assistant/uploads"
    }
  },
  "message": "获取统计信息成功",
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

### 12. 系统指标

获取系统运行指标。

**请求**
```
GET /api/metrics
```

**响应**
```json
{
  "success": true,
  "data": {
    "server": {
      "uptime": 86400,
      "version": "1.0.0",
      "nodeVersion": "v20.10.0",
      "platform": "linux",
      "arch": "x64"
    },
    "memory": {
      "used": 134217728,
      "total": 1073741824,
      "free": 939524096,
      "usagePercent": 12.5
    },
    "requests": {
      "total": 1500,
      "successful": 1450,
      "failed": 50,
      "successRate": 96.67,
      "averageResponseTime": 150
    },
    "uploads": {
      "total": 200,
      "successful": 195,
      "failed": 5,
      "totalSize": 2147483648,
      "averageSize": 10737418
    },
    "downloads": {
      "total": 800,
      "successful": 790,
      "failed": 10,
      "totalSize": 8589934592
    }
  },
  "message": "获取系统指标成功",
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

## 速率限制

为了保护服务器资源，API实施了速率限制：

| 端点类型 | 限制 | 时间窗口 |
|----------|------|----------|
| 文件上传 | 10次 | 1分钟 |
| 文件下载 | 30次 | 1分钟 |
| 文件列表 | 60次 | 1分钟 |
| 文件删除 | 20次 | 1分钟 |
| 其他API | 100次 | 1分钟 |

当超出限制时，服务器将返回429状态码：

```json
{
  "success": false,
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "message": "请求频率超出限制",
    "details": {
      "limit": 10,
      "window": 60,
      "retryAfter": 30
    }
  },
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

## 文件类型支持

### 支持的文件类型

| 类型 | MIME类型 | 扩展名 | 图标 |
|------|----------|--------|------|
| 图片 | image/jpeg, image/png, image/gif, image/webp | .jpg, .jpeg, .png, .gif, .webp | file-image |
| 文档 | application/pdf, application/msword, application/vnd.openxmlformats-officedocument.wordprocessingml.document | .pdf, .doc, .docx | file-pdf, file-word |
| 表格 | application/vnd.ms-excel, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet | .xls, .xlsx | file-excel |
| 演示 | application/vnd.ms-powerpoint, application/vnd.openxmlformats-officedocument.presentationml.presentation | .ppt, .pptx | file-powerpoint |
| 文本 | text/plain, text/csv, text/html, text/css, text/javascript | .txt, .csv, .html, .css, .js | file-text, file-code |
| 压缩 | application/zip, application/x-rar-compressed, application/x-7z-compressed | .zip, .rar, .7z | file-archive |
| 音频 | audio/mpeg, audio/wav, audio/ogg | .mp3, .wav, .ogg | file-audio |
| 视频 | video/mp4, video/avi, video/mov | .mp4, .avi, .mov | file-video |

### 禁止的文件类型

出于安全考虑，以下文件类型被禁止上传：

- 可执行文件：.exe, .bat, .cmd, .com, .scr, .msi
- 脚本文件：.vbs, .js (在某些情况下), .jar
- 系统文件：.dll, .sys, .ini

## 使用示例

### JavaScript/Fetch API

```javascript
// 文件上传
async function uploadFiles(files) {
  const formData = new FormData();
  files.forEach(file => formData.append('files', file));
  
  try {
    const response = await fetch('/api/upload', {
      method: 'POST',
      body: formData
    });
    
    const result = await response.json();
    if (result.success) {
      console.log('上传成功:', result.data);
    } else {
      console.error('上传失败:', result.error);
    }
  } catch (error) {
    console.error('网络错误:', error);
  }
}

// 获取文件列表
async function getFileList(page = 1, limit = 20) {
  try {
    const response = await fetch(`/api/files?page=${page}&limit=${limit}`);
    const result = await response.json();
    
    if (result.success) {
      return result.data;
    } else {
      throw new Error(result.error.message);
    }
  } catch (error) {
    console.error('获取文件列表失败:', error);
    throw error;
  }
}

// 下载文件
function downloadFile(filename) {
  const link = document.createElement('a');
  link.href = `/api/download/${filename}?download=true`;
  link.download = '';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// 删除文件
async function deleteFile(filename) {
  try {
    const response = await fetch(`/api/files/${filename}`, {
      method: 'DELETE'
    });
    
    const result = await response.json();
    if (result.success) {
      console.log('删除成功:', result.data);
    } else {
      console.error('删除失败:', result.error);
    }
  } catch (error) {
    console.error('网络错误:', error);
  }
}
```

### jQuery

```javascript
// 文件上传（带进度）
function uploadWithProgress(files) {
  const formData = new FormData();
  files.forEach(file => formData.append('files', file));
  
  $.ajax({
    url: '/api/upload',
    type: 'POST',
    data: formData,
    processData: false,
    contentType: false,
    xhr: function() {
      const xhr = new window.XMLHttpRequest();
      xhr.upload.addEventListener('progress', function(evt) {
        if (evt.lengthComputable) {
          const percentComplete = evt.loaded / evt.total * 100;
          console.log('上传进度:', percentComplete + '%');
        }
      }, false);
      return xhr;
    },
    success: function(result) {
      if (result.success) {
        console.log('上传成功:', result.data);
      } else {
        console.error('上传失败:', result.error);
      }
    },
    error: function(xhr, status, error) {
      console.error('网络错误:', error);
    }
  });
}
```

### cURL

```bash
# 文件上传
curl -X POST \
  -F "files=@/path/to/file1.pdf" \
  -F "files=@/path/to/file2.jpg" \
  http://localhost:3000/api/upload

# 获取文件列表
curl -X GET "http://localhost:3000/api/files?page=1&limit=10"

# 下载文件
curl -X GET "http://localhost:3000/api/download/filename.pdf" -o downloaded_file.pdf

# 删除文件
curl -X DELETE "http://localhost:3000/api/files/filename.pdf"

# 批量删除
curl -X POST \
  -H "Content-Type: application/json" \
  -d '{"filenames":["file1.pdf","file2.jpg"]}' \
  http://localhost:3000/api/files/batch-delete

# 获取统计信息
curl -X GET "http://localhost:3000/api/files/stats"
```

### Python Requests

```python
import requests
import json

# 文件上传
def upload_files(file_paths):
    url = 'http://localhost:3000/api/upload'
    files = []
    
    for file_path in file_paths:
        files.append(('files', open(file_path, 'rb')))
    
    try:
        response = requests.post(url, files=files)
        result = response.json()
        
        if result['success']:
            print('上传成功:', result['data'])
        else:
            print('上传失败:', result['error'])
    except Exception as e:
        print('错误:', e)
    finally:
        # 关闭文件
        for _, file_obj in files:
            file_obj.close()

# 获取文件列表
def get_file_list(page=1, limit=20):
    url = f'http://localhost:3000/api/files?page={page}&limit={limit}'
    
    try:
        response = requests.get(url)
        result = response.json()
        
        if result['success']:
            return result['data']
        else:
            raise Exception(result['error']['message'])
    except Exception as e:
        print('获取文件列表失败:', e)
        return None

# 下载文件
def download_file(filename, save_path):
    url = f'http://localhost:3000/api/download/{filename}'
    
    try:
        response = requests.get(url, stream=True)
        response.raise_for_status()
        
        with open(save_path, 'wb') as f:
            for chunk in response.iter_content(chunk_size=8192):
                f.write(chunk)
        
        print(f'文件已保存到: {save_path}')
    except Exception as e:
        print('下载失败:', e)

# 删除文件
def delete_file(filename):
    url = f'http://localhost:3000/api/files/{filename}'
    
    try:
        response = requests.delete(url)
        result = response.json()
        
        if result['success']:
            print('删除成功:', result['data'])
        else:
            print('删除失败:', result['error'])
    except Exception as e:
        print('错误:', e)
```

## 最佳实践

### 1. 错误处理

```javascript
async function apiCall(url, options = {}) {
  try {
    const response = await fetch(url, options);
    
    // 检查HTTP状态码
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const result = await response.json();
    
    // 检查业务逻辑成功状态
    if (!result.success) {
      throw new Error(result.error.message);
    }
    
    return result.data;
  } catch (error) {
    console.error('API调用失败:', error);
    throw error;
  }
}
```

### 2. 文件上传进度

```javascript
function uploadWithProgress(files, onProgress) {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    files.forEach(file => formData.append('files', file));
    
    const xhr = new XMLHttpRequest();
    
    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) {
        const progress = (event.loaded / event.total) * 100;
        onProgress(progress);
      }
    });
    
    xhr.addEventListener('load', () => {
      if (xhr.status === 200) {
        const result = JSON.parse(xhr.responseText);
        resolve(result);
      } else {
        reject(new Error(`Upload failed: ${xhr.status}`));
      }
    });
    
    xhr.addEventListener('error', () => {
      reject(new Error('Upload failed'));
    });
    
    xhr.open('POST', '/api/upload');
    xhr.send(formData);
  });
}
```

### 3. 重试机制

```javascript
async function apiCallWithRetry(url, options = {}, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await apiCall(url, options);
    } catch (error) {
      if (i === maxRetries - 1) throw error;
      
      // 指数退避
      const delay = Math.pow(2, i) * 1000;
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
}
```

### 4. 文件验证

```javascript
function validateFile(file) {
  const maxSize = 100 * 1024 * 1024; // 100MB
  const allowedTypes = [
    'image/jpeg', 'image/png', 'image/gif',
    'application/pdf', 'text/plain'
  ];
  
  if (file.size > maxSize) {
    throw new Error('文件大小超出限制（100MB）');
  }
  
  if (!allowedTypes.includes(file.type)) {
    throw new Error('不支持的文件类型');
  }
  
  return true;
}
```

## 文本传输 API

### 1. 发送文本内容

发送文本内容，支持自动去重和8小时自动清理。

**请求**
```
POST /api/text
Content-Type: application/json
```

**请求参数**
| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| `title` | string | 否 | 文本标题（默认为"未命名文字"） |
| `content` | string | 是 | 文本内容（最大10000字符） |
| `type` | string | 否 | 文本类型标识 |

**请求示例**
```json
{
  "title": "会议纪要",
  "content": "今天的会议讨论了项目进度...",
  "type": "meeting"
}
```

**响应（新内容）**
```json
{
  "success": true,
  "data": {
    "id": "msg_1704110400000_abc123",
    "title": "会议纪要",
    "content": "今天的会议讨论了项目进度...",
    "filename": "1704110400000_abc123_会议纪要.txt",
    "shareUrl": "/api/download/1704110400000_abc123_会议纪要.txt",
    "timestamp": 1704110400000,
    "uploadTime": 1704110400000,
    "contentHash": "a1b2c3d4e5f6...",
    "size": 256,
    "isDuplicate": false
  },
  "message": "文字发送成功",
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

**响应（重复内容）**
```json
{
  "success": true,
  "data": {
    "id": "msg_1704110400000_def456",
    "title": "会议纪要",
    "content": "今天的会议讨论了项目进度...",
    "filename": null,
    "shareUrl": null,
    "timestamp": 1704110400000,
    "uploadTime": 1704110400000,
    "contentHash": "a1b2c3d4e5f6...",
    "size": 256,
    "isDuplicate": true
  },
  "message": "检测到重复内容，已记录但未生成新文件",
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

### 2. 获取文本历史记录

获取最近的文本传输历史记录。

**请求**
```
GET /api/text/history?limit=50
```

**查询参数**
| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| `limit` | number | 否 | 返回记录数量（默认50，最大100） |

**响应**
```json
{
  "success": true,
  "data": {
    "messages": [
      {
        "id": "msg_1704110400000_abc123",
        "title": "会议纪要",
        "content": "今天的会议讨论了项目进度...",
        "filename": "1704110400000_abc123_会议纪要.txt",
        "shareUrl": "/api/download/1704110400000_abc123_会议纪要.txt",
        "timestamp": 1704110400000,
        "uploadTime": 1704110400000,
        "contentHash": "a1b2c3d4e5f6...",
        "size": 256,
        "isDuplicate": false
      }
    ],
    "total": 1
  },
  "message": "获取历史记录成功",
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

### 3. 清空文本历史记录

清空所有文本传输历史记录。

**请求**
```
DELETE /api/text/history
```

**响应**
```json
{
  "success": true,
  "data": {
    "cleared": true,
    "clearedAt": "2024-01-01T12:00:00.000Z"
  },
  "message": "历史记录已清空",
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

## 版本更新日志

### v1.0.0 (2024-01-01)
- 初始版本发布
- 支持文件上传、下载、列表、删除功能
- 实现24小时自动清理机制
- 添加速率限制和安全验证
- 提供完整的API文档

## 技术支持

如果您在使用API过程中遇到问题，请：

1. 检查请求格式是否正确
2. 确认文件类型和大小是否符合要求
3. 查看错误响应中的详细信息
4. 检查网络连接和服务器状态
5. 联系技术支持并提供详细的错误信息

---

**注意**: 本API文档基于v1.0.0版本编写，后续版本可能会有所调整。请关注版本更新日志以获取最新信息。