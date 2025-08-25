<div align="center">
  <h1>🚀 File Transfer Assistant</h1>
  <p><strong>A simple, secure, and user-friendly file transfer web application</strong></p>
  
  <p>
    <a href="#features">Features</a> •
    <a href="#quick-start">Quick Start</a> •
    <a href="#api-documentation">API</a> •
    <a href="#contributing">Contributing</a> •
    <a href="#license">License</a>
  </p>
  
  <p>
    <img src="https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen" alt="Node.js Version">
    <img src="https://img.shields.io/badge/license-MIT-blue" alt="License">
    <img src="https://img.shields.io/badge/PRs-welcome-brightgreen" alt="PRs Welcome">
  </p>
</div>

## ✨ Features

### 📁 File Management
- **Multi-file Upload**: Drag & drop support with batch selection
- **Secure Download**: Stream download with resume capability
- **File Operations**: List, search, and batch delete files
- **Auto Cleanup**: Files automatically deleted after 24 hours

### 📝 Text Sharing
- **Quick Share**: Fast text content sharing and transfer
- **Smart Deduplication**: Automatic duplicate content detection
- **History Tracking**: Save and search text transfer history
- **Auto Cleanup**: Text content cleaned after 8 hours

### 🔒 Security & Performance
- **File Type Validation**: Whitelist-based file type checking
- **Size Limits**: Configurable file size restrictions (default 100MB)
- **Rate Limiting**: Protection against abuse and resource exhaustion
- **HTTPS Support**: SSL/TLS encrypted transmission

### 🎨 User Experience
- **Responsive Design**: Perfect support for desktop and mobile
- **Modern UI**: Clean and intuitive user interface
- **Real-time Feedback**: Upload progress and status indicators
- **Zero Registration**: Ready to use out of the box

## 🚀 Quick Start

### Prerequisites

- Node.js 18.0.0 or higher
- npm 8.0.0 or higher

### Installation

```bash
# Clone the repository
git clone https://github.com/your-username/file-transfer-assistant.git
cd file-transfer-assistant

# Install dependencies
npm install

# Copy environment configuration
cp .env.example .env

# Start development server
npm run dev
```

Visit `http://localhost:3000` to use the application.

### Production Deployment

#### One-Click Deployment (Ubuntu/Debian)

```bash
curl -fsSL https://raw.githubusercontent.com/your-username/file-transfer-assistant/main/auto-deploy.sh | sudo bash
```

#### Manual Deployment

```bash
# Install Node.js and PM2
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs
sudo npm install -g pm2

# Clone and setup
git clone https://github.com/your-username/file-transfer-assistant.git
cd file-transfer-assistant
npm install --production

# Configure environment
cp .env.example .env
# Edit .env file for production settings

# Start with PM2
pm2 start server.js --name "file-transfer-assistant"
pm2 startup
pm2 save
```

## 📖 Usage

### File Upload
1. Open the application homepage
2. Click upload area or drag files to upload zone
3. Select files to upload (multiple selection supported)
4. Wait for upload completion and get download links

### Text Sharing
1. Switch to "Text Transfer" tab
2. Enter title and text content
3. Click "Send" button
4. Get sharing link or view history

## ⚙️ Configuration

### Environment Variables

```env
# Server Configuration
PORT=3000
NODE_ENV=production

# Storage Configuration
UPLOAD_DIR=./uploads
MAX_FILE_SIZE=104857600  # 100MB
FILE_RETENTION_TIME=86400000  # 24 hours

# Security Configuration
ENABLE_RATE_LIMIT=true
RATE_LIMIT_WINDOW=900000  # 15 minutes
RATE_LIMIT_MAX=100  # Max requests

# HTTPS Configuration (Optional)
HTTPS_ENABLED=false
SSL_CERT_PATH=./ssl/cert.pem
SSL_KEY_PATH=./ssl/key.pem
```

### Supported File Types

