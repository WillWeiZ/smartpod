#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
坐标系转换模块
解决中国地图坐标系偏移问题：GCJ-02 ↔ WGS84 ↔ BD09
"""

import math
from typing import Tuple, List


class CoordinateConverter:
    """坐标系转换器"""

    # 常量定义
    X_PI = 3.14159265358979324 * 3000.0 / 180.0
    PI = 3.1415926535897932384626
    A = 6378245.0  # 长半轴
    EE = 0.00669342162296594323  # 偏心率平方

    @staticmethod
    def is_out_of_china(lng: float, lat: float) -> bool:
        """
        判断是否在中国范围外
        :param lng: 经度
        :param lat: 纬度
        :return: True表示在中国范围外
        """
        return not (72.004 <= lng <= 137.8347 and 0.8293 <= lat <= 55.8271)

    @classmethod
    def transform_lat(cls, lng: float, lat: float) -> float:
        """纬度转换"""
        ret = -100.0 + 2.0 * lng + 3.0 * lat + 0.2 * lat * lat + \
              0.1 * lng * lat + 0.2 * math.sqrt(abs(lng))
        ret += (20.0 * math.sin(6.0 * lng * cls.PI) + 20.0 * \
                math.sin(2.0 * lng * cls.PI)) * 2.0 / 3.0
        ret += (20.0 * math.sin(lat * cls.PI) + 40.0 * \
                math.sin(lat / 3.0 * cls.PI)) * 2.0 / 3.0
        ret += (160.0 * math.sin(lat / 12.0 * cls.PI) + 320 * \
                math.sin(lat * cls.PI / 30.0)) * 2.0 / 3.0
        return ret

    @classmethod
    def transform_lng(cls, lng: float, lat: float) -> float:
        """经度转换"""
        ret = 300.0 + lng + 2.0 * lat + 0.1 * lng * lng + \
              0.1 * lng * lat + 0.1 * math.sqrt(abs(lng))
        ret += (20.0 * math.sin(6.0 * lng * cls.PI) + 20.0 * \
                math.sin(2.0 * lng * cls.PI)) * 2.0 / 3.0
        ret += (20.0 * math.sin(lng * cls.PI) + 40.0 * \
                math.sin(lng / 3.0 * cls.PI)) * 2.0 / 3.0
        ret += (150.0 * math.sin(lng / 12.0 * cls.PI) + 300.0 * \
                math.sin(lng / 30.0 * cls.PI)) * 2.0 / 3.0
        return ret

    @classmethod
    def gcj02_to_wgs84(cls, lng: float, lat: float) -> Tuple[float, float]:
        """
        GCJ-02坐标转WGS84坐标
        :param lng: GCJ-02经度
        :param lat: GCJ-02纬度
        :return: (wgs84_lng, wgs84_lat)
        """
        if cls.is_out_of_china(lng, lat):
            return lng, lat

        dlat = cls.transform_lat(lng - 105.0, lat - 35.0)
        dlng = cls.transform_lng(lng - 105.0, lat - 35.0)

        radlat = lat / 180.0 * cls.PI
        magic = math.sin(radlat)
        magic = 1 - cls.EE * magic * magic
        sqrtmagic = math.sqrt(magic)

        dlat = (dlat * 180.0) / ((cls.A * (1 - cls.EE)) / (magic * sqrtmagic) * cls.PI)
        dlng = (dlng * 180.0) / (cls.A / sqrtmagic * math.cos(radlat) * cls.PI)

        mglat = lat - dlat
        mglng = lng - dlng

        return mglng, mglat

    @classmethod
    def wgs84_to_gcj02(cls, lng: float, lat: float) -> Tuple[float, float]:
        """
        WGS84坐标转GCJ-02坐标
        :param lng: WGS84经度
        :param lat: WGS84纬度
        :return: (gcj02_lng, gcj02_lat)
        """
        if cls.is_out_of_china(lng, lat):
            return lng, lat

        dlat = cls.transform_lat(lng - 105.0, lat - 35.0)
        dlng = cls.transform_lng(lng - 105.0, lat - 35.0)

        radlat = lat / 180.0 * cls.PI
        magic = math.sin(radlat)
        magic = 1 - cls.EE * magic * magic
        sqrtmagic = math.sqrt(magic)

        dlat = (dlat * 180.0) / ((cls.A * (1 - cls.EE)) / (magic * sqrtmagic) * cls.PI)
        dlng = (dlng * 180.0) / (cls.A / sqrtmagic * math.cos(radlat) * cls.PI)

        mglat = lat + dlat
        mglng = lng + dlng

        return mglng, mglat

    @classmethod
    def bd09_to_gcj02(cls, lng: float, lat: float) -> Tuple[float, float]:
        """
        百度BD09坐标转GCJ-02坐标
        :param lng: BD09经度
        :param lat: BD09纬度
        :return: (gcj02_lng, gcj02_lat)
        """
        x = lng - 0.0065
        y = lat - 0.006
        z = math.sqrt(x * x + y * y) - 0.00002 * math.sin(y * cls.X_PI)
        theta = math.atan2(y, x) - 0.000003 * math.cos(x * cls.X_PI)

        gcj_lng = z * math.cos(theta)
        gcj_lat = z * math.sin(theta)

        return gcj_lng, gcj_lat

    @classmethod
    def gcj02_to_bd09(cls, lng: float, lat: float) -> Tuple[float, float]:
        """
        GCJ-02坐标转百度BD09坐标
        :param lng: GCJ-02经度
        :param lat: GCJ-02纬度
        :return: (bd09_lng, bd09_lat)
        """
        z = math.sqrt(lng * lng + lat * lat) + 0.00002 * math.sin(lat * cls.X_PI)
        theta = math.atan2(lat, lng) + 0.000003 * math.cos(lng * cls.X_PI)

        bd_lng = z * math.cos(theta) + 0.0065
        bd_lat = z * math.sin(theta) + 0.006

        return bd_lng, bd_lat

    @classmethod
    def bd09_to_wgs84(cls, lng: float, lat: float) -> Tuple[float, float]:
        """
        百度BD09坐标转WGS84坐标
        :param lng: BD09经度
        :param lat: BD09纬度
        :return: (wgs84_lng, wgs84_lat)
        """
        gcj_lng, gcj_lat = cls.bd09_to_gcj02(lng, lat)
        return cls.gcj02_to_wgs84(gcj_lng, gcj_lat)

    @classmethod
    def wgs84_to_bd09(cls, lng: float, lat: float) -> Tuple[float, float]:
        """
        WGS84坐标转百度BD09坐标
        :param lng: WGS84经度
        :param lat: WGS84纬度
        :return: (bd09_lng, bd09_lat)
        """
        gcj_lng, gcj_lat = cls.wgs84_to_gcj02(lng, lat)
        return cls.gcj02_to_bd09(gcj_lng, gcj_lat)


class BatchCoordinateConverter(CoordinateConverter):
    """批量坐标转换器"""

    @classmethod
    def batch_gcj02_to_wgs84(cls, coordinates: List[Tuple[float, float]]) -> List[Tuple[float, float]]:
        """
        批量GCJ-02转WGS84
        :param coordinates: [(lng, lat), ...] GCJ-02坐标列表
        :return: [(lng, lat), ...] WGS84坐标列表
        """
        return [cls.gcj02_to_wgs84(lng, lat) for lng, lat in coordinates]

    @classmethod
    def batch_wgs84_to_gcj02(cls, coordinates: List[Tuple[float, float]]) -> List[Tuple[float, float]]:
        """
        批量WGS84转GCJ-02
        :param coordinates: [(lng, lat), ...] WGS84坐标列表
        :return: [(lng, lat), ...] GCJ-02坐标列表
        """
        return [cls.wgs84_to_gcj02(lng, lat) for lng, lat in coordinates]

    @classmethod
    def convert_polyline_coordinates(cls, polyline_coords: List[List[float]],
                                   from_system: str = 'gcj02',
                                   to_system: str = 'wgs84') -> List[List[float]]:
        """
        转换polyline坐标格式（folium格式：[lat, lng]）
        :param polyline_coords: [[lat, lng], ...] 坐标列表
        :param from_system: 源坐标系 ('gcj02', 'wgs84', 'bd09')
        :param to_system: 目标坐标系 ('gcj02', 'wgs84', 'bd09')
        :return: [[lat, lng], ...] 转换后的坐标列表
        """
        if from_system == to_system:
            return polyline_coords

        converted_coords = []

        for coord in polyline_coords:
            if len(coord) != 2:
                continue

            lat, lng = coord  # folium格式：[纬度, 经度]

            # 根据转换类型选择转换函数
            if from_system == 'gcj02' and to_system == 'wgs84':
                new_lng, new_lat = cls.gcj02_to_wgs84(lng, lat)
            elif from_system == 'wgs84' and to_system == 'gcj02':
                new_lng, new_lat = cls.wgs84_to_gcj02(lng, lat)
            elif from_system == 'bd09' and to_system == 'wgs84':
                new_lng, new_lat = cls.bd09_to_wgs84(lng, lat)
            elif from_system == 'wgs84' and to_system == 'bd09':
                new_lng, new_lat = cls.wgs84_to_bd09(lng, lat)
            elif from_system == 'gcj02' and to_system == 'bd09':
                new_lng, new_lat = cls.gcj02_to_bd09(lng, lat)
            elif from_system == 'bd09' and to_system == 'gcj02':
                new_lng, new_lat = cls.bd09_to_gcj02(lng, lat)
            else:
                # 不支持的转换类型，保持原坐标
                new_lng, new_lat = lng, lat

            converted_coords.append([new_lat, new_lng])  # 保持folium格式

        return converted_coords


def calculate_distance(lng1: float, lat1: float, lng2: float, lat2: float) -> float:
    """
    计算两点间的距离（米）
    :param lng1: 点1经度
    :param lat1: 点1纬度
    :param lng2: 点2经度
    :param lat2: 点2纬度
    :return: 距离（米）
    """
    R = 6378137  # 地球半径（米）

    lat1_rad = math.radians(lat1)
    lat2_rad = math.radians(lat2)
    delta_lat = math.radians(lat2 - lat1)
    delta_lng = math.radians(lng2 - lng1)

    a = math.sin(delta_lat/2) * math.sin(delta_lat/2) + \
        math.cos(lat1_rad) * math.cos(lat2_rad) * \
        math.sin(delta_lng/2) * math.sin(delta_lng/2)

    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))

    return R * c


def test_coordinate_conversion():
    """测试坐标转换精度"""
    print("=== 坐标转换测试 ===")

    # 北京天安门坐标（GCJ-02）
    gcj_lng, gcj_lat = 116.397428, 39.90923
    print(f"原始GCJ-02坐标: ({gcj_lng}, {gcj_lat})")

    # 转换为WGS84
    wgs_lng, wgs_lat = CoordinateConverter.gcj02_to_wgs84(gcj_lng, gcj_lat)
    print(f"转换后WGS84坐标: ({wgs_lng}, {wgs_lat})")

    # 计算偏移距离
    offset_distance = calculate_distance(gcj_lng, gcj_lat, wgs_lng, wgs_lat)
    print(f"坐标偏移距离: {offset_distance:.2f}米")

    # 反向转换验证
    back_lng, back_lat = CoordinateConverter.wgs84_to_gcj02(wgs_lng, wgs_lat)
    print(f"反向转换验证: ({back_lng}, {back_lat})")

    # 计算转换误差
    error_distance = calculate_distance(gcj_lng, gcj_lat, back_lng, back_lat)
    print(f"转换误差: {error_distance:.2f}米")

    # 批量转换测试
    print("\n=== 批量转换测试 ===")
    test_coords = [
        [39.90923, 116.397428],  # 天安门
        [39.984120, 116.307484], # 颐和园
        [40.009645, 116.481028]  # 鸟巢
    ]

    converted_coords = BatchCoordinateConverter.convert_polyline_coordinates(
        test_coords, 'gcj02', 'wgs84'
    )

    for i, (original, converted) in enumerate(zip(test_coords, converted_coords)):
        distance = calculate_distance(
            original[1], original[0],  # 经度, 纬度
            converted[1], converted[0]
        )
        print(f"点{i+1} 偏移: {distance:.2f}米")


if __name__ == "__main__":
    test_coordinate_conversion()