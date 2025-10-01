import { NextRequest, NextResponse } from 'next/server';
import { DatabaseService } from '@/services/database';

export async function GET() {
  try {
    const activeConfig = DatabaseService.getActiveFreightConfig();

    return NextResponse.json({
      success: true,
      data: activeConfig
    });
  } catch (error) {
    console.error('获取运费配置失败:', error);
    return NextResponse.json({
      success: false,
      error: '获取运费配置失败'
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { config_name, base_fee, fuel_rate, toll_fee, driver_wage, is_active } = body;

    // 验证必填字段
    if (!config_name || base_fee === undefined || fuel_rate === undefined ||
        toll_fee === undefined || driver_wage === undefined) {
      return NextResponse.json({
        success: false,
        error: '缺少必填字段'
      }, { status: 400 });
    }

    // 如果设置为激活状态，先将其他配置设为非激活
    if (is_active) {
      const db = require('@/lib/database').getDatabase();
      db.prepare('UPDATE freight_config SET is_active = 0 WHERE is_active = 1').run();
    }

    // 创建新配置
    const configId = DatabaseService.createFreightConfig({
      config_name,
      base_fee: Number(base_fee),
      fuel_rate: Number(fuel_rate),
      toll_fee: Number(toll_fee),
      driver_wage: Number(driver_wage),
      is_active: Boolean(is_active)
    });

    return NextResponse.json({
      success: true,
      data: { id: configId }
    });
  } catch (error) {
    console.error('保存运费配置失败:', error);
    return NextResponse.json({
      success: false,
      error: '保存运费配置失败'
    }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, ...updateData } = body;

    if (!id) {
      return NextResponse.json({
        success: false,
        error: '缺少配置ID'
      }, { status: 400 });
    }

    // 如果设置为激活状态，先将其他配置设为非激活
    if (updateData.is_active) {
      const db = require('@/lib/database').getDatabase();
      db.prepare('UPDATE freight_config SET is_active = 0 WHERE is_active = 1 AND id != ?').run(id);
    }

    const success = DatabaseService.updateFreightConfig(id, updateData);

    if (success) {
      return NextResponse.json({
        success: true,
        data: { id }
      });
    } else {
      return NextResponse.json({
        success: false,
        error: '更新失败'
      }, { status: 404 });
    }
  } catch (error) {
    console.error('更新运费配置失败:', error);
    return NextResponse.json({
      success: false,
      error: '更新运费配置失败'
    }, { status: 500 });
  }
}