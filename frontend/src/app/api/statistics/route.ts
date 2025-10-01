import { NextResponse } from 'next/server';
import { DatabaseService } from '@/services/database';

export async function GET(request: Request) {
  try {
    // 从URL获取筛选参数
    const { searchParams } = new URL(request.url);
    const hubName = searchParams.get('hubName');
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');

    const db = require('@/lib/database').getDatabase();

    // 构建WHERE条件
    const conditions: string[] = [];
    const params: any[] = [];

    if (hubName) {
      conditions.push('hub_name = ?');
      params.push(hubName);
    }
    if (startDate) {
      conditions.push('submit_date >= ?');
      params.push(startDate);
    }
    if (endDate) {
      conditions.push('submit_date <= ?');
      params.push(endDate);
    }

    const whereClause = conditions.length > 0
      ? `WHERE ${conditions.join(' AND ')}`
      : '';

    // 总打卡记录
    const totalRecordsQuery = `
      SELECT COUNT(*) as count
      FROM check_records
      ${whereClause}
    `;
    const totalRecords = db.prepare(totalRecordsQuery).get(...params) as { count: number };

    // 活跃司机数
    const activeDriversConditions = [...conditions, 'wechat_openid IS NOT NULL', "wechat_openid != ''"];
    const activeDriversWhere = activeDriversConditions.length > 0
      ? `WHERE ${activeDriversConditions.join(' AND ')}`
      : '';
    const activeDriversQuery = `
      SELECT COUNT(DISTINCT wechat_openid) as count
      FROM check_records
      ${activeDriversWhere}
    `;
    const activeDrivers = db.prepare(activeDriversQuery).get(...params) as { count: number };

    // 配送点数（去重收货方）
    const deliveryPointsConditions = [...conditions, 'receiver_name IS NOT NULL', "receiver_name != ''"];
    const deliveryPointsWhere = deliveryPointsConditions.length > 0
      ? `WHERE ${deliveryPointsConditions.join(' AND ')}`
      : '';
    const deliveryPointsQuery = `
      SELECT COUNT(DISTINCT receiver_name) as count
      FROM check_records
      ${deliveryPointsWhere}
    `;
    const deliveryPoints = db.prepare(deliveryPointsQuery).get(...params) as { count: number };

    // 最活跃司机（关联drivers表获取昵称）
    const topDriverConditions = [...conditions, 'c.wechat_openid IS NOT NULL', "c.wechat_openid != ''"];
    const topDriverWhere = topDriverConditions.length > 0
      ? `WHERE ${topDriverConditions.join(' AND ').replace(/hub_name/g, 'c.hub_name').replace(/submit_date/g, 'c.submit_date')}`
      : '';
    const topDriverQuery = `
      SELECT
        c.wechat_openid,
        COUNT(*) as total_records
      FROM check_records c
      ${topDriverWhere}
      GROUP BY c.wechat_openid
      ORDER BY total_records DESC
      LIMIT 1
    `;
    const topDriver = db.prepare(topDriverQuery).get(...params) as {
      wechat_openid: string;
      total_records: number
    } | undefined;

    // 获取所有司机列表（用于下拉选择）
    const topDriversQuery = `
      SELECT
        COALESCE(d.driver_name, c.username) as driver_name,
        c.wechat_openid as driver_id,
        COUNT(*) as total_records
      FROM check_records c
      LEFT JOIN drivers d ON c.wechat_openid = d.wechat_openid
      ${topDriverWhere}
      GROUP BY c.wechat_openid
      ORDER BY total_records DESC
    `;
    const topDrivers = db.prepare(topDriversQuery).all(...params) as {
      driver_name: string;
      driver_id: string;
      total_records: number
    }[];

    // 获取所有Hub列表（用于下拉选择）
    const hubListQuery = `
      SELECT DISTINCT hub_name
      FROM check_records
      WHERE hub_name IS NOT NULL AND hub_name != ''
      ORDER BY hub_name
    `;
    const hubList = db.prepare(hubListQuery).all() as { hub_name: string }[];

    // 获取日期范围
    const dateRangeQuery = `
      SELECT
        MIN(submit_date) as min_date,
        MAX(submit_date) as max_date
      FROM check_records
      WHERE submit_date IS NOT NULL
    `;
    const dateRange = db.prepare(dateRangeQuery).get() as {
      min_date: string | null;
      max_date: string | null
    };

    return NextResponse.json({
      success: true,
      data: {
        totalRecords: totalRecords.count,
        activeDrivers: activeDrivers.count,
        deliveryPoints: deliveryPoints.count,
        topDriver: topDriver || null,
        topDrivers: topDrivers,
        hubList: hubList.map(h => h.hub_name),
        dateRange,
        filters: {
          hubName,
          startDate,
          endDate
        }
      }
    });
  } catch (error) {
    console.error('获取统计数据失败:', error);
    return NextResponse.json({
      success: false,
      error: '获取统计数据失败'
    }, { status: 500 });
  }
}