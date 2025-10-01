import { NextRequest, NextResponse } from 'next/server';

interface DriverRouteData {
  driverId: string;
  date: string;
  points: Array<{
    longitude: number;
    latitude: number;
    address?: string;
    submit_time?: string;
  }>;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { driverRoutes } = body as { driverRoutes: DriverRouteData[] };

    if (!Array.isArray(driverRoutes) || driverRoutes.length === 0) {
      return NextResponse.json({
        success: false,
        error: '缺少司机路线数据'
      }, { status: 400 });
    }

    const results = [];
    let successCount = 0;
    let errorCount = 0;

    // 处理每个司机的路线
    for (const driverRoute of driverRoutes) {
      try {
        const { driverId, date, points } = driverRoute;

        if (points.length < 2) {
          console.log(`司机 ${driverId} 在 ${date} 的GPS点不足，跳过`);
          continue;
        }

        // 调用批量路径规划API
        const routeResponse = await fetch(`${request.nextUrl.origin}/api/amap/route`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            points: points.map(p => ({
              lng: p.longitude,
              lat: p.latitude
            })),
            strategy: 2 // 距离优先
          })
        });

        const routeResult = await routeResponse.json();

        if (routeResult.success) {
          // 保存路径分段到数据库
          const db = require('@/lib/database').getDatabase();

          // 先删除该司机当天的旧路径数据
          const deleteQuery = `
            DELETE FROM route_segments
            WHERE driver_id = ? AND route_date = ?
          `;
          db.prepare(deleteQuery).run(driverId, date);

          // 插入新的路径分段
          const insertQuery = `
            INSERT INTO route_segments (
              driver_id, route_date, segment_order,
              start_time, end_time, start_longitude, start_latitude,
              end_longitude, end_latitude, start_address, end_address,
              distance_meters, distance_km, duration_minutes, amap_route_data
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `;

          const insertStmt = db.prepare(insertQuery);

          routeResult.data.routes.forEach((route: any, index: number) => {
            const startPoint = points[index];
            const endPoint = points[index + 1];

            insertStmt.run(
              driverId,
              date,
              index + 1,
              startPoint.submit_time || null,
              endPoint.submit_time || null,
              startPoint.longitude,
              startPoint.latitude,
              endPoint.longitude,
              endPoint.latitude,
              startPoint.address || null,
              endPoint.address || null,
              route.distance,
              Math.round(route.distance / 1000 * 100) / 100, // 转换为公里
              Math.round(route.duration / 60), // 转换为分钟
              JSON.stringify(route)
            );
          });

          successCount++;
          results.push({
            driverId,
            date,
            success: true,
            segments: routeResult.data.routes.length,
            totalDistance: routeResult.data.summary.total_distance,
            message: `成功计算 ${routeResult.data.routes.length} 个路径分段`
          });

          console.log(`司机 ${driverId} 在 ${date} 的路径计算完成，共 ${routeResult.data.routes.length} 段`);
        } else {
          errorCount++;
          results.push({
            driverId,
            date,
            success: false,
            error: routeResult.error,
            message: '路径规划失败'
          });
          console.error(`司机 ${driverId} 在 ${date} 的路径规划失败:`, routeResult.error);
        }

        // 添加延迟避免API限频
        await new Promise(resolve => setTimeout(resolve, 1000));

      } catch (driverError) {
        errorCount++;
        results.push({
          driverId: driverRoute.driverId,
          date: driverRoute.date,
          success: false,
          error: driverError instanceof Error ? driverError.message : '未知错误',
          message: '处理司机路线时出错'
        });
        console.error(`处理司机 ${driverRoute.driverId} 路线时出错:`, driverError);
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        results,
        summary: {
          total_drivers: driverRoutes.length,
          success_count: successCount,
          error_count: errorCount,
          success_rate: Math.round((successCount / driverRoutes.length) * 100)
        }
      }
    });

  } catch (error) {
    console.error('批量路径计算失败:', error);
    return NextResponse.json({
      success: false,
      error: '批量路径计算服务异常'
    }, { status: 500 });
  }
}

// 获取需要计算路径的司机数据
export async function GET(request: NextRequest) {
  try {
    const db = require('@/lib/database').getDatabase();

    // 查询所有有GPS记录的司机和日期组合
    const query = `
      SELECT DISTINCT
        wechat_openid as driver_id,
        submit_date as date,
        COUNT(*) as point_count
      FROM check_records
      WHERE longitude IS NOT NULL
        AND latitude IS NOT NULL
        AND submit_date IS NOT NULL
      GROUP BY wechat_openid, submit_date
      HAVING point_count >= 2
      ORDER BY submit_date, wechat_openid
    `;

    const drivers = db.prepare(query).all() as Array<{
      driver_id: string;
      date: string;
      point_count: number;
    }>;

    // 获取每个司机的GPS点详细信息
    const driverRoutes = [];

    for (const driver of drivers) {
      const pointsQuery = `
        SELECT
          longitude,
          latitude,
          delivery_address as address,
          submit_time
        FROM check_records
        WHERE wechat_openid = ?
          AND submit_date = ?
          AND longitude IS NOT NULL
          AND latitude IS NOT NULL
        ORDER BY submit_time ASC
      `;

      const points = db.prepare(pointsQuery).all(driver.driver_id, driver.date) as Array<{
        longitude: number;
        latitude: number;
        address?: string;
        submit_time?: string;
      }>;

      driverRoutes.push({
        driverId: driver.driver_id,
        date: driver.date,
        points
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        driverRoutes,
        summary: {
          total_drivers: driverRoutes.length,
          total_points: driverRoutes.reduce((sum, route) => sum + route.points.length, 0),
          date_range: drivers.length > 0 ? {
            min: drivers[0].date,
            max: drivers[drivers.length - 1].date
          } : null
        }
      }
    });

  } catch (error) {
    console.error('获取司机路线数据失败:', error);
    return NextResponse.json({
      success: false,
      error: '获取司机路线数据失败'
    }, { status: 500 });
  }
}