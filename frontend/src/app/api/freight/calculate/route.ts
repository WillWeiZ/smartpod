import { NextRequest, NextResponse } from 'next/server';
import { DatabaseService } from '@/services/database';

// 简化的距离计算函数 (Haversine公式)
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // 地球半径 (公里)
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { config_id, driver_id, date } = body;

    // 获取运费配置
    let config;
    if (config_id) {
      const db = require('@/lib/database').getDatabase();
      config = db.prepare('SELECT * FROM freight_config WHERE id = ?').get(config_id);
    } else {
      config = DatabaseService.getActiveFreightConfig();
    }

    if (!config) {
      return NextResponse.json({
        success: false,
        error: '未找到有效的运费配置'
      }, { status: 400 });
    }

    const calculations = [];

    // 直接使用route_segments表中的配送分段数据
    const db = require('@/lib/database').getDatabase();

    // 构建查询条件
    const conditions: string[] = [];
    const params: any[] = [];

    if (driver_id) {
      conditions.push('driver_id = ?');
      params.push(driver_id);
    }
    if (date) {
      conditions.push('route_date = ?');
      params.push(date);
    }

    // 添加距离大于0的条件
    conditions.push('distance_km > 0');

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // 查询有效的配送分段数据
    const routeSegmentsQuery = `
      SELECT
        driver_id,
        route_date,
        segment_order,
        start_longitude,
        start_latitude,
        end_longitude,
        end_latitude,
        start_address,
        end_address,
        distance_km,
        amap_route_data
      FROM route_segments
      ${whereClause}
      ORDER BY driver_id, route_date, segment_order
    `;

    const routeSegments = db.prepare(routeSegmentsQuery).all(...params) as Array<{
      driver_id: string;
      route_date: string;
      segment_order: number;
      start_longitude: number;
      start_latitude: number;
      end_longitude: number;
      end_latitude: number;
      start_address: string | null;
      end_address: string | null;
      distance_km: number;
      amap_route_data: string | null;
    }>;

    console.log(`从route_segments表中找到 ${routeSegments.length} 个有效配送分段`);

    if (routeSegments.length === 0) {
      return NextResponse.json({
        success: false,
        error: '未找到符合条件的配送分段数据'
      }, { status: 400 });
    }

    // 处理每个配送分段
    for (const segment of routeSegments) {
      let tollFee = config.toll_fee; // 默认过路费

      // 尝试从保存的AMap数据中解析过路费
      if (segment.amap_route_data) {
        try {
          const amapData = JSON.parse(segment.amap_route_data);
          if (amapData.tolls && amapData.tolls > 0) {
            tollFee = amapData.tolls;
          }
        } catch (parseError) {
          console.warn('解析保存的AMap数据失败，使用默认过路费:', parseError);
        }
      }

      // 计算运费
      const fuelCost = segment.distance_km * config.fuel_rate;
      // 如果距离为0(没有油费),则过路费也应该为0
      const actualTollFee = fuelCost > 0 ? tollFee : 0;
      const totalFee = config.base_fee + fuelCost + actualTollFee + config.driver_wage;

      const calculation = {
        check_record_id: null, // 使用null，不再关联具体打卡记录ID
        driver_id: segment.driver_id,
        calculation_date: segment.route_date,
        segment_order: segment.segment_order,
        start_location: segment.start_address || '未知地址',
        end_location: segment.end_address || '未知地址',
        distance_km: Math.round(segment.distance_km * 100) / 100, // 保留2位小数
        base_fee: config.base_fee,
        fuel_cost: Math.round(fuelCost * 100) / 100,
        toll_fee: actualTollFee,
        driver_wage: config.driver_wage,
        total_fee: Math.round(totalFee * 100) / 100,
        config_id: config.id
      };

      calculations.push(calculation);
    }

    // 保存计算结果
    if (calculations.length > 0) {
      DatabaseService.saveFreightCalculations(calculations);
    }

    return NextResponse.json({
      success: true,
      data: {
        processed: calculations.length,
        calculations: calculations.length,
        totalDistance: calculations.reduce((sum, calc) => sum + calc.distance_km, 0),
        totalFee: calculations.reduce((sum, calc) => sum + calc.total_fee, 0)
      }
    });

  } catch (error) {
    console.error('运费计算失败:', error);
    return NextResponse.json({
      success: false,
      error: '运费计算失败: ' + (error as Error).message
    }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const hubName = searchParams.get('hubName') || undefined;
    const startDate = searchParams.get('startDate') || undefined;
    const endDate = searchParams.get('endDate') || undefined;

    const db = require('@/lib/database').getDatabase();

    // 获取运费配置
    const config = DatabaseService.getActiveFreightConfig();
    if (!config) {
      return NextResponse.json({
        success: false,
        error: '未找到有效的运费配置'
      }, { status: 400 });
    }

    // 构建查询条件
    const conditions: string[] = [];
    const params: any[] = [];

    // Hub筛选
    if (hubName) {
      conditions.push('hub_name = ?');
      params.push(hubName);
    }

    // 日期范围筛选
    if (startDate) {
      conditions.push('submit_date >= ?');
      params.push(startDate);
    }
    if (endDate) {
      conditions.push('submit_date <= ?');
      params.push(endDate);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // 获取所有符合条件的司机列表
    const driversQuery = `
      SELECT DISTINCT wechat_openid, submit_date, hub_name
      FROM check_records
      ${whereClause}
      ORDER BY submit_date, wechat_openid
    `;

    const driverDates = db.prepare(driversQuery).all(...params) as Array<{
      wechat_openid: string;
      submit_date: string;
      hub_name: string;
    }>;

    console.log(`找到 ${driverDates.length} 个司机-日期组合`);

    const allCalculations: any[] = [];

    // 为每个司机-日期组合计算运费
    for (const { wechat_openid: driverId, submit_date: date, hub_name } of driverDates) {
      // 获取司机姓名（从drivers表获取真实姓名）
      const driverQuery = `
        SELECT driver_name
        FROM drivers
        WHERE wechat_openid = ?
        LIMIT 1
      `;
      const driverInfo = db.prepare(driverQuery).get(driverId) as { driver_name: string } | undefined;
      const driverName = driverInfo?.driver_name || '';

      // 获取Hub信息
      const hubQuery = `
        SELECT DISTINCT
          hub_address,
          hub_longitude,
          hub_latitude
        FROM check_records
        WHERE wechat_openid = ?
          AND submit_date = ?
          AND hub_address IS NOT NULL
          AND hub_address != ''
        LIMIT 1
      `;

      const hubResult = db.prepare(hubQuery).get(driverId, date) as {
        hub_address: string;
        hub_longitude: number;
        hub_latitude: number;
      } | undefined;

      if (!hubResult) {
        continue;
      }

      const hubAddress = hubResult.hub_address;
      const hubLongitude = hubResult.hub_longitude;
      const hubLatitude = hubResult.hub_latitude;

      // 查询该司机当天的所有打卡记录，按时间排序
      const recordsQuery = `
        SELECT
          id,
          delivery_address,
          receiver_name,
          order_no,
          longitude,
          latitude,
          submit_time,
          photo_url
        FROM check_records
        WHERE wechat_openid = ?
          AND submit_date = ?
          AND delivery_address IS NOT NULL
          AND delivery_address != ''
        ORDER BY submit_time ASC
      `;

      const records = db.prepare(recordsQuery).all(driverId, date) as Array<{
        id: number;
        delivery_address: string;
        receiver_name: string | null;
        order_no: string | null;
        longitude: number;
        latitude: number;
        submit_time: string;
        photo_url: string | null;
      }>;

      if (records.length === 0) {
        continue;
      }

      // 按地址聚合，合并同一地点的多个订单和照片
      interface AggregatedPoint {
        address: string;
        receiver_names: string[];
        order_nos: string[];
        photo_urls: string[];
        longitude: number;
        latitude: number;
        submit_time: string;
        record_count: number;
      }

      const addressMap = new Map<string, AggregatedPoint>();

      records.forEach(record => {
        const key = record.delivery_address;

        if (!addressMap.has(key)) {
          addressMap.set(key, {
            address: record.delivery_address,
            receiver_names: [],
            order_nos: [],
            photo_urls: [],
            longitude: record.longitude,
            latitude: record.latitude,
            submit_time: record.submit_time,
            record_count: 0
          });
        }

        const point = addressMap.get(key)!;
        point.record_count++;

        // 聚合收货方名称
        if (record.receiver_name && !point.receiver_names.includes(record.receiver_name)) {
          point.receiver_names.push(record.receiver_name);
        }

        // 聚合订单号
        if (record.order_no && !point.order_nos.includes(record.order_no)) {
          point.order_nos.push(record.order_no);
        }

        // 聚合照片URL
        if (record.photo_url) {
          const photos = record.photo_url.split(',').map(p => p.trim()).filter(p => p);
          photos.forEach(photo => {
            if (!point.photo_urls.includes(photo)) {
              point.photo_urls.push(photo);
            }
          });
        }

        // 保持最早的提交时间
        if (record.submit_time < point.submit_time) {
          point.submit_time = record.submit_time;
        }
      });

      // 转换为数组并按时间排序
      const deliveryPoints = Array.from(addressMap.values()).sort((a, b) =>
        a.submit_time.localeCompare(b.submit_time)
      );

      // 构建包含Hub地址的分段并计算运费
      let segmentOrder = 1;

      // 第一段：从Hub到第一个配送点
      if (deliveryPoints.length > 0) {
        const firstPoint = deliveryPoints[0];

        // 从route_segments表获取距离（使用坐标匹配）
        const distanceQuery = `
          SELECT distance_km
          FROM route_segments
          WHERE driver_id = ?
            AND route_date = ?
            AND ROUND(start_longitude, 6) = ROUND(?, 6)
            AND ROUND(start_latitude, 6) = ROUND(?, 6)
            AND ROUND(end_longitude, 6) = ROUND(?, 6)
            AND ROUND(end_latitude, 6) = ROUND(?, 6)
          LIMIT 1
        `;

        const distanceResult = db.prepare(distanceQuery).get(
          driverId,
          date,
          hubLongitude,
          hubLatitude,
          firstPoint.longitude,
          firstPoint.latitude
        ) as { distance_km: number } | undefined;

        const distanceKm = distanceResult?.distance_km || 0;

        // 计算运费
        const fuelCost = distanceKm * config.fuel_rate;
        // 如果距离为0(没有油费),则过路费也应该为0
        const actualTollFee = fuelCost > 0 ? config.toll_fee : 0;
        const totalFee = config.base_fee + fuelCost + actualTollFee + config.driver_wage;

        allCalculations.push({
          driver_id: driverId,
          driver_name: driverName,
          calculation_date: date,
          segment_order: segmentOrder++,
          start_location: hubAddress,
          end_location: firstPoint.address,
          distance_km: Math.round(distanceKm * 100) / 100,
          base_fee: config.base_fee,
          fuel_cost: Math.round(fuelCost * 100) / 100,
          toll_fee: actualTollFee,
          driver_wage: config.driver_wage,
          total_fee: Math.round(totalFee * 100) / 100,
          config_id: config.id
        });
      }

      // 中间段：各配送点之间的路线
      for (let i = 1; i < deliveryPoints.length; i++) {
        const currentPoint = deliveryPoints[i];
        const prevPoint = deliveryPoints[i - 1];

        // 从route_segments表获取距离（使用坐标匹配）
        const distanceQuery = `
          SELECT distance_km
          FROM route_segments
          WHERE driver_id = ?
            AND route_date = ?
            AND ROUND(start_longitude, 6) = ROUND(?, 6)
            AND ROUND(start_latitude, 6) = ROUND(?, 6)
            AND ROUND(end_longitude, 6) = ROUND(?, 6)
            AND ROUND(end_latitude, 6) = ROUND(?, 6)
          LIMIT 1
        `;

        const distanceResult = db.prepare(distanceQuery).get(
          driverId,
          date,
          prevPoint.longitude,
          prevPoint.latitude,
          currentPoint.longitude,
          currentPoint.latitude
        ) as { distance_km: number } | undefined;

        const distanceKm = distanceResult?.distance_km || 0;

        // 计算运费
        const fuelCost = distanceKm * config.fuel_rate;
        // 如果距离为0(没有油费),则过路费也应该为0
        const actualTollFee = fuelCost > 0 ? config.toll_fee : 0;
        const totalFee = config.base_fee + fuelCost + actualTollFee + config.driver_wage;

        allCalculations.push({
          driver_id: driverId,
          driver_name: driverName,
          calculation_date: date,
          segment_order: segmentOrder++,
          start_location: prevPoint.address,
          end_location: currentPoint.address,
          distance_km: Math.round(distanceKm * 100) / 100,
          base_fee: config.base_fee,
          fuel_cost: Math.round(fuelCost * 100) / 100,
          toll_fee: actualTollFee,
          driver_wage: config.driver_wage,
          total_fee: Math.round(totalFee * 100) / 100,
          config_id: config.id
        });
      }

      // 最后一段：从最后一个配送点回到Hub
      if (deliveryPoints.length > 0) {
        const lastPoint = deliveryPoints[deliveryPoints.length - 1];

        // 从route_segments表获取距离（使用坐标匹配）
        const distanceQuery = `
          SELECT distance_km
          FROM route_segments
          WHERE driver_id = ?
            AND route_date = ?
            AND ROUND(start_longitude, 6) = ROUND(?, 6)
            AND ROUND(start_latitude, 6) = ROUND(?, 6)
            AND ROUND(end_longitude, 6) = ROUND(?, 6)
            AND ROUND(end_latitude, 6) = ROUND(?, 6)
          LIMIT 1
        `;

        const distanceResult = db.prepare(distanceQuery).get(
          driverId,
          date,
          lastPoint.longitude,
          lastPoint.latitude,
          hubLongitude,
          hubLatitude
        ) as { distance_km: number } | undefined;

        const distanceKm = distanceResult?.distance_km || 0;

        // 计算运费
        const fuelCost = distanceKm * config.fuel_rate;
        // 如果距离为0(没有油费),则过路费也应该为0
        const actualTollFee = fuelCost > 0 ? config.toll_fee : 0;
        const totalFee = config.base_fee + fuelCost + actualTollFee + config.driver_wage;

        allCalculations.push({
          driver_id: driverId,
          driver_name: driverName,
          calculation_date: date,
          segment_order: segmentOrder++,
          start_location: lastPoint.address,
          end_location: hubAddress,
          distance_km: Math.round(distanceKm * 100) / 100,
          base_fee: config.base_fee,
          fuel_cost: Math.round(fuelCost * 100) / 100,
          toll_fee: actualTollFee,
          driver_wage: config.driver_wage,
          total_fee: Math.round(totalFee * 100) / 100,
          config_id: config.id
        });
      }
    }

    console.log(`总共计算了 ${allCalculations.length} 个分段的运费`);

    return NextResponse.json({
      success: true,
      data: {
        calculations: allCalculations
      }
    });

  } catch (error) {
    console.error('获取计算结果失败:', error);
    return NextResponse.json({
      success: false,
      error: '获取计算结果失败: ' + (error as Error).message
    }, { status: 500 });
  }
}