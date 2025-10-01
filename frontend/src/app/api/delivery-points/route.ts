import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const driverId = searchParams.get('driverId');
    const date = searchParams.get('date');

    if (!driverId || !date) {
      return NextResponse.json({
        success: false,
        error: '缺少必要参数: driverId 和 date'
      }, { status: 400 });
    }

    const db = require('@/lib/database').getDatabase();

    // 获取司机的Hub地址信息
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
      return NextResponse.json({
        success: true,
        data: []
      });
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
      return NextResponse.json({
        success: true,
        data: []
      });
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

    // 构建包含Hub地址的分段
    interface SegmentWithDistance {
      segment_order: number;
      start_address: string | null;
      end_address: string;
      receiver_names: string;
      order_nos: string;
      distance_km: number;
      submit_time: string;
      photo_urls: string;
      start_location: string;
      end_location: string;
    }

    const segments: SegmentWithDistance[] = [];

    // 第一段：从Hub到第一个配送点
    if (deliveryPoints.length > 0) {
      const firstPoint = deliveryPoints[0];

      // 计算从Hub到第一个点的距离
      let distanceKm = 0;
      const distanceQuery1 = `
        SELECT distance_km
        FROM freight_calculations
        WHERE driver_id = ?
          AND calculation_date = ?
          AND start_location = ?
          AND end_location = ?
        LIMIT 1
      `;

      const startLoc1 = `${hubLongitude},${hubLatitude}`;
      const endLoc1 = `${firstPoint.longitude},${firstPoint.latitude}`;

      const distanceResult1 = db.prepare(distanceQuery1).get(
        driverId,
        date,
        startLoc1,
        endLoc1
      ) as { distance_km: number } | undefined;

      if (distanceResult1) {
        distanceKm = distanceResult1.distance_km;
      }

      segments.push({
        segment_order: 1,
        start_address: hubAddress,
        end_address: firstPoint.address,
        receiver_names: firstPoint.receiver_names.join(', '),
        order_nos: firstPoint.order_nos.join(', '),
        distance_km: distanceKm,
        submit_time: firstPoint.submit_time,
        photo_urls: firstPoint.photo_urls.join(','),
        start_location: startLoc1,
        end_location: endLoc1
      });
    }

    // 中间段：各配送点之间的路线
    for (let i = 1; i < deliveryPoints.length; i++) {
      const currentPoint = deliveryPoints[i];
      const prevPoint = deliveryPoints[i - 1];

      // 计算距离
      let distanceKm = 0;
      const distanceQuery = `
        SELECT distance_km
        FROM freight_calculations
        WHERE driver_id = ?
          AND calculation_date = ?
          AND start_location = ?
          AND end_location = ?
        LIMIT 1
      `;

      const startLoc = `${prevPoint.longitude},${prevPoint.latitude}`;
      const endLoc = `${currentPoint.longitude},${currentPoint.latitude}`;

      const distanceResult = db.prepare(distanceQuery).get(
        driverId,
        date,
        startLoc,
        endLoc
      ) as { distance_km: number } | undefined;

      if (distanceResult) {
        distanceKm = distanceResult.distance_km;
      }

      segments.push({
        segment_order: i + 1,
        start_address: prevPoint.address,
        end_address: currentPoint.address,
        receiver_names: currentPoint.receiver_names.join(', '),
        order_nos: currentPoint.order_nos.join(', '),
        distance_km: distanceKm,
        submit_time: currentPoint.submit_time,
        photo_urls: currentPoint.photo_urls.join(','),
        start_location: startLoc,
        end_location: endLoc
      });
    }

    // 最后一段：从最后一个配送点回到Hub
    if (deliveryPoints.length > 0) {
      const lastPoint = deliveryPoints[deliveryPoints.length - 1];

      // 计算从最后一个点回到Hub的距离
      let distanceKm = 0;
      const distanceQuery2 = `
        SELECT distance_km
        FROM freight_calculations
        WHERE driver_id = ?
          AND calculation_date = ?
          AND start_location = ?
          AND end_location = ?
        LIMIT 1
      `;

      const startLoc2 = `${lastPoint.longitude},${lastPoint.latitude}`;
      const endLoc2 = `${hubLongitude},${hubLatitude}`;

      const distanceResult2 = db.prepare(distanceQuery2).get(
        driverId,
        date,
        startLoc2,
        endLoc2
      ) as { distance_km: number } | undefined;

      if (distanceResult2) {
        distanceKm = distanceResult2.distance_km;
      }

      segments.push({
        segment_order: deliveryPoints.length + 1,
        start_address: lastPoint.address,
        end_address: hubAddress,
        receiver_names: '',
        order_nos: '',
        distance_km: distanceKm,
        submit_time: '',
        photo_urls: '',
        start_location: startLoc2,
        end_location: endLoc2
      });
    }

    return NextResponse.json({
      success: true,
      data: segments
    });

  } catch (error) {
    console.error('获取送货点数据失败:', error);
    return NextResponse.json({
      success: false,
      error: '获取送货点数据失败'
    }, { status: 500 });
  }
}