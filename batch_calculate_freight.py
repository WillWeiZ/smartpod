#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
批量计算运费脚本
调用高德地图API获取真实路径距离
"""

import sqlite3
import requests
import time
import os
from datetime import datetime

# 配置
DATABASE_PATH = 'database/smartpod.db'
AMAP_API_KEY = os.getenv('AMAP_API_KEY', '')  # 从环境变量获取高德API密钥
AMAP_API_URL = 'https://restapi.amap.com/v3/direction/driving'

def get_route_distance(origin_lon, origin_lat, dest_lon, dest_lat):
    """
    调用高德地图API获取路径距离和过路费
    返回: (distance_meters, toll_fee)
    """
    if not AMAP_API_KEY:
        print("警告: 未设置AMAP_API_KEY环境变量")
        return None, None

    try:
        params = {
            'key': AMAP_API_KEY,
            'origin': f'{origin_lon},{origin_lat}',
            'destination': f'{dest_lon},{dest_lat}',
            'strategy': 1,  # 费用优先
            'extensions': 'all'
        }

        response = requests.get(AMAP_API_URL, params=params, timeout=10)
        data = response.json()

        if data.get('status') == '1' and data.get('route'):
            paths = data['route'].get('paths', [])
            if paths:
                distance = int(paths[0].get('distance', 0))  # 米
                tolls = int(paths[0].get('tolls', 0))  # 元
                return distance, tolls

        print(f"API调用失败: {data.get('info', 'Unknown error')}")
        return None, None

    except Exception as e:
        print(f"API请求异常: {e}")
        return None, None

def calculate_freight():
    """批量计算运费"""
    conn = sqlite3.connect(DATABASE_PATH)
    cursor = conn.cursor()

    # 获取运费配置
    cursor.execute('SELECT id, base_fee, fuel_rate, toll_fee, driver_wage FROM freight_config WHERE is_active = 1 LIMIT 1')
    config = cursor.fetchone()

    if not config:
        print("错误: 未找到有效的运费配置")
        return

    config_id, base_fee, fuel_rate, toll_fee_default, driver_wage = config
    print(f"运费配置: 基础费={base_fee}, 油费费率={fuel_rate}, 过路费={toll_fee_default}, 司机工资={driver_wage}")

    # 获取所有打卡记录，按司机和日期分组
    cursor.execute('''
        SELECT id, wechat_openid, submit_date, submit_time,
               longitude, latitude, delivery_address
        FROM check_records
        WHERE longitude IS NOT NULL AND latitude IS NOT NULL
        ORDER BY wechat_openid, submit_date, submit_time
    ''')

    records = cursor.fetchall()
    print(f"共找到 {len(records)} 条打卡记录")

    # 按司机和日期分组
    groups = {}
    for record in records:
        driver_id = record[1]
        submit_date = record[2]
        key = (driver_id, submit_date)

        if key not in groups:
            groups[key] = []
        groups[key].append(record)

    print(f"共 {len(groups)} 个司机-日期组合")

    # 计算每组的运费
    calculations = []
    total_segments = 0
    api_calls = 0

    for (driver_id, submit_date), day_records in groups.items():
        if len(day_records) < 2:
            continue

        print(f"\n处理司机 {driver_id[-6:]} 日期 {submit_date}, 共 {len(day_records)} 条记录")

        # 计算每个分段
        for i in range(len(day_records) - 1):
            start_record = day_records[i]
            end_record = day_records[i + 1]

            # 调用高德API
            distance_m, tolls = get_route_distance(
                start_record[4], start_record[5],  # 起点经纬度
                end_record[4], end_record[5]       # 终点经纬度
            )

            api_calls += 1

            if distance_m is None:
                print(f"  分段 {i+1}: API调用失败，跳过")
                continue

            distance_km = distance_m / 1000.0
            toll_fee = tolls if tolls else toll_fee_default

            # 计算运费
            fuel_cost = distance_km * fuel_rate
            total_fee = base_fee + fuel_cost + toll_fee + driver_wage

            calculation = (
                start_record[0],  # check_record_id
                driver_id,
                submit_date,
                i + 1,  # segment_order
                start_record[6] or '未知地址',  # start_location
                end_record[6] or '未知地址',    # end_location
                round(distance_km, 2),
                base_fee,
                round(fuel_cost, 2),
                toll_fee,
                driver_wage,
                round(total_fee, 2),
                config_id,
                datetime.now().strftime('%Y-%m-%d %H:%M:%S')
            )

            calculations.append(calculation)
            total_segments += 1

            print(f"  分段 {i+1}: {distance_km:.2f}km, 费用 ¥{total_fee:.2f}")

            # API限流，每秒最多5次
            if api_calls % 5 == 0:
                time.sleep(1)

    # 保存到数据库
    if calculations:
        cursor.executemany('''
            INSERT INTO freight_calculations (
                check_record_id, driver_id, calculation_date, segment_order,
                start_location, end_location, distance_km,
                base_fee, fuel_cost, toll_fee, driver_wage, total_fee,
                config_id, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', calculations)

        conn.commit()
        print(f"\n✅ 成功保存 {len(calculations)} 条运费计算记录")
        print(f"📊 API调用次数: {api_calls}")
    else:
        print("\n⚠️ 没有生成任何运费计算记录")

    conn.close()

if __name__ == '__main__':
    print("开始批量计算运费...")
    print(f"数据库: {DATABASE_PATH}")
    calculate_freight()
    print("\n计算完成！")