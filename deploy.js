
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Configuration
const DEPLOY_DIR = 'VIMESKiosk_Deploy';
const FILES_TO_COPY = [
    { src: 'package.json', dest: 'package.json' },
    { src: 'server', dest: 'server' },
    { src: 'dist', dest: 'dist' },
    { src: 'docs', dest: 'docs' }, // Optional: Copy docs for reference
];

console.log("🚀 STARTING DEPLOYMENT PACKAGING...");

// 1. Clean previous deploy folder
if (fs.existsSync(DEPLOY_DIR)) {
    console.log(`🗑️  Cleaning old ${DEPLOY_DIR}...`);
    fs.rmSync(DEPLOY_DIR, { recursive: true, force: true });
}
fs.mkdirSync(DEPLOY_DIR);

// 2. Build Frontend
console.log("🔨 Building Frontend (Vite)...");
try {
    execSync('npm run build', { stdio: 'inherit' });
} catch (e) {
    console.error("❌ Build failed. Please fix errors above.");
    process.exit(1);
}

// 3. Copy Files
console.log("📦 Copying files...");

FILES_TO_COPY.forEach(item => {
    const srcPath = path.join(__dirname, item.src);
    const destPath = path.join(__dirname, DEPLOY_DIR, item.dest);

    if (fs.existsSync(srcPath)) {
        console.log(`   -> Copying ${item.src}...`);
        fs.cpSync(srcPath, destPath, { recursive: true });
    } else {
        console.warn(`   ⚠️  Warning: Source ${item.src} not found.`);
    }
});

// 4. Create .env example if not exists
const envExamplePath = path.join(__dirname, DEPLOY_DIR, '.env');
if (!fs.existsSync(envExamplePath)) {
    const defaultEnv = `
PORT=3000
# DB Config
DB_USER=postgres
DB_HOST=localhost
DB_NAME=clinic_queue
DB_PASSWORD=password
DB_PORT=5432
# API Key (Google AI Studio)
API_KEY=
`;
    fs.writeFileSync(envExamplePath, defaultEnv.trim());
    console.log("   -> Created default .env file");
}

console.log("\n✅ PACKAGING COMPLETE!");
console.log("=================================================");
console.log(`📂 Folder: ./${DEPLOY_DIR}`);
console.log("=================================================");
console.log("👉 HƯỚNG DẪN TRIỂN KHAI TRÊN MÁY CHỦ:");
console.log("1. Copy thư mục 'VIMESKiosk_Deploy' lên máy chủ.");
console.log("2. Tại thư mục đó trên máy chủ, chạy lệnh: npm install --production");
console.log("3. Cấu hình file .env (DB, API Key).");
console.log("4. Chạy server: node server/server.js");
console.log("=================================================\n");
