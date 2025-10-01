import { getDatabase } from '@/lib/database';
import { CheckRecord, Driver, FreightConfig, FreightCalculation, FilterOptions, PaginationOptions } from '@/types';

/**
 * 数据库操作服务
 */
export class DatabaseService {
  /**
   * 获取所有打卡记录
   */
  static getCheckRecords(
    filters?: FilterOptions,
    pagination?: PaginationOptions
  ): { records: CheckRecord[]; total: number } {
    const db = getDatabase();

    let whereClause = 'WHERE 1=1';
    const params: any[] = [];

    // 构建筛选条件
    if (filters?.startDate) {
      whereClause += ' AND submit_date >= ?';
      params.push(filters.startDate);
    }

    if (filters?.endDate) {
      whereClause += ' AND submit_date <= ?';
      params.push(filters.endDate);
    }

    if (filters?.driverId) {
      whereClause += ' AND wechat_openid = ?';
      params.push(filters.driverId);
    }

    if (filters?.branchName) {
      whereClause += ' AND branch_name = ?';
      params.push(filters.branchName);
    }

    if (filters?.inputMethod) {
      whereClause += ' AND input_method = ?';
      params.push(filters.inputMethod);
    }

    // 获取总数
    const countQuery = `SELECT COUNT(*) as total FROM check_records ${whereClause}`;
    const countResult = db.prepare(countQuery).get(...params) as { total: number };

    // 构建排序和分页
    let orderClause = 'ORDER BY submit_time DESC';
    if (pagination?.sortBy) {
      const order = pagination.sortOrder || 'desc';
      orderClause = `ORDER BY ${pagination.sortBy} ${order}`;
    }

    let limitClause = '';
    if (pagination) {
      const offset = (pagination.page - 1) * pagination.pageSize;
      limitClause = `LIMIT ${pagination.pageSize} OFFSET ${offset}`;
    }

    // 获取记录
    const query = `
      SELECT * FROM check_records
      ${whereClause}
      ${orderClause}
      ${limitClause}
    `;

    const records = db.prepare(query).all(...params) as CheckRecord[];

    return {
      records,
      total: countResult.total,
    };
  }

  /**
   * 根据司机ID和日期获取打卡记录
   */
  static getRecordsByDriverAndDate(driverId: string, date: string): CheckRecord[] {
    const db = getDatabase();
    const query = `
      SELECT * FROM check_records
      WHERE wechat_openid = ? AND submit_date = ?
      ORDER BY submit_time ASC
    `;
    return db.prepare(query).all(driverId, date) as CheckRecord[];
  }

  /**
   * 获取所有司机
   */
  static getDrivers(): Driver[] {
    const db = getDatabase();
    const query = 'SELECT * FROM drivers ORDER BY driver_name';
    return db.prepare(query).all() as Driver[];
  }

  /**
   * 根据ID获取司机信息
   */
  static getDriverById(driverId: string): Driver | null {
    const db = getDatabase();
    const query = 'SELECT * FROM drivers WHERE driver_id = ?';
    const result = db.prepare(query).get(driverId) as Driver | undefined;
    return result || null;
  }

  /**
   * 获取运费配置
   */
  static getFreightConfigs(): FreightConfig[] {
    const db = getDatabase();
    const query = 'SELECT * FROM freight_config ORDER BY created_at DESC';
    return db.prepare(query).all() as FreightConfig[];
  }

  /**
   * 获取激活的运费配置
   */
  static getActiveFreightConfig(): FreightConfig | null {
    const db = getDatabase();
    const query = 'SELECT * FROM freight_config WHERE is_active = 1 ORDER BY created_at DESC LIMIT 1';
    const result = db.prepare(query).get() as FreightConfig | undefined;
    return result || null;
  }

