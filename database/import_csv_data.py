#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SmartPod CSV数据导入脚本
将打卡数据CSV文件导入到SQLite数据库中
"""

import csv
import sqlite3
import sys
from datetime import datetime
from typing import Dict, List, Optional
import os

def connect_db(db_path: str = "smartpod.db") -> sqlite3.Connection:
    """连接SQLite数据库"""
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row  # 允许按列名访问
    return conn

def parse_csv_row(row: Dict[str, str]) -> Dict[str, any]:
    """解析CSV行数据并转换为数据库字段格式"""

    def safe_float(value: str) -> Optional[float]:
        """安全转换为浮点数"""
        try:
            return float(value) if value and value.strip() else None
        except (ValueError, AttributeError):
            return None

    def safe_datetime(value: str) -> Optional[str]:
        """安全转换为日期时间格式"""
        try:
            if value and value.strip():
                # 尝试解析不同的日期时间格式
                formats = [
                    "%Y-%m-%d %H:%M:%S",
                    "%Y/%m/%d %H:%M:%S",
                    "%Y-%m-%d",
                    "%Y/%m/%d"
                ]
                for fmt in formats:
                    try:
                        dt = datetime.strptime(value.strip(), fmt)
                        return dt.strftime("%Y-%m-%d %H:%M:%S")
                    except ValueError:
                        continue
            return None
        except Exception:
            return None

    def safe_date(value: str) -> Optional[str]:
        """安全转换为日期格式"""
        try:
            if value and value.strip():
                formats = ["%Y-%m-%d", "%Y/%m/%d"]
                for fmt in formats:
                    try:
                        dt = datetime.strptime(value.strip(), fmt)
                        return dt.strftime("%Y-%m-%d")
                    except ValueError:
                        continue
            return None
        except Exception:
            return None

    # CSV字段映射到数据库字段
    parsed_data = {
        'order_no': row.get('订单号', '').strip(),
        'distributor_id': row.get('分销商ID', '').strip(),
        'dealer_name': row.get('经销商名称', '').strip(),
        'wechat_openid': row.get('微信open_id', '').strip(),
        'username': row.get('用户名称', '').strip(),
        'input_method': row.get('输入方式', '').strip(),
        'submit_time': safe_datetime(row.get('提交时间', '')),
        'longitude': safe_float(row.get('经度', '')),
        'latitude': safe_float(row.get('纬度', '')),
        'delivery_address': row.get('送货地址', '').strip(),
        'photo_url': row.get('照片', '').strip(),
        'ocr_order_no': row.get('OCR识别单号', '').strip(),
        'receiver_name': row.get('收货方名称', '').strip(),
        'receiver_code': row.get('收货方编码', '').strip(),
        'receiver_longitude': safe_float(row.get('经度.1', '')),
        'receiver_latitude': safe_float(row.get('纬度.1', '')),
        'distance_meters': safe_float(row.get('距离(米)', '')),
        'submit_date': safe_date(row.get('提交日期', '')),
        'hub_name': row.get('匹配Hub_Name', '').strip(),
        'hub_address': row.get('匹配Ship_to_Address', '').strip(),
        'hub_longitude': safe_float(row.get('匹配经度', '')),
        'hub_latitude': safe_float(row.get('匹配纬度', '')),
        'branch_name': row.get('匹配分公司名', '').strip()
    }

    return parsed_data

def import_csv_to_db(csv_file_path: str, db_path: str = "smartpod.db") -> None:
    """导入CSV数据到数据库"""

    if not os.path.exists(csv_file_path):
        print(f"错误：CSV文件不存在: {csv_file_path}")
        return

    conn = connect_db(db_path)
    cursor = conn.cursor()

    try:
        # 清空现有数据（可选）
        print("清空现有打卡记录数据...")
        cursor.execute("DELETE FROM check_records")

        print(f"开始导入CSV文件: {csv_file_path}")

        with open(csv_file_path, 'r', encoding='utf-8') as csvfile:
            # 直接使用DictReader，不使用Sniffer
            reader = csv.DictReader(csvfile)

            insert_sql = """
            INSERT INTO check_records (
                order_no, distributor_id, dealer_name, wechat_openid, username,
                input_method, submit_time, longitude, latitude, delivery_address,
                photo_url, ocr_order_no, receiver_name, receiver_code,
                receiver_longitude, receiver_latitude, distance_meters, submit_date,
                hub_name, hub_address, hub_longitude, hub_latitude, branch_name
            ) VALUES (
                ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
            )
            """

            successful_imports = 0
            failed_imports = 0

            # 调试：输出CSV标题行
            print(f"CSV标题行: {reader.fieldnames}")

            for row_num, row in enumerate(reader, start=2):  # 从第2行开始（第1行是标题）
                try:
                    # 调试：打印第一行数据
                    if row_num == 2:
                        print(f"第一行数据示例: {dict(row)}")

                    parsed_data = parse_csv_row(row)

                    # 检查必需字段
                    if not parsed_data['order_no']:
                        print(f"警告：第{row_num}行缺少订单号，跳过。行数据：{row.get('订单号', 'N/A')}")
                        failed_imports += 1
                        continue

                    cursor.execute(insert_sql, (
                        parsed_data['order_no'],
                        parsed_data['distributor_id'],
                        parsed_data['dealer_name'],
                        parsed_data['wechat_openid'],
                        parsed_data['username'],
                        parsed_data['input_method'],
                        parsed_data['submit_time'],
                        parsed_data['longitude'],
                        parsed_data['latitude'],
                        parsed_data['delivery_address'],
                        parsed_data['photo_url'],
                        parsed_data['ocr_order_no'],
                        parsed_data['receiver_name'],
                        parsed_data['receiver_code'],
                        parsed_data['receiver_longitude'],
                        parsed_data['receiver_latitude'],
                        parsed_data['distance_meters'],
                        parsed_data['submit_date'],
                        parsed_data['hub_name'],
                        parsed_data['hub_address'],
                        parsed_data['hub_longitude'],
                        parsed_data['hub_latitude'],
                        parsed_data['branch_name']
                    ))

                    successful_imports += 1

                    if successful_imports % 100 == 0:
                        print(f"已导入 {successful_imports} 条记录...")

                except Exception as e:
                    print(f"错误：第{row_num}行导入失败: {e}")
                    failed_imports += 1
                    continue

        # 提交事务
        conn.commit()

        # 导入司机信息
        print("正在提取并导入司机信息...")
        extract_drivers_sql = """
        INSERT OR IGNORE INTO drivers (driver_id, driver_name, wechat_openid)
        SELECT DISTINCT
            wechat_openid as driver_id,
            username as driver_name,
            wechat_openid
        FROM check_records
        WHERE wechat_openid IS NOT NULL AND wechat_openid != ''
        """
        cursor.execute(extract_drivers_sql)
        drivers_count = cursor.rowcount

        conn.commit()

        print(f"\n=== 导入完成 ===")
        print(f"成功导入打卡记录: {successful_imports} 条")
        print(f"失败记录: {failed_imports} 条")
        print(f"提取司机信息: {drivers_count} 条")

        # 显示统计信息
        cursor.execute("SELECT COUNT(*) FROM check_records")
        total_records = cursor.fetchone()[0]

        cursor.execute("SELECT COUNT(*) FROM drivers")
        total_drivers = cursor.fetchone()[0]

        cursor.execute("SELECT MIN(submit_date), MAX(submit_date) FROM check_records WHERE submit_date IS NOT NULL")
        date_range = cursor.fetchone()

        print(f"\n=== 数据库统计 ===")
        print(f"打卡记录总数: {total_records}")
        print(f"司机总数: {total_drivers}")
        if date_range[0] and date_range[1]:
            print(f"数据日期范围: {date_range[0]} 到 {date_range[1]}")

    except Exception as e:
        print(f"导入过程中发生错误: {e}")
        conn.rollback()
    finally:
        conn.close()

def show_sample_data(db_path: str = "smartpod.db", limit: int = 5) -> None:
    """显示数据库中的示例数据"""
    conn = connect_db(db_path)
    cursor = conn.cursor()

    try:
        print(f"\n=== 示例数据 (前{limit}条) ===")
        cursor.execute("""
        SELECT order_no, username, submit_time, delivery_address, distance_meters
        FROM check_records
        ORDER BY submit_time DESC
        LIMIT ?
        """, (limit,))

        rows = cursor.fetchall()
        for row in rows:
            print(f"订单: {row[0]} | 司机: {row[1]} | 时间: {row[2]} | 地址: {row[3][:30]}... | 距离: {row[4]}米")

    except Exception as e:
        print(f"查询示例数据失败: {e}")
    finally:
        conn.close()

if __name__ == "__main__":
    csv_file = "2025-08-20_打卡_已匹配.csv"

    if len(sys.argv) > 1:
        csv_file = sys.argv[1]

    if not os.path.exists(csv_file):
        print(f"请确保CSV文件存在: {csv_file}")
        print(f"用法: python {sys.argv[0]} [CSV文件路径]")
        sys.exit(1)

    print("SmartPod CSV数据导入工具")
    print("=" * 50)

    # 导入数据
    import_csv_to_db(csv_file)

    # 显示示例数据
    show_sample_data()

    print("\n数据导入完成！")