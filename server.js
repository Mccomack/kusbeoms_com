require('dotenv').config();

const express = require('express');
const mysql = require('mysql2');
const session = require('express-session');
const bodyParser = require('body-parser');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');

const app = express();
const PORT = 3000;

const db = mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
});

db.connect((err) => {
    if (err) {
        console.error('MySQL 연결 실패:', err);
        process.exit(1);
    }
    console.log('MySQL 연결 성공');
    db.query(`ALTER TABLE posts ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`, (err) => {
        if (err) console.error('updated_at 컬럼 추가 실패:', err.message);
    });
    db.query(`ALTER TABLE posts ADD COLUMN IF NOT EXISTS audio_path VARCHAR(500) NULL DEFAULT NULL`, (err) => {
        if (err) console.error('audio_path 컬럼 추가 실패:', err.message);
    });
    db.query(`ALTER TABLE posts MODIFY COLUMN image_path TEXT`, (err) => {
        if (err) console.error('image_path 컬럼 변경 실패:', err.message);
    });
    db.query(`CREATE TABLE IF NOT EXISTS comments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        post_id INT NOT NULL,
        user_id VARCHAR(16),
        content TEXT NOT NULL,
        ip_address VARCHAR(45) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
    )`, (err) => {
        if (err) console.error('comments 테이블 생성 실패:', err.message);
    });
    db.query(`CREATE TABLE IF NOT EXISTS improvements (
        id INT AUTO_INCREMENT PRIMARY KEY,
        content TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMP NULL DEFAULT NULL
    )`, (err) => {
        if (err) console.error('improvements 테이블 생성 실패:', err.message);
    });
    db.query(`CREATE TABLE IF NOT EXISTS folders (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`, (err) => {
        if (err) console.error('folders 테이블 생성 실패:', err.message);
    });
    db.query(`ALTER TABLE posts ADD COLUMN IF NOT EXISTS folder_id INT NULL DEFAULT NULL`, (err) => {
        if (err) console.error('posts folder_id 추가 실패:', err.message);
    });
    cleanupInvalidUsers();
});

function cleanupInvalidUsers() {
    db.query('SELECT id, username, is_admin FROM users', (err, users) => {
        if (err) {
            console.error('사용자 조회 실패:', err.message);
            return;
        }
        const validationRegex = /^[a-zA-Z0-9가-힣ㄱ-ㅎㅏ-ㅣ_]+$/;
        const invalidUsers = [];
        users.forEach(user => {
            if (user.is_admin) return;
            const isValidLength = user.username.length >= 3 && user.username.length <= 20;
            const isValidFormat = validationRegex.test(user.username);
            if (!isValidLength || !isValidFormat) {
                invalidUsers.push(user.id);
            }
        });
        if (invalidUsers.length > 0) {
            const placeholders = invalidUsers.map(() => '?').join(',');
            db.query(`DELETE FROM users WHERE id IN (${placeholders})`, invalidUsers, (err) => {
                if (err) {
                    console.error('규칙 위반 사용자 삭제 실패:', err.message);
                } else {
                    console.log(`[정리] 규칙 위반 사용자 ${invalidUsers.length}명 삭제됨`);
                }
            });
        }
    });
}

app.use(bodyParser.json({ limit: '1gb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '1gb' }));
app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: true,
    cookie: { maxAge: 1000 * 60 * 60 * 24 }
}));

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.get('/intro', (req, res) => res.sendFile(path.join(__dirname, 'intro/index.html')));
app.get('/help', (req, res) => res.sendFile(path.join(__dirname, 'help/index.html')));
app.get('/info', (req, res) => res.sendFile(path.join(__dirname, 'info/index.html')));
app.get('/search', (req, res) => res.sendFile(path.join(__dirname, 'search/index.html')));
app.get('/profile', (req, res) => res.sendFile(path.join(__dirname, 'profile/index.html')));
app.get('/blog', (req, res) => res.sendFile(path.join(__dirname, 'blog/index.html')));
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'admin/index.html')));

function deleteAudioFile(audioPath) {
    if (!audioPath) return;
    try {
        const filePath = path.join(__dirname, audioPath.startsWith('/') ? audioPath.slice(1) : audioPath);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
            console.log('오디오 파일 삭제:', audioPath.split('/').pop());
        }
    } catch (e) {
        console.error('오디오 파일 삭제 오류:', e);
    }
}

