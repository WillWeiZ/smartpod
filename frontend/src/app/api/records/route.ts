import { NextRequest, NextResponse } from 'next/server';
import { DatabaseService } from '@/services/database';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;

    // 解析查询参数
    const filters: any = {};
    const pagination: any = {
      page: parseInt(searchParams.get('page') || '1'),
      pageSize: parseInt(searchParams.get('page_size') || '50'),
    };

    // 筛选条件
    if (searchParams.get('driver_id')) {
      filters.driverId = searchParams.get('driver_id');
    }
    if (searchParams.get('date')) {
      filters.startDate = searchParams.get('date');
      filters.endDate = searchParams.get('date');
    }
    if (searchParams.get('start_date')) {
      filters.startDate = searchParams.get('start_date');
    }
    if (searchParams.get('end_date')) {
      filters.endDate = searchParams.get('end_date');
    }
    if (searchParams.get('branch_name')) {
      filters.branchName = searchParams.get('branch_name');
    }
    if (searchParams.get('input_method')) {
      filters.inputMethod = searchParams.get('input_method');
    }

    // 排序
    if (searchParams.get('sort_by')) {
      pagination.sortBy = searchParams.get('sort_by');
      pagination.sortOrder = searchParams.get('sort_order') || 'desc';
    }

    // 获取记录
    const result = DatabaseService.getCheckRecords(filters, pagination);

    return NextResponse.json({
      success: true,
      data: {
        records: result.records,
        total: result.total,
        page: pagination.page,
        pageSize: pagination.pageSize,
        totalPages: Math.ceil(result.total / pagination.pageSize)
      }
    });

  } catch (error) {
    console.error('获取打卡记录失败:', error);
    return NextResponse.json({
      success: false,
      error: '获取打卡记录失败'
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { driver_id, date } = body;

    if (!driver_id || !date) {
      return NextResponse.json({
        success: false,
        error: '缺少必填参数: driver_id 和 date'
      }, { status: 400 });
    }

    // 获取指定司机和日期的记录
    const records = DatabaseService.getRecordsByDriverAndDate(driver_id, date);

    // 按时间排序
    const sortedRecords = records.sort((a, b) => {
      const timeA = new Date(a.submit_time || '').getTime();
      const timeB = new Date(b.submit_time || '').getTime();
      return timeA - timeB;
    });

    // 统计信息
    const stats = {
      total_records: records.length,
      valid_gps_records: records.filter(r => r.longitude && r.latitude).length,
      unique_locations: new Set(records.map(r => r.delivery_address).filter(Boolean)).size,
      date_range: {
        start: records.length > 0 ? records[0].submit_time : null,
        end: records.length > 0 ? records[records.length - 1].submit_time : null
      }
    };

    return NextResponse.json({
      success: true,
      data: {
        records: sortedRecords,
        stats
      }
    });

  } catch (error) {
    console.error('查询司机记录失败:', error);
    return NextResponse.json({
      success: false,
      error: '查询司机记录失败'
    }, { status: 500 });
  }
}