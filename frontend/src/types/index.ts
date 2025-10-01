// 基础数据类型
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

// 运费相关类型
export interface FreightConfig {
  id: number;
  config_name: string;
  base_fee: number;        // 基础起运费用
  fuel_rate: number;       // 油费费率（元/公里）
  toll_fee: number;        // 过路费
  driver_wage: number;     // 司机工资
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface FreightCalculation {
  id: number;
  check_record_id: number | null;  // 允许为null，因为可能不关联具体打卡记录
  driver_id: string;
  calculation_date: string;
  segment_order?: number;
  start_location?: string;
  end_location?: string;
  distance_km?: number;
  base_fee?: number;
  fuel_cost?: number;      // 公里数 × 油费费率
  toll_fee?: number;
  driver_wage?: number;
  total_fee?: number;      // 总费用
  config_id?: number;
  created_at?: string;
}

// 地图路径相关类型
export interface GPSPoint {
  longitude: number;
  latitude: number;
  timestamp: string;
  address?: string;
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

// 司机日报相关类型
export interface StoreVisit {
  storeName: string;
  checkInTime: string;
  distance: number;
  orderCount: number;
  freight: number;
  address?: string;
  photoUrl?: string;
}

export interface DailyReport {
  driverId: string;
  driverName: string;
  date: string;
  stores: StoreVisit[];
  totalDistance: number;
  totalFreight: number;
  totalOrders: number;
  startTime?: string;
  endTime?: string;
}

// 统计分析类型
export interface DriverStats {
  driverId: string;
  driverName: string;
  totalRecords: number;
  totalDistance: number;
  averageDistance: number;
  totalOrders: number;
  efficiency: number;
}

// API响应类型
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

// 筛选和搜索类型
export interface FilterOptions {
  startDate?: string;
  endDate?: string;
  driverId?: string;
  branchName?: string;
  inputMethod?: string;
}

export interface PaginationOptions {
  page: number;
  pageSize: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}