import dotenv from "dotenv";
dotenv.config();

import express, { Request, Response, Router } from "express";
import session from "express-session";
import bodyParser from "body-parser";
import to from "await-to-js";
import path from "path";
import fs from "fs";

import pool from "./db";
import { cleanupInvaildUsers, cleanupUnusedImages, cleanupUnusedAudio, cleanupImprovements } from "./util/cleanup";
import { postRouter, folderRouter, uploadRouter, authRouter, adminRouter, miscRouter } from "./routes";

const app = express();
const PORT = 3000;
const wwwPath = path.join(__dirname, '../www');

const api = Router();
app.use("/api", api);

api.use("/posts", postRouter);
api.use("/folders", folderRouter);
api.use("/upload", uploadRouter);
api.use("/", authRouter);
api.use("/admin", adminRouter);
api.use("/", miscRouter);

async function initDB() {
    let [err, conn] = await to(pool.getConnection());
    if (err) {
        console.error("MySQL 연결 실패:", err);
        process.exit(1);
    }
    console.log("MySQL 연결 성공");
    conn!.release();

    [err] = await to(pool.execute(`ALTER TABLE posts ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`));
    if (err) console.error('updated_at 컬럼 추가 실패:', err.message);

    [err] = await to(pool.execute(`ALTER TABLE posts ADD COLUMN IF NOT EXISTS audio_path VARCHAR(500) NULL DEFAULT NULL`));
    if (err) console.error('audio_path 컬럼 추가 실패:', err.message);

    [err] = await to(pool.execute(`ALTER TABLE posts MODIFY COLUMN image_path TEXT`));
    if (err) console.error('image_path 컬럼 변경 실패:', err.message);

    [err] = await to(pool.execute(`CREATE TABLE IF NOT EXISTS comments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        post_id INT NOT NULL,
        user_id VARCHAR(16),
        content TEXT NOT NULL,
        ip_address VARCHAR(45) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
    )`));
    if (err) console.error('comments 테이블 생성 실패:', err.message);

    [err] = await to(pool.execute(`CREATE TABLE IF NOT EXISTS improvements (
        id INT AUTO_INCREMENT PRIMARY KEY,
        content TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMP NULL DEFAULT NULL
    )`));
    if (err) console.error('improvements 테이블 생성 실패:', err.message);

    [err] = await to(pool.execute(`CREATE TABLE IF NOT EXISTS folders (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`));
    if (err) console.error('folders 테이블 생성 실패:', err.message);

    [err] = await to(pool.execute(`ALTER TABLE posts ADD COLUMN IF NOT EXISTS folder_id INT NULL DEFAULT NULL`));
    if (err) console.error('posts folder_id 추가 실패:', err.message);

    cleanupInvaildUsers();
}

initDB();

app.use(bodyParser.json({ limit: '1gb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '1gb' }));
app.use(session({
    secret: process.env.SESSION_SECRET || "",
    resave: false,
    saveUninitialized: true,
    cookie: { maxAge: 1000 * 60 * 60 * 24 }
}));

app.get('/', (req, res) => res.sendFile(path.join(wwwPath, 'index.html')));
app.get('/intro', (req, res) => res.sendFile(path.join(wwwPath, 'intro/index.html')));
app.get('/help', (req, res) => res.sendFile(path.join(wwwPath, 'help/index.html')));
app.get('/info', (req, res) => res.sendFile(path.join(wwwPath, 'info/index.html')));
app.get('/search', (req, res) => res.sendFile(path.join(wwwPath, 'search/index.html')));
app.get('/profile', (req, res) => res.sendFile(path.join(wwwPath, 'profile/index.html')));
app.get('/blog', (req, res) => res.sendFile(path.join(wwwPath, 'blog/index.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(wwwPath, 'admin/index.html')));

app.use(express.static(path.join(wwwPath), {
    maxAge: 6 * 60 * 60 * 1000 // 6시간 캐시
}));


setInterval(cleanupUnusedImages, 60 * 60 * 1000);
setInterval(cleanupUnusedAudio, 60 * 60 * 1000);
setInterval(cleanupImprovements, 60 * 60 * 1000);

app.listen(PORT, () => {
    console.log(`서버 실행: http://localhost:${PORT}`);
    const audioDir = path.join(wwwPath, 'blog', 'audio');
    if (!fs.existsSync(audioDir)) fs.mkdirSync(audioDir, { recursive: true });
    cleanupUnusedImages();
    cleanupUnusedAudio();
    cleanupImprovements();
});