import { NextRequest, NextResponse } from 'next/server';

// 高德地图路径规划API配置
const AMAP_API_CONFIG = {
  key: process.env.NEXT_PUBLIC_AMAP_API_KEY || '',
  secret: process.env.AMAP_SECRET_KEY || '',
  baseUrl: 'https://restapi.amap.com/v5/direction/driving'
};

interface RouteParams {
  origin: string; // 起点坐标 "lng,lat"
  destination: string; // 终点坐标 "lng,lat"
  waypoints?: string; // 途经点坐标，多个用;分隔
  strategy?: number; // 路径策略：0-速度优先，1-费用优先，2-距离优先
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { origin, destination, waypoints, strategy = 0 } = body as RouteParams;

    if (!origin || !destination) {
      return NextResponse.json({
        success: false,
        error: '缺少起点或终点坐标'
      }, { status: 400 });
    }

    if (!AMAP_API_CONFIG.key) {
      return NextResponse.json({
        success: false,
        error: '高德地图API密钥未配置'
      }, { status: 500 });
    }

    // 构建请求参数
    const params = new URLSearchParams({
      key: AMAP_API_CONFIG.key,
      origin,
      destination,
      strategy: strategy.toString(),
      output: 'json',
      extensions: 'all'
    });

    if (waypoints) {
      params.append('waypoints', waypoints);
    }

    // 调用高德地图API
    const response = await fetch(`${AMAP_API_CONFIG.baseUrl}?${params.toString()}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    const result = await response.json();

    if (result.status === '1' && result.route && result.route.paths?.length > 0) {
      const path = result.route.paths[0];

      // 提取路径信息
      const routeData = {
        distance: parseInt(path.distance), // 距离（米）
        duration: parseInt(path.duration), // 时长（秒）
        tolls: parseInt(path.tolls || 0), // 过路费（元）
        toll_distance: parseInt(path.toll_distance || 0), // 收费路段距离（米）
        steps: path.steps?.map((step: any) => ({
          instruction: step.instruction,
          distance: parseInt(step.distance),
          duration: parseInt(step.duration),
          polyline: step.polyline,
          road: step.road || '未知道路'
        })) || [],
        polyline: path.polyline // 完整路径坐标串
      };

      return NextResponse.json({
        success: true,
        data: routeData
      });
    } else {
      return NextResponse.json({
        success: false,
        error: result.info || '路径规划失败',
        details: result
      }, { status: 400 });
    }

  } catch (error) {
    console.error('路径规划API调用失败:', error);
    return NextResponse.json({
      success: false,
      error: '路径规划服务异常'
    }, { status: 500 });
  }
}

// 批量路径规划
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { points, strategy = 0 } = body;

    if (!Array.isArray(points) || points.length < 2) {
      return NextResponse.json({
        success: false,
        error: '至少需要2个GPS点进行路径规划'
      }, { status: 400 });
    }

    const routes = [];
    let totalDistance = 0;
    let totalDuration = 0;
    let totalTolls = 0;

    // 逐段计算路径
    for (let i = 0; i < points.length - 1; i++) {
      const origin = `${points[i].lng},${points[i].lat}`;
      const destination = `${points[i + 1].lng},${points[i + 1].lat}`;

      try {
        // 调用单段路径规划
        const routeResponse = await fetch(`${request.nextUrl.origin}/api/amap/route`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            origin,
            destination,
            strategy
          })
        });

        const routeResult = await routeResponse.json();

        if (routeResult.success) {
          const route = {
            segment: i + 1,
            origin: points[i],
            destination: points[i + 1],
            ...routeResult.data
          };

          routes.push(route);
          totalDistance += route.distance;
          totalDuration += route.duration;
          totalTolls += route.tolls;
        } else {
          // 如果路径规划失败，使用直线距离作为备选
          const distance = calculateStraightDistance(
            points[i].lat, points[i].lng,
            points[i + 1].lat, points[i + 1].lng
          );

          routes.push({
            segment: i + 1,
            origin: points[i],
            destination: points[i + 1],
            distance: Math.round(distance * 1000), // 转换为米
            duration: Math.round(distance * 60), // 估算时长（假设1km/min）
            tolls: 0,
            steps: [],
            polyline: '',
            fallback: true // 标记为备选方案
          });

          totalDistance += Math.round(distance * 1000);
          totalDuration += Math.round(distance * 60);
        }
      } catch (segmentError) {
        console.error(`路径规划失败 (段${i + 1}):`, segmentError);
        // 继续处理下一段
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        routes,
        summary: {
          total_distance: totalDistance,
          total_duration: totalDuration,
          total_tolls: totalTolls,
          segments_count: routes.length,
          fallback_count: routes.filter(r => r.fallback).length
        }
      }
    });

  } catch (error) {
    console.error('批量路径规划失败:', error);
    return NextResponse.json({
      success: false,
      error: '批量路径规划服务异常'
    }, { status: 500 });
  }
}

// 计算两点间直线距离（Haversine公式）
function calculateStraightDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // 地球半径（公里）
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}