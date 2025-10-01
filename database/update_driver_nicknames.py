#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
为司机生成中文昵称并更新到数据库
"""

import sqlite3
import random

# 常用姓氏
SURNAMES = ['张', '李', '王', '刘', '陈', '杨', '黄', '赵', '周', '吴', '徐', '孙', '马', '朱', '胡', '郭', '何', '林']

# 常用名字字符
NAME_CHARS = ['明', '强', '伟', '军', '磊', '勇', '涛', '超', '杰', '鹏', '辉', '亮', '刚', '峰', '浩', '健', '波', '飞']

def generate_nickname(index, used_names):
    """生成唯一的中文昵称"""
    while True:
        surname = random.choice(SURNAMES)
        name = random.choice(NAME_CHARS)
        nickname = f"{surname}{name}"

        # 确保昵称唯一
        if nickname not in used_names:
            used_names.add(nickname)
            return nickname

def update_driver_nicknames(db_path="smartpod.db"):
    """更新司机昵称到数据库"""
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()

    try:
        # 获取所有司机
        cursor.execute("""
            SELECT id, driver_id, wechat_openid
            FROM drivers
            ORDER BY id
        """)
        drivers = cursor.fetchall()

        print(f"找到 {len(drivers)} 个司机,开始生成昵称...")

        used_names = set()
        updates = []

        for idx, (driver_id, driver_code, openid) in enumerate(drivers, 1):
            nickname = generate_nickname(idx, used_names)
            updates.append((nickname, driver_id))
            print(f"{idx}. 司机ID: {driver_code[:20]}... => 昵称: {nickname}")

        # 更新数据库
        cursor.executemany("""
            UPDATE drivers
            SET driver_name = ?
            WHERE id = ?
        """, updates)

        conn.commit()
        print(f"\n✓ 成功更新 {len(updates)} 个司机昵称!")

        # 验证更新
        cursor.execute("SELECT driver_name FROM drivers WHERE driver_name IS NOT NULL")
        updated_count = len(cursor.fetchall())
        print(f"✓ 验证: {updated_count} 个司机已有昵称")

    except Exception as e:
        print(f"错误: {e}")
        conn.rollback()
    finally:
        conn.close()

if __name__ == "__main__":
    update_driver_nicknames()