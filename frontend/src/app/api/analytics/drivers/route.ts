import { NextRequest, NextResponse } from 'next/server';
import { DatabaseService } from '@/services/database';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const startDate = searchParams.get('start_date');
    const endDate = searchParams.get('end_date');

    // 获取司机统计数据
    const driverStats = DatabaseService.getDriverStatistics();

    // 如果指定了日期范围，可以进一步筛选（这里简化处理）
    let filteredStats = driverStats;

    if (startDate || endDate) {
      // 可以根据需要添加日期筛选逻辑
      // 这里为了演示，暂时返回所有数据
    }

    // 计算额外的统计信息
    const enrichedStats = filteredStats.map(stat => {
      const efficiency = stat.total_records / Math.max(stat.active_days, 1);
      const avgDistanceKm = (stat.avg_distance_meters || 0) / 1000;
      const totalDistanceKm = (stat.total_distance_meters || 0) / 1000;

      return {
        ...stat,
        efficiency: Math.round(efficiency * 100) / 100,
        avg_distance_km: Math.round(avgDistanceKm * 100) / 100,
        total_distance_km: Math.round(totalDistanceKm * 100) / 100
      };
    });

    // 按总记录数排序
    enrichedStats.sort((a, b) => b.total_records - a.total_records);

    // 计算汇总统计
    const summary = {
      total_drivers: enrichedStats.length,
      total_records: enrichedStats.reduce((sum, stat) => sum + stat.total_records, 0),
      total_distance_km: enrichedStats.reduce((sum, stat) => sum + stat.total_distance_km, 0),
      avg_records_per_driver: enrichedStats.length > 0
        ? Math.round(enrichedStats.reduce((sum, stat) => sum + stat.total_records, 0) / enrichedStats.length * 100) / 100
        : 0,
      most_active_driver: enrichedStats.length > 0 ? enrichedStats[0] : null,
      efficiency_stats: {
        max_efficiency: enrichedStats.length > 0 ? Math.max(...enrichedStats.map(s => s.efficiency)) : 0,
        min_efficiency: enrichedStats.length > 0 ? Math.min(...enrichedStats.map(s => s.efficiency)) : 0,
        avg_efficiency: enrichedStats.length > 0
          ? Math.round(enrichedStats.reduce((sum, s) => sum + s.efficiency, 0) / enrichedStats.length * 100) / 100
          : 0
      }
    };

    return NextResponse.json({
      success: true,
      data: enrichedStats,
      summary
    });

  } catch (error) {
    console.error('获取司机分析数据失败:', error);
    return NextResponse.json({
      success: false,
      error: '获取司机分析数据失败'
    }, { status: 500 });
  }
}