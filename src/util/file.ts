import fs from 'fs';
import path from 'path';

const ROOT = path.join(__dirname, '..', '..');

export function deleteAudioFile(audioPath: string | null): void {
  if (!audioPath) return;
  try {
    const filePath = path.join(ROOT, audioPath.startsWith('/') ? audioPath.slice(1) : audioPath);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      console.log('오디오 파일 삭제:', audioPath.split('/').pop());
    }
  } catch (e) {
    console.error('오디오 파일 삭제 오류:', e);
  }
}

export { ROOT };