- **Images**: JPG, PNG, GIF, BMP, WEBP, SVG
- **Documents**: PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, TXT
- **Archives**: ZIP, RAR, 7Z, TAR, GZ
- **Media**: MP3, MP4, AVI, MOV, WAV
- **Code**: JS, HTML, CSS, JSON, XML, MD

## 📚 API Documentation

Detailed API documentation is available in [API Documentation](./api-docs/README.md).

### Main Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/upload` | File upload |
| GET | `/api/files` | Get file list |
| GET | `/api/download/:filename` | File download |
| DELETE | `/api/files/:filename` | Delete file |
| POST | `/api/text` | Text transfer |
| GET | `/api/text/history` | Text history |

## 🛠️ Development

### Project Structure

```
file-transfer-assistant/
├── api-docs/           # API documentation
├── config/             # Configuration files
├── logs/               # Application logs
├── middleware/         # Express middleware
├── public/             # Static assets
├── routes/             # API routes
├── uploads/            # File upload directory
├── utils/              # Utility functions
├── server.js           # Main server file
└── package.json        # Project dependencies
```

### Available Scripts

```bash
# Development mode (auto-restart)
npm run dev

# Production mode
npm start

# PM2 management
npm run pm2:start    # Start
npm run pm2:stop     # Stop
npm run pm2:restart  # Restart
npm run pm2:delete   # Delete
```

### Health Check

```bash
# Check system status
curl http://localhost:3000/api/health

# Get file statistics
curl http://localhost:3000/api/files/stats
```

## 🤝 Contributing

We welcome contributions! Please follow these steps:

1. **Fork** the repository
2. **Create** a feature branch (`git checkout -b feature/AmazingFeature`)
3. **Commit** your changes (`git commit -m 'Add some AmazingFeature'`)
4. **Push** to the branch (`git push origin feature/AmazingFeature`)
5. **Open** a Pull Request

### Development Guidelines

- Use ESLint for code linting
- Follow existing code style
- Add appropriate comments and documentation
- Ensure all tests pass
- Update documentation for new features

### Code of Conduct

This project follows the [Contributor Covenant Code of Conduct](CODE_OF_CONDUCT.md). By participating, you are expected to uphold this code.

## 🐛 Bug Reports & Feature Requests

Please use [GitHub Issues](https://github.com/your-username/file-transfer-assistant/issues) to:

- Report bugs
- Request new features
- Ask questions
- Discuss improvements

### Bug Report Template

```markdown
**Describe the bug**
A clear description of what the bug is.

**To Reproduce**
Steps to reproduce the behavior.

**Expected behavior**
What you expected to happen.

**Environment**
- OS: [e.g. Ubuntu 20.04]
- Node.js version: [e.g. 18.17.0]
- Browser: [e.g. Chrome 115]
```

## 📊 Monitoring & Troubleshooting

### Common Issues

**File upload fails**
- Check file size limits
- Verify file type is supported
- Ensure sufficient disk space

**Cannot access application**
- Check if port is occupied
- Verify firewall settings
- Review application logs

**HTTPS certificate issues**
- Confirm certificate file paths
- Check certificate expiration
- Verify certificate format

### Log Files

```bash
# Application logs
pm2 logs file-transfer-assistant

# System logs
sudo journalctl -u file-transfer-assistant
```

## 🙏 Acknowledgments

Thanks to these amazing open source projects:

- [Express.js](https://expressjs.com/) - Web application framework
- [Multer](https://github.com/expressjs/multer) - File upload middleware
- [PM2](https://pm2.keymetrics.io/) - Process manager
- [Node.js](https://nodejs.org/) - JavaScript runtime

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 📞 Support

- **Project Homepage**: https://github.com/your-username/file-transfer-assistant
- **Issues**: https://github.com/your-username/file-transfer-assistant/issues
- **Discussions**: https://github.com/your-username/file-transfer-assistant/discussions

---

<div align="center">
  <p><strong>⭐ Star this repository if you find it helpful!</strong></p>
  <p>Made with ❤️ by the community</p>
</div>