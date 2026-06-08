import { RowDataPacket, OkPacket } from 'mysql2';

export interface User extends RowDataPacket {
  id: string;
  username: string;
  password: string;
  is_admin: boolean;
}

export interface Post extends RowDataPacket {
  id: number;
  user_id: string;
  title: string;
  subtitle: string;
  content: string;
  script_content: string;
  image_path: string;
  audio_path: string | null;
  folder_id: number | null;
  likes: number;
  created_at: Date;
  updated_at: Date;
}

export interface Comment extends RowDataPacket {
  id: number;
  post_id: number;
  user_id: string | null;
  content: string;
  ip_address: string;
  session_id: string;
  password: string | null;
  created_at: Date;
  username?: string;
}

export interface Folder extends RowDataPacket {
  id: number;
  name: string;
  created_at: Date;
}

export interface Improvement extends RowDataPacket {
  id: number;
  content: string;
  created_at: Date;
  deleted_at: Date | null;
}

export interface SharedKey extends RowDataPacket {
  key_hash: string;
}

export interface CountResult extends RowDataPacket {
  postCount: number;
  likeCount: number;
  userCount: number;
}

export { OkPacket };