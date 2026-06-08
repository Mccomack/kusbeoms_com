import { Router, Request, Response } from 'express';
import { requireLogin, requireAdmin } from '../middleware/auth';
import pool from '../db';
import to from 'await-to-js';
import { CountResult, Improvement, OkPacket, Post } from '../types';
import fs from 'fs';
import path from 'path';
import { ROOT } from '../util/file';

const miscRouter = Router();

miscRouter.get('/stats', async (req: Request, res: Response) => {
    const sql = 'SELECT COUNT(*) as postCount, COALESCE(SUM(likes), 0) as likeCount FROM posts';
    const [err, result] = await to(pool.execute<CountResult[]>(sql));
    if (err) return res.json({ success: false });
  
    const row = result![0][0];
    res.json({
        success: true,
        postCount: row.postCount,
        likeCount: row.likeCount,
        serverUptime: Math.floor(process.uptime())
    });
});

miscRouter.get('/improvements/trash', requireLogin, requireAdmin, async (req: Request, res: Response) => {
    const [err, result] = await to(
        pool.execute<Improvement[]>('SELECT * FROM improvements WHERE deleted_at IS NOT NULL AND deleted_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) ORDER BY deleted_at DESC')
    );
    if (err) return res.json({ success: false });
    res.json({ success: true, items: result![0] });
});

miscRouter.get('/improvements', async (req: Request, res: Response) => {
    const [err, result] = await to(
        pool.execute<Improvement[]>('SELECT * FROM improvements WHERE deleted_at IS NULL ORDER BY created_at DESC')
    );
    if (err) return res.json({ success: false });
    res.json({ success: true, items: result![0] });
});

miscRouter.post('/improvements', requireLogin, requireAdmin, async (req: Request, res: Response) => {
    const { content } = req.body;
    if (!content || !content.trim()) return res.json({ success: false, message: '내용 필요' });
  
    const [err, result] = await to(
        pool.execute<OkPacket>('INSERT INTO improvements (content) VALUES (?)', [content.trim()])
    );
    if (err) return res.json({ success: false });
    res.json({ success: true, id: result![0].insertId });
});

miscRouter.put('/improvements/:id/check', requireLogin, requireAdmin, async (req: Request, res: Response) => {
    const [err] = await to(
        pool.execute<OkPacket>('UPDATE improvements SET deleted_at = NOW() WHERE id = ?', [req.params.id])
    );
    if (err) return res.json({ success: false });
    res.json({ success: true });
});

miscRouter.delete('/improvements/:id', requireLogin, requireAdmin, async (req: Request, res: Response) => {
    const [err] = await to(
        pool.execute<OkPacket>('DELETE FROM improvements WHERE id = ?', [req.params.id])
    );
    if (err) return res.json({ success: false });
    res.json({ success: true });
});

miscRouter.get('/search', async (req: Request, res: Response) => {
    const q = ((req.query.q || '') as string).trim();
    if (!q) return res.json({ success: true, results: [] });
    const term = '%' + q + '%';
    const sql = `SELECT id, title, subtitle, content, image_path
               FROM posts
               WHERE title LIKE ? OR subtitle LIKE ? OR content LIKE ?
               ORDER BY created_at DESC LIMIT 30`;
    let [err, result] = await to(pool.execute(sql, [term, term, term]));
    const results = result;
    if (err) return res.json({ success: false, message: err.message });
    res.json({ success: true, results });
});

miscRouter.get('/intro', (req: Request, res: Response) => {
    const mdPath = path.join(ROOT, 'intro', 'intro.md');
    if (!fs.existsSync(mdPath)) {
        return res.json({ success: true, content: '' });
    }
    const content = fs.readFileSync(mdPath, 'utf8');
    res.json({ success: true, content });
});

const AUDIO_MIME: { [key: string]: string } = { mp3:'audio/mpeg', wav:'audio/wav', ogg:'audio/ogg', m4a:'audio/mp4', flac:'audio/flac', aac:'audio/aac', webm:'audio/webm' };
miscRouter.get('/blog/audio/:filename', (req: Request, res: Response) => {
    const rawFilename = req.params.filename
    const filename = path.basename(Array.isArray(rawFilename) ? rawFilename[0] : rawFilename);
    const filePath = path.join(ROOT, 'blog', 'audio', filename);
    if (!fs.existsSync(filePath)) return res.status(404).send('Not found');

    const ext: string = path.extname(filename).slice(1).toLowerCase() || '';
    const contentType: string = AUDIO_MIME[ext] || 'audio/mpeg';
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

export default miscRouter;
