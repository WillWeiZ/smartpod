import Database from 'better-sqlite3';
import path from 'path';

// 数据库文件路径
const DB_PATH = path.join(process.cwd(), '..', 'database', 'smartpod.db');

// 创建数据库连接
let db: Database.Database | null = null;

export function getDatabase(): Database.Database {
  if (!db) {
    try {
      db = new Database(DB_PATH);
      db.pragma('journal_mode = WAL');
      console.log('数据库连接成功:', DB_PATH);
    } catch (error) {
      console.error('数据库连接失败:', error);
      throw new Error('无法连接到数据库');
    }
  }
  return db;
}

// 关闭数据库连接
export function closeDatabase(): void {
  if (db) {
    db.close();
    db = null;
    console.log('数据库连接已关闭');
  }
}

// 数据类型定义
export interface CheckRecord {
  id: number;
  order_no: string;
  distributor_id?: string;
  dealer_name?: string;
  wechat_openid?: string;
  username?: string;
  input_method?: string;
  submit_time?: string;
  longitude?: number;
  latitude?: number;
  delivery_address?: string;
  photo_url?: string;
  ocr_order_no?: string;
  receiver_name?: string;
  receiver_code?: string;
  receiver_longitude?: number;
  receiver_latitude?: number;
  distance_meters?: number;
  submit_date?: string;
  hub_name?: string;
  hub_address?: string;
  hub_longitude?: number;
  hub_latitude?: number;
  branch_name?: string;
  created_at?: string;
  updated_at?: string;
}

export interface Driver {
  id: number;
  driver_id: string;
  driver_name?: string;
  wechat_openid?: string;
  phone?: string;
  employee_id?: string;
  status: string;
  created_at?: string;
  updated_at?: string;
}

export interface FreightConfig {
  id: number;
  config_name: string;
  base_fee: number;
  fuel_rate: number;
  toll_fee: number;
  driver_wage: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface FreightCalculation {
  id: number;
  check_record_id: number;
  driver_id: string;
  calculation_date: string;
  segment_order?: number;
  start_location?: string;
  end_location?: string;
  distance_km?: number;
  base_fee?: number;
  fuel_cost?: number;
  toll_fee?: number;
  driver_wage?: number;
  total_fee?: number;
  config_id?: number;
  created_at?: string;
}

export interface RouteSegment {
  id: number;
  driver_id: string;
  route_date: string;
  segment_order: number;
  start_time?: string;
  end_time?: string;
  start_longitude?: number;
  start_latitude?: number;
  end_longitude?: number;
  end_latitude?: number;
  start_address?: string;
  end_address?: string;
  distance_meters?: number;
  distance_km?: number;
  duration_minutes?: number;
  amap_route_data?: string;
  created_at?: string;
}