const AUDIO_MIME = { mp3:'audio/mpeg', wav:'audio/wav', ogg:'audio/ogg', m4a:'audio/mp4', flac:'audio/flac', aac:'audio/aac', webm:'audio/webm' };
app.get('/blog/audio/:filename', (req, res) => {
    const filename = path.basename(req.params.filename);
    const filePath = path.join(__dirname, 'blog', 'audio', filename);
    if (!fs.existsSync(filePath)) return res.status(404).send('Not found');

    const ext = filename.split('.').pop().toLowerCase();
    const contentType = AUDIO_MIME[ext] || 'audio/mpeg';
    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const range = req.headers.range;

    if (range) {
        const [startStr, endStr] = range.replace(/bytes=/, '').split('-');
        const start = parseInt(startStr, 10);
        const end = endStr ? parseInt(endStr, 10) : fileSize - 1;
        const chunkSize = end - start + 1;
        res.writeHead(206, {
            'Content-Range': `bytes ${start}-${end}/${fileSize}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': chunkSize,
            'Content-Type': contentType,
        });
        fs.createReadStream(filePath, { start, end }).pipe(res);
    } else {
        res.writeHead(200, {
            'Content-Length': fileSize,
            'Content-Type': contentType,
            'Accept-Ranges': 'bytes',
        });
        fs.createReadStream(filePath).pipe(res);
    }
});

app.use(express.static(path.join(__dirname), {
    maxAge: 6 * 60 * 60 * 1000 // 6시간 캐시
}));

app.post('/api/login', (req, res) => {
    const { username, password, sharedKey } = req.body;

    if (!username || !password || !sharedKey) {
        return res.json({ success: false, message: '모든 항목을 입력하세요' });
    }

    if (username.length > 100 || password.length > 255) {
        return res.json({ success: false, message: '입력값이 너무 깁니다' });
    }

    const inputHash = crypto.createHash('sha256').update(sharedKey || '').digest('hex');
    const checkSql = 'SELECT key_hash FROM shared_keys WHERE id = 1';
    db.query(checkSql, (err, keyResults) => {
        if (err || keyResults.length === 0 || keyResults[0].key_hash !== inputHash) {
            return res.json({ success: false, message: '공용키 오류' });
        }
        
        const passwordHash = crypto.createHash('sha256').update(password).digest('hex');
        const sql = 'SELECT id, password, username FROM users WHERE username = ? AND password = ?';
        
        db.query(sql, [username, passwordHash], (err, results) => {
            if (err) {
                return res.json({ success: false, message: '서버 오류' });
            }
            if (results.length > 0) {
                const user = results[0];
                req.session.user = { id: user.id };
                return res.json({ success: true, user: { id: user.id, username: user.username } });
            }
            res.json({ success: false, message: '아이디 또는 비밀번호 오류' });
        });
    });
});

app.post('/api/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true });
});

function generateUserId() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < 16; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

app.post('/api/register', (req, res) => {
    const { username, password, sharedKey } = req.body;

    if (!username || !password || !sharedKey) {
        return res.json({ success: false, message: '모든 항목을 입력하세요' });
    }

    if (username.length < 3 || username.length > 20) {
        return res.json({ success: false, message: '아이디는 3자 이상 20자 이하여야 합니다' });
    }

    if (!/^[a-zA-Z0-9가-힣ㄱ-ㅎㅏ-ㅣ_]+$/.test(username)) {
        return res.json({ success: false, message: '아이디에 특수문자를 사용할 수 없습니다' });
    }

    const inputHash = crypto.createHash('sha256').update(sharedKey || '').digest('hex');
    const checkSql = 'SELECT key_hash FROM shared_keys WHERE id = 1';
    db.query(checkSql, (err, results) => {
        if (err || results.length === 0 || results[0].key_hash !== inputHash) {
            return res.json({ success: false, message: '공용키 오류' });
        }
        
        const passwordHash = crypto.createHash('sha256').update(password).digest('hex');
        
        function tryInsert(userId, attempts = 0) {
            if (attempts >= 10) {
                return res.json({ success: false, message: '아이디 생성 실패' });
            }
            
            const sql = 'INSERT INTO users (id, username, password) VALUES (?, ?, ?)';
            db.query(sql, [userId, username, passwordHash], (err, result) => {
                if (err) {
                    if (err.code === 'ER_DUP_ENTRY') {
                        const newId = generateUserId();
                        return tryInsert(newId, attempts + 1);
                    }
                    return res.json({ success: false, message: err.message });
                }
                req.session.user = { id: userId };
                res.json({ success: true, user: { id: userId, username } });
            });
        }
        
        tryInsert(generateUserId());
    });
});

app.get('/api/session', (req, res) => {
    if (req.session.user) {
        const sql = 'SELECT is_admin, username FROM users WHERE id = ?';
        db.query(sql, [req.session.user.id], (err, results) => {
            if (err) return res.json({ loggedIn: true, user: { id: req.session.user.id }, isAdmin: false });
            const isAdmin = results.length > 0 ? results[0].is_admin : false;
            const username = results.length > 0 ? results[0].username : '';
            res.json({ loggedIn: true, user: { id: req.session.user.id, username }, isAdmin });
        });
    } else {
        res.json({ loggedIn: false });
    }
});

app.get('/api/posts', (req, res) => {
    const sql = 'SELECT p.id, p.user_id, p.title, p.subtitle, p.content, p.likes, p.created_at, p.updated_at, p.folder_id, p.audio_path FROM posts p ORDER BY p.created_at DESC';
    db.query(sql, (err, results) => {
        if (err) return res.json({ success: false, message: err.message });
        res.json({ success: true, posts: results });
    });
});

app.post('/api/posts', (req, res) => {
    if (!req.session.user) {
        return res.json({ success: false, message: '로그인 필요' });
    }
    
    const checkAdmin = 'SELECT is_admin FROM users WHERE id = ?';
    db.query(checkAdmin, [req.session.user.id], (err, results) => {
        if (err || results.length === 0 || !results[0].is_admin) {
            return res.json({ success: false, message: '관리자만 글쓰기 가능' });
        }
        
        const { title, subtitle, content, script_content, image_path, folder_id, audio_path } = req.body;

        const userId = req.session.user.id;
        const sql = 'INSERT INTO posts (user_id, title, subtitle, content, script_content, image_path, folder_id, audio_path) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';

        db.query(sql, [userId, title, subtitle || '', content, script_content, image_path, folder_id || null, audio_path || null], (err, result) => {
            if (err) return res.json({ success: false, message: err.message });
            res.json({ success: true, postId: result.insertId });
        });
    });
});

app.post('/api/posts/:id/like', (req, res) => {
    db.query('UPDATE posts SET likes = likes + 1 WHERE id = ?', [req.params.id], (err) => {
        if (err) return res.json({ success: false });
        res.json({ success: true });
    });
});

app.get('/api/posts/:id', (req, res) => {
    const sql = 'SELECT * FROM posts WHERE id = ?';
    db.query(sql, [req.params.id], (err, results) => {
        if (err) return res.json({ success: false, message: err.message });
        if (results.length > 0) {
            res.json({ success: true, post: results[0] });
        } else {
            res.json({ success: false, message: '글 없음' });
        }
    });
});

app.delete('/api/posts/:id', (req, res) => {
    if (!req.session.user) {
        return res.json({ success: false, message: '로그인 필요' });
    }

    const checkAdmin = 'SELECT is_admin FROM users WHERE id = ?';
    db.query(checkAdmin, [req.session.user.id], (err, results) => {
        if (err || results.length === 0 || !results[0].is_admin) {
            return res.json({ success: false, message: '관리자만 삭제 가능' });
        }

        const postId = req.params.id;

        const getPost = 'SELECT image_path, audio_path FROM posts WHERE id = ?';
        db.query(getPost, [postId], (err, results) => {
            if (err) return res.json({ success: false, message: err.message });

            if (results.length > 0) {
                if (results[0].image_path) {
                    try {
                        const images = JSON.parse(results[0].image_path || '[]');
                        images.forEach(img => {
                            const fileName = img.split('/').pop();
                            const filePath = path.join(__dirname, img.startsWith('/') ? img.slice(1) : img);
                            if (fs.existsSync(filePath)) {
                                fs.unlinkSync(filePath);
                                console.log('게시물 삭제로 인한 이미지 삭제:', fileName);
                            }
                        });
                    } catch (e) {
                        console.error('게시물 이미지 삭제 중 오류:', e);
                    }
                }
                deleteAudioFile(results[0].audio_path);
            }

            const sql = 'DELETE FROM posts WHERE id = ?';
            db.query(sql, [postId], (err, result) => {
                if (err) return res.json({ success: false, message: err.message });
                res.json({ success: true });
            });
        });
    });
});

app.put('/api/posts/:id', (req, res) => {
    if (!req.session.user) {
        return res.json({ success: false, message: '로그인 필요' });
    }

    const checkAdmin = 'SELECT is_admin FROM users WHERE id = ?';
    db.query(checkAdmin, [req.session.user.id], (err, results) => {
        if (err || results.length === 0 || !results[0].is_admin) {
            return res.json({ success: false, message: '관리자만 수정 가능' });
        }

        const postId = req.params.id;
        const { title, subtitle, content, script_content, image_path, folder_id, audio_path } = req.body;

        const newAudioPath = audio_path || null;
        db.query('SELECT audio_path FROM posts WHERE id = ?', [postId], (err, rows) => {
            const oldAudioPath = rows && rows.length > 0 ? rows[0].audio_path : null;
            // 콘텐츠 변경만 updated_at 갱신
            const contentSql = 'UPDATE posts SET content = ?, script_content = ?, image_path = ? WHERE id = ?';
            db.query(contentSql, [content, script_content, image_path, postId], (err) => {
                if (err) return res.json({ success: false, message: err.message });
                // 제목·부제목·폴더·음악은 updated_at 갱신 없이 처리
                const metaSql = 'UPDATE posts SET title = ?, subtitle = ?, folder_id = ?, audio_path = ?, updated_at = updated_at WHERE id = ?';
                db.query(metaSql, [title, subtitle || '', folder_id || null, newAudioPath, postId], (err) => {
                    if (err) return res.json({ success: false, message: err.message });
                    if (oldAudioPath && oldAudioPath !== newAudioPath) deleteAudioFile(oldAudioPath);
                    res.json({ success: true });
                });
            });
        });
    });
});

app.post('/api/delete-account', (req, res) => {
    if (!req.session.user) {
        return res.json({ success: false, message: '로그인 필요' });
    }

    const { username, password, sharedKey } = req.body;

    if (!username || !password || !sharedKey) {
        return res.json({ success: false, message: '모든 항목을 입력하세요' });
    }

    const inputHash = crypto.createHash('sha256').update(sharedKey).digest('hex');
    const checkSql = 'SELECT key_hash FROM shared_keys WHERE id = 1';
    db.query(checkSql, (err, keyResults) => {
        if (err || keyResults.length === 0 || keyResults[0].key_hash !== inputHash) {
            return res.json({ success: false, message: '공용키 오류' });
        }

        const passwordHash = crypto.createHash('sha256').update(password).digest('hex');
        const sql = 'SELECT id FROM users WHERE id = ? AND username = ? AND password = ?';

        db.query(sql, [req.session.user.id, username, passwordHash], (err, results) => {
            if (err) {
                return res.json({ success: false, message: '서버 오류' });
            }

            if (results.length === 0) {
                return res.json({ success: false, message: '아이디 또는 비밀번호 오류' });
            }

            const userId = req.session.user.id;

            db.query('START TRANSACTION', (err) => {
                if (err) return res.json({ success: false, message: '트랜잭션 시작 실패' });

                const deleteLikes = 'DELETE FROM likes WHERE post_id IN (SELECT id FROM posts WHERE user_id = ?)';
                db.query(deleteLikes, [userId], (err) => {
                    if (err) {
                        return db.query('ROLLBACK', () => {
                            res.json({ success: false, message: '삭제 실패' });
                        });
                    }

                    const deletePosts = 'DELETE FROM posts WHERE user_id = ?';
                    db.query(deletePosts, [userId], (err) => {
                        if (err) {
                            return db.query('ROLLBACK', () => {
                                res.json({ success: false, message: '삭제 실패' });
                            });
                        }

                        const deleteUser = 'DELETE FROM users WHERE id = ?';
                        db.query(deleteUser, [userId], (err) => {
                            if (err) {
                                return db.query('ROLLBACK', () => {
                                    res.json({ success: false, message: '삭제 실패' });
                                });
                            }

                            db.query('COMMIT', (err) => {
                                if (err) {
                                    return db.query('ROLLBACK', () => {
                                        res.json({ success: false, message: '삭제 실패' });
                                    });
                                }

                                req.session.destroy((err) => {
                                    res.json({ success: true, message: '계정이 삭제되었습니다.' });
                                });
                            });
                        });
                    });
                });
            });
        });
    });
});

app.get('/api/folders', (req, res) => {
    db.query('SELECT * FROM folders ORDER BY created_at ASC', (err, results) => {
        if (err) return res.json({ success: false });
        res.json({ success: true, folders: results });
    });
});

app.post('/api/folders', (req, res) => {
    if (!req.session.user) return res.json({ success: false, message: '로그인 필요' });
    db.query('SELECT is_admin FROM users WHERE id = ?', [req.session.user.id], (err, results) => {
        if (err || results.length === 0 || !results[0].is_admin) return res.json({ success: false, message: '권한 없음' });
        const { name } = req.body;
        if (!name || !name.trim()) return res.json({ success: false, message: '이름 필요' });
        db.query('INSERT INTO folders (name) VALUES (?)', [name.trim()], (err, result) => {
            if (err) return res.json({ success: false });
            res.json({ success: true, id: result.insertId });
        });
    });
});

app.put('/api/folders/:id', (req, res) => {
    if (!req.session.user) return res.json({ success: false, message: '로그인 필요' });
    db.query('SELECT is_admin FROM users WHERE id = ?', [req.session.user.id], (err, results) => {
        if (err || results.length === 0 || !results[0].is_admin) return res.json({ success: false, message: '권한 없음' });
        const { name } = req.body;
        if (!name || !name.trim()) return res.json({ success: false, message: '이름 필요' });
        db.query('UPDATE folders SET name = ? WHERE id = ?', [name.trim(), req.params.id], (err) => {
            if (err) return res.json({ success: false });
            res.json({ success: true });
        });
    });
});

app.delete('/api/folders/:id', (req, res) => {
    if (!req.session.user) return res.json({ success: false, message: '로그인 필요' });
    db.query('SELECT is_admin FROM users WHERE id = ?', [req.session.user.id], (err, results) => {
        if (err || results.length === 0 || !results[0].is_admin) return res.json({ success: false, message: '권한 없음' });
        const folderId = req.params.id;
        db.query('UPDATE posts SET folder_id = NULL WHERE folder_id = ?', [folderId], (err) => {
            if (err) return res.json({ success: false });
            db.query('DELETE FROM folders WHERE id = ?', [folderId], (err) => {
                if (err) return res.json({ success: false });
                res.json({ success: true });
            });
        });
    });
});

app.get('/api/search', (req, res) => {
    const q = (req.query.q || '').trim();
    if (!q) return res.json({ success: true, results: [] });
    const term = '%' + q + '%';
    const sql = `SELECT id, title, subtitle, content, image_path
                 FROM posts
                 WHERE title LIKE ? OR subtitle LIKE ? OR content LIKE ?
                 ORDER BY created_at DESC LIMIT 30`;
    db.query(sql, [term, term, term], (err, results) => {
        if (err) return res.json({ success: false, message: err.message });
        res.json({ success: true, results });
    });
});

app.get('/api/improvements/trash', (req, res) => {
    db.query('SELECT * FROM improvements WHERE deleted_at IS NOT NULL AND deleted_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) ORDER BY deleted_at DESC', (err, results) => {
        if (err) return res.json({ success: false });
        res.json({ success: true, items: results });
    });
});

app.get('/api/improvements', (req, res) => {
    db.query('SELECT * FROM improvements WHERE deleted_at IS NULL ORDER BY created_at DESC', (err, results) => {
        if (err) return res.json({ success: false });
        res.json({ success: true, items: results });
    });
});

app.post('/api/improvements', (req, res) => {
    if (!req.session.user) return res.json({ success: false, message: '로그인 필요' });
    db.query('SELECT is_admin FROM users WHERE id = ?', [req.session.user.id], (err, results) => {
        if (err || results.length === 0 || !results[0].is_admin) return res.json({ success: false, message: '권한 없음' });
        const { content } = req.body;
        if (!content || !content.trim()) return res.json({ success: false, message: '내용 필요' });
        db.query('INSERT INTO improvements (content) VALUES (?)', [content.trim()], (err, result) => {
            if (err) return res.json({ success: false });
            res.json({ success: true, id: result.insertId });
        });
    });
});

app.put('/api/improvements/:id/check', (req, res) => {
    if (!req.session.user) return res.json({ success: false, message: '로그인 필요' });
    db.query('SELECT is_admin FROM users WHERE id = ?', [req.session.user.id], (err, results) => {
        if (err || results.length === 0 || !results[0].is_admin) return res.json({ success: false, message: '권한 없음' });
        db.query('UPDATE improvements SET deleted_at = NOW() WHERE id = ?', [req.params.id], (err) => {
            if (err) return res.json({ success: false });
            res.json({ success: true });
        });
    });
});

app.delete('/api/improvements/:id', (req, res) => {
    if (!req.session.user) return res.json({ success: false, message: '로그인 필요' });
    db.query('SELECT is_admin FROM users WHERE id = ?', [req.session.user.id], (err, results) => {
        if (err || results.length === 0 || !results[0].is_admin) return res.json({ success: false, message: '권한 없음' });
        db.query('DELETE FROM improvements WHERE id = ?', [req.params.id], (err) => {
            if (err) return res.json({ success: false });
            res.json({ success: true });
        });
    });
});

app.get('/api/intro', (req, res) => {
    const mdPath = path.join(__dirname, 'intro', 'intro.md');
    if (!fs.existsSync(mdPath)) {
        return res.json({ success: true, content: '' });
    }
    const content = fs.readFileSync(mdPath, 'utf8');
    res.json({ success: true, content });
});

app.get('/api/stats', (req, res) => {
    const sql = 'SELECT COUNT(*) as postCount, COALESCE(SUM(likes), 0) as likeCount FROM posts';
    db.query(sql, (err, results) => {
        if (err) return res.json({ success: false });
        res.json({
            success: true,
            postCount: results[0].postCount,
            likeCount: results[0].likeCount,
            serverUptime: Math.floor(process.uptime())
        });
    });
});

app.get('/api/admin/stats', (req, res) => {
    if (!req.session.user) return res.json({ success: false, message: '로그인 필요' });
    const checkAdmin = 'SELECT is_admin FROM users WHERE id = ?';
    db.query(checkAdmin, [req.session.user.id], (err, results) => {
        if (err || results.length === 0 || !results[0].is_admin) {
            return res.json({ success: false, message: '권한 없음' });
        }
        const sql = `SELECT
            (SELECT COUNT(*) FROM users) as userCount,
            (SELECT COUNT(*) FROM posts) as postCount,
            (SELECT COALESCE(SUM(likes), 0) FROM posts) as likeCount`;
        db.query(sql, (err, results) => {
            if (err) return res.json({ success: false, message: err.message });
            res.json({
                success: true,
                userCount: results[0].userCount,
                postCount: results[0].postCount,
                likeCount: results[0].likeCount,
                serverUptime: Math.floor(process.uptime())
            });
        });
    });
});

function getClientIp(req) {
    return req.headers['x-forwarded-for']?.split(',')[0].trim() ||
           req.connection.remoteAddress ||
           req.socket.remoteAddress ||
           req.ip || 'Unknown';
}

function maskIpAddress(ip) {
    if (!ip || ip === 'Unknown') return ip;

    if (ip.includes(':')) {
        const parts = ip.split(':');
        if (parts.length > 4) {
            const keep = parts.slice(0, -4);
            return keep.join(':') + ':xxxx:xxxx:xxxx:xxxx';
        }
        return 'xxxx:xxxx:xxxx:xxxx';
    } else {
        const parts = ip.split('.');
        if (parts.length === 4) {
            return parts[0] + '.' + parts[1] + '.x.x';
        }
        return 'x.x.x.x';
    }
}

function cleanupImprovements() {
    db.query('DELETE FROM improvements WHERE deleted_at IS NOT NULL AND deleted_at < DATE_SUB(NOW(), INTERVAL 30 DAY)', (err) => {
        if (err) console.error('improvements 정리 실패:', err.message);
    });
}

function cleanupUnusedImages() {
    try {
        const imagesDir = path.join(__dirname, 'blog', 'images');
        if (!fs.existsSync(imagesDir)) return;

        const files = fs.readdirSync(imagesDir);

        const sql = 'SELECT image_path, audio_path FROM posts';
        db.query(sql, (err, results) => {
            if (err) {
                console.error('이미지 정리 중 DB 쿼리 실패:', err);
                return;
            }

            const usedImages = new Set();
            results.forEach(post => {
                try {
                    const images = JSON.parse(post.image_path || '[]');
                    images.forEach(img => {
                        const fileName = img.split('/').pop();
                        usedImages.add(fileName);
                    });
                } catch (e) {
                    console.error('이미지 파싱 실패:', e);
                }
                if (post.audio_path) usedImages.add(post.audio_path.split('/').pop());
            });

            let deletedCount = 0;
            files.forEach(file => {
                if (!usedImages.has(file)) {
                    const filePath = path.join(imagesDir, file);
                    try {
                        fs.unlinkSync(filePath);
                        deletedCount++;
                        console.log('미사용 이미지 삭제:', file);
                    } catch (e) {
                        console.error('이미지 삭제 실패:', file, e.message);
                    }
                }
            });

            if (deletedCount > 0) {
                console.log(`[이미지 정리] ${deletedCount}개 파일 삭제됨`);
            }
        });
    } catch (error) {
        console.error('이미지 정리 중 오류:', error);
    }
}

app.get('/api/posts/:id/comments', (req, res) => {
    function sendComments(isAdmin) {
        const sql = 'SELECT c.id, c.user_id, c.content, c.ip_address, c.created_at, u.username FROM comments c LEFT JOIN users u ON c.user_id = u.id WHERE c.post_id = ? ORDER BY c.created_at ASC';
        db.query(sql, [req.params.id], (err, results) => {
            if (err) return res.json({ success: false, message: err.message });

            if (!isAdmin) {
                results = results.map(comment => ({
                    ...comment,
                    ip_address: maskIpAddress(comment.ip_address)
                }));
            }

            res.json({ success: true, comments: results });
        });
    }

    if (req.session.user) {
        const checkAdmin = 'SELECT is_admin FROM users WHERE id = ?';
        db.query(checkAdmin, [req.session.user.id], (err, results) => {
            const isAdmin = !err && results.length > 0 && results[0].is_admin;
            sendComments(isAdmin);
        });
    } else {
        sendComments(false);
    }
});

app.post('/api/posts/:id/comments', (req, res) => {
    const { content, password } = req.body;

    if (!content || content.trim().length === 0) {
        return res.json({ success: false, message: '댓글을 입력하세요' });
    }

    if (content.length > 5000) {
        return res.json({ success: false, message: '댓글은 5000자 이하여야 합니다' });
    }

    if (!req.session.user && (!password || password.length < 4)) {
        return res.json({ success: false, message: '비밀번호는 4자 이상이어야 합니다' });
    }

    const ipAddress = getClientIp(req);
    const userId = req.session.user ? req.session.user.id : null;
    const sessionId = req.session.id;
    const passwordHash = (!userId && password) ? crypto.createHash('sha256').update(password).digest('hex') : null;
    const sql = 'INSERT INTO comments (post_id, user_id, content, ip_address, session_id, password) VALUES (?, ?, ?, ?, ?, ?)';
    db.query(sql, [req.params.id, userId, content, ipAddress, sessionId, passwordHash], (err, result) => {
        if (err) return res.json({ success: false, message: err.message });
        res.json({ success: true, commentId: result.insertId });
    });
});

app.delete('/api/comments/:commentId', (req, res) => {
    const { password } = req.body || {};
    const commentId = req.params.commentId;

    db.query('SELECT id, user_id, password FROM comments WHERE id = ?', [commentId], (err, results) => {
        if (err || results.length === 0) return res.json({ success: false, message: '댓글을 찾을 수 없습니다' });
        const comment = results[0];

        function doDelete() {
            db.query('DELETE FROM comments WHERE id = ?', [commentId], (err) => {
                if (err) return res.json({ success: false, message: err.message });
                res.json({ success: true });
            });
        }

        function checkPassword() {
            if (!password) return res.json({ success: false, message: '비밀번호를 입력하세요' });
            if (!comment.password) return res.json({ success: false, message: '삭제 권한이 없습니다' });
            const hash = crypto.createHash('sha256').update(password).digest('hex');
            if (hash !== comment.password) return res.json({ success: false, message: '비밀번호가 틀렸습니다' });
            doDelete();
        }

        if (req.session.user) {
            const checkAdmin = 'SELECT is_admin FROM users WHERE id = ?';
            db.query(checkAdmin, [req.session.user.id], (err, adminResults) => {
                const isAdmin = !err && adminResults.length > 0 && adminResults[0].is_admin;
                const isOwner = comment.user_id === req.session.user.id;
                if (isAdmin || isOwner) doDelete();
                else checkPassword();
            });
        } else {
            checkPassword();
        }
    });
});

app.post('/api/upload-image', (req, res) => {
    if (!req.session.user) return res.json({ success: false, message: '로그인 필요' });
    db.query('SELECT is_admin FROM users WHERE id = ?', [req.session.user.id], (err, results) => {
        if (err || results.length === 0 || !results[0].is_admin) return res.json({ success: false, message: '관리자만 업로드 가능' });
        handleUploadImage(req, res);
    });
});

function handleUploadImage(req, res) {
    console.log('이미지 업로드 요청:', req.body ? '받음' : '없음');

    const { imageData, fileName } = req.body;

    if (!imageData || !fileName) {
        console.error('업로드 실패: 이미지 데이터 또는 파일명 없음');
        return res.json({ success: false, message: '이미지 데이터 필요' });
    }

    try {
        const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
        const buffer = Buffer.from(base64Data, 'base64');
        console.log('파일명:', fileName, '크기:', buffer.length, 'bytes');

        const fileHash = crypto.createHash('sha256').update(buffer).digest('hex');
        const ext = fileName.split('.').pop().toLowerCase();
        const newFileName = fileHash + '.' + ext;
        const filePath = path.join(__dirname, 'blog', 'images', newFileName);

        if (!fs.existsSync(path.join(__dirname, 'blog', 'images'))) {
            fs.mkdirSync(path.join(__dirname, 'blog', 'images'), { recursive: true });
        }

        if (fs.existsSync(filePath)) {
            console.log('파일 이미 존재:', newFileName);
            return res.json({ success: true, fileName: newFileName, url: '/blog/images/' + newFileName });
        }

        fs.writeFileSync(filePath, buffer);
        console.log('파일 저장 성공:', newFileName);

        res.json({ success: true, fileName: newFileName, url: '/blog/images/' + newFileName });
    } catch (error) {
        console.error('이미지 업로드 에러:', error);
        res.json({ success: false, message: '이미지 저장 실패: ' + error.message });
    }
}

app.post('/api/upload-audio-chunk', (req, res) => {
    if (!req.session.user) return res.json({ success: false, message: '로그인 필요' });
    db.query('SELECT is_admin FROM users WHERE id = ?', [req.session.user.id], (err, results) => {
        if (err || results.length === 0 || !results[0].is_admin) return res.json({ success: false, message: '관리자만 업로드 가능' });
        const { uploadId, chunkIndex, chunkData } = req.body;
        if (!uploadId || chunkIndex === undefined || !chunkData) {
            return res.json({ success: false, message: '청크 데이터 필요' });
        }
        try {
            const tmpDir = path.join(os.tmpdir(), 'kusbeoms-audio', uploadId);
            if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
            fs.writeFileSync(path.join(tmpDir, `chunk_${chunkIndex}`), chunkData, 'utf8');
            res.json({ success: true });
        } catch (error) {
            res.json({ success: false, message: error.message });
        }
    });
});

app.post('/api/upload-audio-finalize', (req, res) => {
    if (!req.session.user) return res.json({ success: false, message: '로그인 필요' });
    db.query('SELECT is_admin FROM users WHERE id = ?', [req.session.user.id], (err, results) => {
        if (err || results.length === 0 || !results[0].is_admin) return res.json({ success: false, message: '관리자만 업로드 가능' });
        const { uploadId, fileName, totalChunks } = req.body;
        if (!uploadId || !fileName || !totalChunks) return res.json({ success: false, message: '파라미터 필요' });
        try {
            const tmpDir = path.join(os.tmpdir(), 'kusbeoms-audio', uploadId);
            let fullData = '';
            for (let i = 0; i < totalChunks; i++) {
                fullData += fs.readFileSync(path.join(tmpDir, `chunk_${i}`), 'utf8');
            }
            fs.rmSync(tmpDir, { recursive: true, force: true });
            const base64Data = fullData.replace(/^data:[^;]+;base64,/, '');
            const buffer = Buffer.from(base64Data, 'base64');
            const fileHash = crypto.createHash('sha256').update(buffer).digest('hex');
            const ext = fileName.split('.').pop().toLowerCase();
            const newFileName = fileHash + '.' + ext;
            const audioDir = path.join(__dirname, 'blog', 'audio');
            const filePath = path.join(audioDir, newFileName);
            if (!fs.existsSync(audioDir)) fs.mkdirSync(audioDir, { recursive: true });
            if (!fs.existsSync(filePath)) {
                fs.writeFileSync(filePath, buffer);
                console.log('오디오 저장:', newFileName);
            }
            res.json({ success: true, fileName: newFileName, url: '/blog/audio/' + newFileName });
        } catch (error) {
            console.error('오디오 최종화 에러:', error);
            res.json({ success: false, message: '오디오 저장 실패: ' + error.message });
        }
    });
});

app.post('/api/cleanup-images', (req, res) => {
    cleanupUnusedImages();
    res.json({ success: true });
});

app.post('/api/upload-audio', (req, res) => {
    if (!req.session.user) return res.json({ success: false, message: '로그인 필요' });
    db.query('SELECT is_admin FROM users WHERE id = ?', [req.session.user.id], (err, results) => {
        if (err || results.length === 0 || !results[0].is_admin) return res.json({ success: false, message: '관리자만 업로드 가능' });
        handleUploadAudio(req, res);
    });
});

function handleUploadAudio(req, res) {
    const { audioData, fileName } = req.body;
    if (!audioData || !fileName) {
        return res.json({ success: false, message: '오디오 데이터 필요' });
    }
    try {
        const base64Data = audioData.replace(/^data:[^;]+;base64,/, '');
        const buffer = Buffer.from(base64Data, 'base64');
        const fileHash = crypto.createHash('sha256').update(buffer).digest('hex');
        const ext = fileName.split('.').pop().toLowerCase();
        const newFileName = fileHash + '.' + ext;
        const audioDir = path.join(__dirname, 'blog', 'audio');
        const filePath = path.join(audioDir, newFileName);

        if (!fs.existsSync(audioDir)) fs.mkdirSync(audioDir, { recursive: true });
        if (fs.existsSync(filePath)) {
            return res.json({ success: true, fileName: newFileName, url: '/blog/audio/' + newFileName });
        }
        fs.writeFileSync(filePath, buffer);
        console.log('오디오 저장:', newFileName);
        res.json({ success: true, fileName: newFileName, url: '/blog/audio/' + newFileName });
    } catch (error) {
        console.error('오디오 업로드 에러:', error);
        res.json({ success: false, message: '오디오 저장 실패: ' + error.message });
    }
}

function cleanupUnusedAudio() {
    try {
        const audioDir = path.join(__dirname, 'blog', 'audio');
        if (!fs.existsSync(audioDir)) return;
        const files = fs.readdirSync(audioDir);
        db.query('SELECT script_content, audio_path FROM posts', (err, results) => {
            if (err) return;
            const used = new Set();
            results.forEach(post => {
                if (post.audio_path) used.add(post.audio_path.split('/').pop());
                try {
                    JSON.parse(post.script_content || '[]').forEach(s => {
                        if (s && s.type === 'audio' && s.url) used.add(s.url.split('/').pop());
                    });
                } catch (e) {}
            });
            files.forEach(file => {
                if (!used.has(file)) {
                    try { fs.unlinkSync(path.join(audioDir, file)); console.log('미사용 오디오 삭제:', file); } catch (e) {}
                }
            });
        });
    } catch (error) {
        console.error('오디오 정리 중 오류:', error);
    }
}

setInterval(cleanupUnusedImages, 60 * 60 * 1000);
setInterval(cleanupUnusedAudio, 60 * 60 * 1000);
setInterval(cleanupImprovements, 60 * 60 * 1000);

app.listen(PORT, () => {
    console.log(`서버 실행: http://localhost:${PORT}`);
    const audioDir = path.join(__dirname, 'blog', 'audio');
    if (!fs.existsSync(audioDir)) fs.mkdirSync(audioDir, { recursive: true });
    cleanupUnusedImages();
    cleanupUnusedAudio();
    cleanupImprovements();
});