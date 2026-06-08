import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { requireLogin, requireAdmin } from '../middleware/auth';
import { ROOT } from '../util/file';
import { cleanupUnusedImages } from '../util/cleanup';

const router = Router();

router.post('/image', requireLogin, requireAdmin, async (req: Request, res: Response) => {
  const { imageData, fileName } = req.body;
  if (!imageData || !fileName)
    return res.json({ success: false, message: '이미지 데이터 필요' });

  try {
    const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');
    const fileHash = crypto.createHash('sha256').update(buffer).digest('hex');
    const ext = fileName.split('.').pop()!.toLowerCase();
    const newFileName = `${fileHash}.${ext}`;
    const imagesDir = path.join(ROOT, 'blog', 'images');
    const filePath = path.join(imagesDir, newFileName);

    if (!fs.existsSync(imagesDir)) fs.mkdirSync(imagesDir, { recursive: true });

    if (!fs.existsSync(filePath)) fs.writeFileSync(filePath, buffer);
    res.json({ success: true, fileName: newFileName, url: `/blog/images/${newFileName}` });
  } catch (e: any) {
    console.error('이미지 업로드 에러:', e);
    res.json({ success: false, message: '이미지 저장 실패: ' + e.message });
  }
});

router.post('/audio', requireLogin, requireAdmin, async (req: Request, res: Response) => {
  const { audioData, fileName } = req.body;
  if (!audioData || !fileName)
    return res.json({ success: false, message: '오디오 데이터 필요' });

  try {
    const base64Data = audioData.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');
    const fileHash = crypto.createHash('sha256').update(buffer).digest('hex');
    const ext = fileName.split('.').pop()!.toLowerCase();
    const newFileName = `${fileHash}.${ext}`;
    const audioDir = path.join(ROOT, 'blog', 'audio');
    const filePath = path.join(audioDir, newFileName);

    if (!fs.existsSync(audioDir)) fs.mkdirSync(audioDir, { recursive: true });
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, buffer);
      console.log('오디오 저장:', newFileName);
    }
    res.json({ success: true, fileName: newFileName, url: `/blog/audio/${newFileName}` });
  } catch (e: any) {
    console.error('오디오 업로드 에러:', e);
    res.json({ success: false, message: '오디오 저장 실패: ' + e.message });
  }
});

router.post('/audio-chunk', requireLogin, requireAdmin, async (req: Request, res: Response) => {
  const { uploadId, chunkIndex, chunkData } = req.body;
  if (!uploadId || chunkIndex === undefined || !chunkData)
    return res.json({ success: false, message: '청크 데이터 필요' });

  try {
    const tmpDir = path.join(os.tmpdir(), 'kusbeoms-audio', uploadId);
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
    fs.writeFileSync(path.join(tmpDir, `chunk_${chunkIndex}`), chunkData, 'utf8');
    res.json({ success: true });
  } catch (e: any) {
    res.json({ success: false, message: e.message });
  }
});

router.post('/audio-finalize', requireLogin, requireAdmin, async (req: Request, res: Response) => {
  const { uploadId, fileName, totalChunks } = req.body;
  if (!uploadId || !fileName || !totalChunks)
    return res.json({ success: false, message: '파라미터 필요' });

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
    const ext = fileName.split('.').pop()!.toLowerCase();
    const newFileName = `${fileHash}.${ext}`;
    const audioDir = path.join(ROOT, 'blog', 'audio');
    const filePath = path.join(audioDir, newFileName);

    if (!fs.existsSync(audioDir)) fs.mkdirSync(audioDir, { recursive: true });
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, buffer);
      console.log('오디오 저장:', newFileName);
    }
    res.json({ success: true, fileName: newFileName, url: `/blog/audio/${newFileName}` });
  } catch (e: any) {
    console.error('오디오 최종화 에러:', e);
    res.json({ success: false, message: '오디오 저장 실패: ' + e.message });
  }
});

router.post('/cleanup-images', (_req: Request, res: Response) => {
  cleanupUnusedImages();
  res.json({ success: true });
});

export default router;