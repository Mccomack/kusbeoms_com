import fs from 'fs';
import path from 'path';
import pool from '../db';
import { Post, User } from '../types';
import { ROOT } from './file';
import to from 'await-to-js';

export async function cleanupInvaildUsers() {
    let [err, result] = await to(pool.execute<User[]>(`SELECT id, username, is_admin FROM users`));
    if (err) {
       console.error('사용자 조회 실패:', err.message);
       return;
    }

    const users = result![0] as User[];

    const validationRegex = /^[a-zA-Z0-9가-힣ㄱ-ㅎㅏ-ㅣ_]+$/;
    const invalidUsers: string[] = [];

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

        [err] = await to(pool.execute(`DELETE FROM users WHERE id IN (${placeholders})`, invalidUsers));
        if (err) {
            console.error('규칙 위반 사용자 삭제 실패:', err.message);
        } else {
            console.log(`[정리] 규칙 위반 사용자 ${invalidUsers.length}명 삭제됨`);
        }
    }
}

export async function cleanupUnusedImages(): Promise<void> {
  try {
    const imagesDir = path.join(ROOT, 'blog', 'images');
    if (!fs.existsSync(imagesDir)) return;

    const files = fs.readdirSync(imagesDir);
    const [err, result] = await to(pool.execute<Post[]>('SELECT image_path, audio_path FROM posts'));
    if (err) { console.error('이미지 정리 중 DB 쿼리 실패:', err); return; }

    const posts = result![0];
    const usedImages = new Set<string>();
    posts.forEach(post => {
      try {
        const images: string[] = JSON.parse(post.image_path || '[]');
        images.forEach(img => usedImages.add(img.split('/').pop()!));
      } catch {}
      if (post.audio_path) usedImages.add(post.audio_path.split('/').pop()!);
    });

    let deletedCount = 0;
    files.forEach(file => {
      if (!usedImages.has(file)) {
        try {
          fs.unlinkSync(path.join(imagesDir, file));
          deletedCount++;
          console.log('미사용 이미지 삭제:', file);
        } catch (e) {
          console.error('이미지 삭제 실패:', file, e);
        }
      }
    });
    if (deletedCount > 0) console.log(`[이미지 정리] ${deletedCount}개 파일 삭제됨`);
  } catch (e) {
    console.error('이미지 정리 중 오류:', e);
  }
}

export async function cleanupUnusedAudio(): Promise<void> {
  try {
    const audioDir = path.join(ROOT, 'blog', 'audio');
    if (!fs.existsSync(audioDir)) return;

    const files = fs.readdirSync(audioDir);
    const [err, result] = await to(pool.execute<Post[]>('SELECT script_content, audio_path FROM posts'));
    if (err) return;

    const posts = result![0];
    const used = new Set<string>();
    posts.forEach(post => {
      if (post.audio_path) used.add(post.audio_path.split('/').pop()!);
      try {
        const scripts: { type: string; url?: string }[] = JSON.parse(post.script_content || '[]');
        scripts.forEach(s => { if (s?.type === 'audio' && s.url) used.add(s.url.split('/').pop()!); });
      } catch {}
    });

    files.forEach(file => {
      if (!used.has(file)) {
        try { fs.unlinkSync(path.join(audioDir, file)); console.log('미사용 오디오 삭제:', file); }
        catch {}
      }
    });
  } catch (e) {
    console.error('오디오 정리 중 오류:', e);
  }
}

export async function cleanupImprovements(): Promise<void> {
  const [err] = await to(pool.execute(
    'DELETE FROM improvements WHERE deleted_at IS NOT NULL AND deleted_at < DATE_SUB(NOW(), INTERVAL 30 DAY)'
  ));
  if (err) console.error('improvements 정리 실패:', err.message);
}