import { Router, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import pool from '../db';
import { Post } from '../types';
import { requireLogin, requireAdmin } from '../middleware/auth';
import { deleteAudioFile, ROOT } from '../util/file';
import to from 'await-to-js';

const postRouter = Router();

postRouter.get('/', async (_req: Request, res: Response) => {
  const [err, result] = await to(
    pool.execute<Post[]>(
      'SELECT p.id, p.user_id, p.title, p.subtitle, p.content, p.likes, p.created_at, p.updated_at, p.folder_id, p.audio_path FROM posts p ORDER BY p.created_at DESC'
    )
  );
  if (err) return res.json({ success: false, message: err.message });
  res.json({ success: true, posts: result![0] });
});

postRouter.get('/:id', async (req: Request, res: Response) => {
  const [err, result] = await to(
    pool.execute<Post[]>('SELECT * FROM posts WHERE id = ?', [req.params.id])
  );
  if (err) return res.json({ success: false, message: err.message });
  const post = result![0][0];
  if (!post) return res.json({ success: false, message: '글 없음' });
  res.json({ success: true, post });
});

postRouter.post('/', requireLogin, requireAdmin, async (req: Request, res: Response) => {
  const { title, subtitle, content, script_content, image_path, folder_id, audio_path } = req.body;
  const userId = req.session.user!.id;

  const [err, result] = await to(
    pool.execute(
      'INSERT INTO posts (user_id, title, subtitle, content, script_content, image_path, folder_id, audio_path) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [userId, title, subtitle || '', content, script_content, image_path, folder_id || null, audio_path || null]
    )
  );
  if (err) return res.json({ success: false, message: err.message });
  res.json({ success: true, postId: (result![0] as any).insertId });
});

postRouter.put('/:id', requireLogin, requireAdmin, async (req: Request, res: Response) => {
  const postId = req.params.id;
  const { title, subtitle, content, script_content, image_path, folder_id, audio_path } = req.body;
  const newAudioPath = audio_path || null;

  const [err1, oldResult] = await to(
    pool.execute<Post[]>('SELECT audio_path FROM posts WHERE id = ?', [postId])
  );
  const oldAudioPath = oldResult?.[0]?.[0]?.audio_path ?? null;

  const [err2] = await to(
    pool.execute(
      'UPDATE posts SET content = ?, script_content = ?, image_path = ? WHERE id = ?',
      [content, script_content, image_path, postId]
    )
  );
  if (err2) return res.json({ success: false, message: err2.message });

  const [err3] = await to(
    pool.execute(
      'UPDATE posts SET title = ?, subtitle = ?, folder_id = ?, audio_path = ?, updated_at = updated_at WHERE id = ?',
      [title, subtitle || '', folder_id || null, newAudioPath, postId]
    )
  );
  if (err3) return res.json({ success: false, message: err3.message });

  if (oldAudioPath && oldAudioPath !== newAudioPath) deleteAudioFile(oldAudioPath);
  res.json({ success: true });
});

postRouter.delete('/:id', requireLogin, requireAdmin, async (req: Request, res: Response) => {
  const postId = req.params.id;

  const [err, result] = await to(
    pool.execute<Post[]>('SELECT image_path, audio_path FROM posts WHERE id = ?', [postId])
  );
  if (err) return res.json({ success: false, message: err.message });

  const post = result![0][0];
  if (post) {
    if (post.image_path) {
      try {
        const images: string[] = JSON.parse(post.image_path || '[]');
        images.forEach(img => {
          const filePath = path.join(ROOT, img.startsWith('/') ? img.slice(1) : img);
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
            console.log('게시물 삭제로 인한 이미지 삭제:', img.split('/').pop());
          }
        });
      } catch (e) { console.error('게시물 이미지 삭제 중 오류:', e); }
    }
    deleteAudioFile(post.audio_path);
  }

  const [err2] = await to(pool.execute('DELETE FROM posts WHERE id = ?', [postId]));
  if (err2) return res.json({ success: false, message: err2.message });
  res.json({ success: true });
});

postRouter.post('/:id/like', async (req: Request, res: Response) => {
  const [err] = await to(
    pool.execute('UPDATE posts SET likes = likes + 1 WHERE id = ?', [req.params.id])
  );
  if (err) return res.json({ success: false });
  res.json({ success: true });
});

export default postRouter;