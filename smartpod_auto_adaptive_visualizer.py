#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SmartPod专用自动适配坐标系路径可视化工具
切换底图时自动转换坐标系，无需用户手动选择
"""

import sqlite3
import folium
from typing import List, Dict, Any, Optional
from auto_adaptive_amap_folium import AutoAdaptiveAmapFolium
import os


class SmartPodAutoAdaptiveVisualizer(AutoAdaptiveAmapFolium):
    """SmartPod自动适配路径可视化器"""

    def __init__(self, db_path: str, amap_api_key: str):
        """
        初始化
        :param db_path: SmartPod数据库路径
        :param amap_api_key: 高德地图API密钥
        """
        super().__init__(amap_api_key)
        self.db_path = db_path

    def get_user_checkpoints(self, username: str, date: str) -> List[Dict[str, Any]]:
        """
        从数据库获取指定用户指定日期的打卡记录
        :param username: 用户名（微信用户名）
        :param date: 日期 (YYYY-MM-DD)
        :return: 打卡点列表
        """
        conn = sqlite3.connect(self.db_path)
        conn.row_factory = sqlite3.Row

        query = """
        SELECT *
        FROM check_records
        WHERE username = ? AND DATE(submit_time) = ?
        ORDER BY submit_time ASC
        """

        cursor = conn.execute(query, (username, date))
        records = cursor.fetchall()
        conn.close()

        checkpoints = []
        for record in records:
            checkpoints.append({
                'id': record['id'],
                'coordinates': f"{record['longitude']},{record['latitude']}",
                'latitude': record['latitude'],
                'longitude': record['longitude'],
                'time': record['submit_time'],
                'name': record['delivery_address'] if record['delivery_address'] else f"打卡点{record['id']}",
                'username': record['username'],
                'order_no': record['order_no'],
                'dealer_name': record['dealer_name']
            })

        return checkpoints

    def create_user_auto_adaptive_map(self, username: str, date: str,
                                    save_path: str = None) -> Optional[folium.Map]:
        """
        创建用户指定日期的自动适配路径地图
        :param username: 用户名
        :param date: 日期
        :param save_path: 保存路径
        :return: folium地图对象
        """
        # 获取打卡记录
        checkpoints = self.get_user_checkpoints(username, date)

        if len(checkpoints) < 2:
            print(f"用户{username}在{date}的打卡记录不足2条，无法生成路径")
            return None

        print(f"正在为用户{username}生成{date}的自动适配配送路径...")
        print(f"共{len(checkpoints)}个打卡点")

        # 使用父类的自动适配可视化方法
        m = self.visualize_auto_adaptive_delivery_route(
            checkpoints=checkpoints,
            save_path=save_path
        )

        return m


def test_smartpod_auto_adaptive():
    """测试SmartPod自动适配可视化器"""
    # 配置
    DB_PATH = "database/smartpod.db"
    API_KEY = "0ba5d2b38bed74cf065fa4474586c3ca"

    # 检查数据库是否存在
    if not os.path.exists(DB_PATH):
        print(f"❌ 数据库文件不存在: {DB_PATH}")
        print("请确保SmartPod数据库已创建并导入数据")
        return

    # 创建自动适配可视化器
    visualizer = SmartPodAutoAdaptiveVisualizer(DB_PATH, API_KEY)

    print("=== SmartPod自动适配路径可视化测试 ===")

    # 测试单用户自动适配路径
    try:
        # 使用数据中存在的用户
        test_username = "oueuz7WX7KjHVrnYfaF6upmU75JA"  # 这个用户有51条记录
        test_date = "2025-08-20"

        user_map = visualizer.create_user_auto_adaptive_map(
            username=test_username,
            date=test_date,
            save_path="SmartPod自动适配_用户路径.html"
        )

        if user_map:
            print("✅ SmartPod自动适配路径地图创建成功")
            print("🔄 使用说明:")
            print("   • 直接切换底图，路径和标记会自动适配")
            print("   • CartoDB底图 → 自动使用WGS84坐标")
            print("   • 高德地图底图 → 自动使用GCJ-02坐标")
            print("   • 完全自动化，无需手动操作")
        else:
            print("ℹ️ 该用户/日期没有足够的打卡数据")

    except Exception as e:
        print(f"❌ 自动适配路径测试失败: {e}")


if __name__ == "__main__":
    test_smartpod_auto_adaptive()