  /**
   * 创建运费配置
   */
  static createFreightConfig(config: Omit<FreightConfig, 'id' | 'created_at' | 'updated_at'>): number {
    const db = getDatabase();
    const query = `
      INSERT INTO freight_config (config_name, base_fee, fuel_rate, toll_fee, driver_wage, is_active)
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    const result = db.prepare(query).run(
      config.config_name,
      config.base_fee,
      config.fuel_rate,
      config.toll_fee,
      config.driver_wage,
      config.is_active ? 1 : 0
    );
    return result.lastInsertRowid as number;
  }

  /**
   * 更新运费配置
   */
  static updateFreightConfig(id: number, config: Partial<FreightConfig>): boolean {
    const db = getDatabase();
    const fields = [];
    const values = [];

    Object.entries(config).forEach(([key, value]) => {
      if (key !== 'id' && key !== 'created_at' && value !== undefined) {
        fields.push(`${key} = ?`);
        values.push(key === 'is_active' ? (value ? 1 : 0) : value);
      }
    });

    if (fields.length === 0) return false;

    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(id);

    const query = `UPDATE freight_config SET ${fields.join(', ')} WHERE id = ?`;
    const result = db.prepare(query).run(...values);
    return result.changes > 0;
  }

  /**
   * 保存运费计算结果
   */
  static saveFreightCalculations(calculations: Omit<FreightCalculation, 'id' | 'created_at'>[]): number[] {
    const db = getDatabase();
    const query = `
      INSERT INTO freight_calculations (
        check_record_id, driver_id, calculation_date, segment_order,
        start_location, end_location, distance_km, base_fee,
        fuel_cost, toll_fee, driver_wage, total_fee, config_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const stmt = db.prepare(query);
    const insertIds: number[] = [];

    for (const calc of calculations) {
      const result = stmt.run(
        calc.check_record_id,
        calc.driver_id,
        calc.calculation_date,
        calc.segment_order,
        calc.start_location,
        calc.end_location,
        calc.distance_km,
        calc.base_fee,
        calc.fuel_cost,
        calc.toll_fee,
        calc.driver_wage,
        calc.total_fee,
        calc.config_id
      );
      insertIds.push(result.lastInsertRowid as number);
    }

    return insertIds;
  }

  /**
   * 获取运费计算结果
   */
  static getFreightCalculations(driverId?: string, date?: string): FreightCalculation[] {
    const db = getDatabase();
    let query = `
      SELECT
        fc.*,
        d.driver_name,
        cr_start.delivery_address as start_address,
        cr_start.order_no as start_order_no,
        cr_start.receiver_name as start_receiver_name,
        cr_start.photo_url as start_photo_urls,
        cr_start.submit_time as start_time,
        fc.check_record_id as start_record_id,
        (
          SELECT cr2.delivery_address
          FROM check_records cr2
          WHERE cr2.wechat_openid = fc.driver_id
            AND cr2.submit_date = fc.calculation_date
            AND cr2.id > fc.check_record_id
          ORDER BY cr2.submit_time ASC
          LIMIT 1
        ) as end_address,
        (
          SELECT cr2.order_no
          FROM check_records cr2
          WHERE cr2.wechat_openid = fc.driver_id
            AND cr2.submit_date = fc.calculation_date
            AND cr2.id > fc.check_record_id
          ORDER BY cr2.submit_time ASC
          LIMIT 1
        ) as end_order_no,
        (
          SELECT cr2.receiver_name
          FROM check_records cr2
          WHERE cr2.wechat_openid = fc.driver_id
            AND cr2.submit_date = fc.calculation_date
            AND cr2.id > fc.check_record_id
          ORDER BY cr2.submit_time ASC
          LIMIT 1
        ) as end_receiver_name,
        (
          SELECT cr2.photo_url
          FROM check_records cr2
          WHERE cr2.wechat_openid = fc.driver_id
            AND cr2.submit_date = fc.calculation_date
            AND cr2.id > fc.check_record_id
          ORDER BY cr2.submit_time ASC
          LIMIT 1
        ) as end_photo_urls,
        (
          SELECT cr2.submit_time
          FROM check_records cr2
          WHERE cr2.wechat_openid = fc.driver_id
            AND cr2.submit_date = fc.calculation_date
            AND cr2.id > fc.check_record_id
          ORDER BY cr2.submit_time ASC
          LIMIT 1
        ) as end_time,
        (
          SELECT cr2.id
          FROM check_records cr2
          WHERE cr2.wechat_openid = fc.driver_id
            AND cr2.submit_date = fc.calculation_date
            AND cr2.id > fc.check_record_id
          ORDER BY cr2.submit_time ASC
          LIMIT 1
        ) as end_record_id
      FROM freight_calculations fc
      LEFT JOIN drivers d ON fc.driver_id = d.driver_id
      LEFT JOIN check_records cr_start ON fc.check_record_id = cr_start.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (driverId) {
      query += ' AND fc.driver_id = ?';
      params.push(driverId);
    }

    if (date) {
      query += ' AND fc.calculation_date = ?';
      params.push(date);
    }

    query += ' ORDER BY fc.calculation_date DESC, fc.segment_order ASC';

    return db.prepare(query).all(...params) as FreightCalculation[];
  }

  /**
   * 获取统计数据
   */
  static getStatistics() {
    const db = getDatabase();

    // 总记录数
    const totalRecords = db.prepare('SELECT COUNT(*) as count FROM check_records').get() as { count: number };

    // 司机数量
    const totalDrivers = db.prepare('SELECT COUNT(*) as count FROM drivers').get() as { count: number };

    // 日期范围
    const dateRange = db.prepare(`
      SELECT
        MIN(submit_date) as min_date,
        MAX(submit_date) as max_date
      FROM check_records
      WHERE submit_date IS NOT NULL
    `).get() as { min_date: string; max_date: string };

    // 分公司分布
    const branchDistribution = db.prepare(`
      SELECT
        branch_name,
        COUNT(*) as count
      FROM check_records
      WHERE branch_name IS NOT NULL
      GROUP BY branch_name
      ORDER BY count DESC
    `).all() as { branch_name: string; count: number }[];

    return {
      totalRecords: totalRecords.count,
      totalDrivers: totalDrivers.count,
      dateRange,
      branchDistribution,
    };
  }

  /**
   * 获取司机统计数据
   */
  static getDriverStatistics() {
    const db = getDatabase();
    const query = `
      SELECT
        cr.wechat_openid as driver_id,
        d.driver_name,
        COUNT(*) as total_records,
        COUNT(DISTINCT cr.submit_date) as active_days,
        AVG(CASE WHEN cr.distance_meters > 0 THEN cr.distance_meters END) as avg_distance_meters,
        SUM(CASE WHEN cr.distance_meters > 0 THEN cr.distance_meters ELSE 0 END) as total_distance_meters
      FROM check_records cr
      LEFT JOIN drivers d ON cr.wechat_openid = d.driver_id
      WHERE cr.wechat_openid IS NOT NULL
      GROUP BY cr.wechat_openid, d.driver_name
      ORDER BY total_records DESC
    `;

    return db.prepare(query).all() as {
      driver_id: string;
      driver_name: string;
      total_records: number;
      active_days: number;
      avg_distance_meters: number;
      total_distance_meters: number;
    }[];
  }
}