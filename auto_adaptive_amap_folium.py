#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
自动适配坐标系的高德地图 + Folium路径可视化
切换底图时自动转换坐标系，无需用户手动选择路径和标记
"""

import requests
import folium
import time
from typing import List, Tuple, Dict, Any, Optional
from dataclasses import dataclass
from enum import Enum

from coordinate_converter import BatchCoordinateConverter


class CoordinateSystem(Enum):
    """坐标系类型"""
    WGS84 = "wgs84"
    GCJ02 = "gcj02"


@dataclass
class AutoAdaptiveRouteSegment:
    """自动适配路径段数据类"""
    start_point_gcj02: Tuple[float, float]    # GCJ-02坐标 (纬度, 经度)
    end_point_gcj02: Tuple[float, float]      # GCJ-02坐标 (纬度, 经度)
    start_point_wgs84: Tuple[float, float]    # WGS84坐标 (纬度, 经度)
    end_point_wgs84: Tuple[float, float]      # WGS84坐标 (纬度, 经度)
    coordinates_gcj02: List[List[float]]      # GCJ-02路径坐标
    coordinates_wgs84: List[List[float]]      # WGS84路径坐标
    distance: float                           # 距离(米)
    duration: int                             # 时间(秒)
    tolls: float                              # 过路费
    instruction: str                          # 路径指引


class AutoAdaptiveAmapFolium:
    """自动适配坐标系的可视化类"""

    def __init__(self, api_key: str, delay_between_calls: float = 0.2):
        """
        初始化
        :param api_key: 高德地图API密钥
        :param delay_between_calls: API调用间隔（秒）
        """
        self.api_key = api_key
        self.base_url = "https://restapi.amap.com/v3/direction/driving"
        self.delay = delay_between_calls
        self.route_cache = {}

    def get_route_between_points(self, origin: str, destination: str) -> Optional[AutoAdaptiveRouteSegment]:
        """
        获取两点间的自动适配路径段
        :param origin: 起点坐标 "经度,纬度"
        :param destination: 终点坐标 "经度,纬度"
        :return: 自动适配路径段对象
        """
        # 检查缓存
        cache_key = f"{origin}->{destination}"
        if cache_key in self.route_cache:
            print(f"使用缓存数据: {cache_key}")
            return self.route_cache[cache_key]

        # API调用延迟
        time.sleep(self.delay)

        params = {
            'key': self.api_key,
            'origin': origin,
            'destination': destination,
            'extensions': 'all',
            'output': 'json'
        }

        try:
            response = requests.get(self.base_url, params=params)
            response.raise_for_status()
            route_data = response.json()

            if route_data.get('status') != '1':
                print(f"API调用失败: {route_data.get('info', '未知错误')}")
                return None

            # 解析路径数据并生成双坐标系数据
            segment = self._parse_adaptive_segment(route_data, origin, destination)

            # 缓存结果
            if segment:
                self.route_cache[cache_key] = segment

            return segment

        except requests.RequestException as e:
            print(f"网络请求失败: {e}")
            return None

    def _parse_adaptive_segment(self, route_data: Dict[Any, Any],
                               origin: str, destination: str) -> Optional[AutoAdaptiveRouteSegment]:
        """解析路径段数据并生成双坐标系版本"""
        if 'route' not in route_data or 'paths' not in route_data['route']:
            return None

        path = route_data['route']['paths'][0]
        steps = path.get('steps', [])

        # 解析起终点坐标
        origin_lon, origin_lat = map(float, origin.split(','))
        dest_lon, dest_lat = map(float, destination.split(','))

        # 解析路径坐标（GCJ-02原始坐标）
        coordinates_gcj02 = []
        instructions = []

        for step in steps:
            polyline = step.get('polyline', '')
            instruction = step.get('instruction', '')

            if polyline:
                points = polyline.split(';')
                for point in points:
                    if ',' in point:
                        try:
                            lon, lat = map(float, point.split(','))
                            coordinates_gcj02.append([lat, lon])  # [纬度, 经度]
                        except ValueError:
                            continue

            if instruction:
                instructions.append(instruction)

        # 转换为WGS84坐标系
        coordinates_wgs84 = BatchCoordinateConverter.convert_polyline_coordinates(
            coordinates_gcj02, 'gcj02', 'wgs84'
        )

        # 转换起终点坐标
        start_wgs_lon, start_wgs_lat = BatchCoordinateConverter.gcj02_to_wgs84(origin_lon, origin_lat)
        end_wgs_lon, end_wgs_lat = BatchCoordinateConverter.gcj02_to_wgs84(dest_lon, dest_lat)

        return AutoAdaptiveRouteSegment(
            start_point_gcj02=(origin_lat, origin_lon),
            end_point_gcj02=(dest_lat, dest_lon),
            start_point_wgs84=(start_wgs_lat, start_wgs_lon),
            end_point_wgs84=(end_wgs_lat, end_wgs_lon),
            coordinates_gcj02=coordinates_gcj02,
            coordinates_wgs84=coordinates_wgs84,
            distance=float(path.get('distance', 0)),
            duration=int(path.get('duration', 0)),
            tolls=float(path.get('tolls', 0)),
            instruction=' → '.join(instructions)
        )

    def create_auto_adaptive_map(self, route_segments: List[AutoAdaptiveRouteSegment],
                               waypoints: List[Dict[str, Any]] = None) -> folium.Map:
        """
        创建自动适配坐标系的地图
        :param route_segments: 路径段列表
        :param waypoints: 途径点信息
        :return: folium地图对象
        """
        if not route_segments:
            print("没有路径段数据")
            return None

        # 使用WGS84坐标计算中心点（作为默认）
        all_coords_wgs84 = []
        for segment in route_segments:
            all_coords_wgs84.extend(segment.coordinates_wgs84)

        if not all_coords_wgs84:
            print("没有有效的坐标数据")
            return None

        center_lat = sum(coord[0] for coord in all_coords_wgs84) / len(all_coords_wgs84)
        center_lon = sum(coord[1] for coord in all_coords_wgs84) / len(all_coords_wgs84)

        # 创建基础地图（不设置默认瓦片）
        m = folium.Map(
            location=[center_lat, center_lon],
            zoom_start=11,
            tiles=None
        )

        # 添加CartoDB图层（WGS84坐标系）
        cartodb_layer = folium.TileLayer(
            tiles='CartoDB positron',
            attr='CartoDB',
            name='CartoDB Positron (WGS84)',
            overlay=False,
            control=True
        )
        cartodb_layer.add_to(m)

        # 添加高德地图图层（GCJ-02坐标系）
        amap_layer = folium.TileLayer(
            tiles="http://webrd02.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}",
            attr='高德地图',
            name='高德地图 (GCJ-02)',
            overlay=False,
            control=True
        )
        amap_layer.add_to(m)

        # 路径颜色
        colors = ['#3388ff', '#ff6b6b', '#00d2d3', '#ff9f43', '#a55eea', '#26de81']

        # 创建路径和标记的数据结构
        route_data_wgs84 = []
        route_data_gcj02 = []
        waypoint_data_wgs84 = []
        waypoint_data_gcj02 = []

        # 处理路径数据
        for i, segment in enumerate(route_segments):
            color = colors[i % len(colors)]

            # WGS84路径数据
            route_data_wgs84.append({
                'coordinates': segment.coordinates_wgs84,
                'color': color,
                'tooltip': self._format_segment_tooltip(segment, i+1, CoordinateSystem.WGS84)
            })

            # GCJ-02路径数据
            route_data_gcj02.append({
                'coordinates': segment.coordinates_gcj02,
                'color': color,
                'tooltip': self._format_segment_tooltip(segment, i+1, CoordinateSystem.GCJ02)
            })

        # 处理起终点标记
        if route_segments:
            first_segment = route_segments[0]
            last_segment = route_segments[-1]

            # WGS84起终点
            waypoint_data_wgs84.extend([
                {
                    'coordinates': first_segment.start_point_wgs84,
                    'popup': "起点",
                    'icon': {'color': 'green', 'icon': 'play'}
                },
                {
                    'coordinates': last_segment.end_point_wgs84,
                    'popup': "终点",
                    'icon': {'color': 'red', 'icon': 'stop'}
                }
            ])

            # GCJ-02起终点
            waypoint_data_gcj02.extend([
                {
                    'coordinates': first_segment.start_point_gcj02,
                    'popup': "起点",
                    'icon': {'color': 'green', 'icon': 'play'}
                },
                {
                    'coordinates': last_segment.end_point_gcj02,
                    'popup': "终点",
                    'icon': {'color': 'red', 'icon': 'stop'}
                }
            ])

        # 处理途径点
        if waypoints:
            for j, waypoint in enumerate(waypoints):
                if 'coordinates' in waypoint:
                    # 原始坐标（假设是GCJ-02）
                    gcj_lat, gcj_lon = waypoint['coordinates']

                    # 转换为WGS84
                    wgs_lon, wgs_lat = BatchCoordinateConverter.gcj02_to_wgs84(gcj_lon, gcj_lat)

                    # WGS84途径点
                    waypoint_data_wgs84.append({
                        'coordinates': [wgs_lat, wgs_lon],
                        'popup': waypoint.get('name', f'途径点{j+1}'),
                        'icon': {'color': 'blue', 'icon': 'info-sign'}
                    })

                    # GCJ-02途径点
                    waypoint_data_gcj02.append({
                        'coordinates': [gcj_lat, gcj_lon],
                        'popup': waypoint.get('name', f'途径点{j+1}'),
                        'icon': {'color': 'blue', 'icon': 'info-sign'}
                    })

        # 添加图层控制
        folium.LayerControl().add_to(m)

        # 添加JavaScript自动切换逻辑
        self._add_auto_adaptive_script(m, route_data_wgs84, route_data_gcj02,
                                     waypoint_data_wgs84, waypoint_data_gcj02)

        # 自动调整视野
        m.fit_bounds(all_coords_wgs84)

        # 添加使用说明
        self._add_usage_info_panel(m, route_segments)

        return m

    def _add_auto_adaptive_script(self, m: folium.Map,
                                route_data_wgs84: List[Dict], route_data_gcj02: List[Dict],
                                waypoint_data_wgs84: List[Dict], waypoint_data_gcj02: List[Dict]):
        """添加自动适配的JavaScript脚本"""

        # 将Python数据转换为JavaScript格式
        import json
        routes_wgs84_js = json.dumps(route_data_wgs84)
        routes_gcj02_js = json.dumps(route_data_gcj02)
        waypoints_wgs84_js = json.dumps(waypoint_data_wgs84)
        waypoints_gcj02_js = json.dumps(waypoint_data_gcj02)

        auto_adaptive_script = f"""
        <script>
        // 等待地图加载完成
        document.addEventListener('DOMContentLoaded', function() {{
            setTimeout(function() {{
                // 路径和标记数据
                const routesWGS84 = {routes_wgs84_js};
                const routesGCJ02 = {routes_gcj02_js};
                const waypointsWGS84 = {waypoints_wgs84_js};
                const waypointsGCJ02 = {waypoints_gcj02_js};

                // 存储路径和标记对象
                let currentRoutes = [];
                let currentWaypoints = [];
                let currentCoordSystem = 'WGS84';

                // 获取地图对象
                const mapObj = window[Object.keys(window).find(key => key.startsWith('map_'))];

                if (!mapObj) {{
                    console.log('地图对象未找到');
                    return;
                }}

                // 初始化WGS84路径和标记
                function initializeWGS84() {{
                    clearCurrentElements();

                    // 添加WGS84路径
                    routesWGS84.forEach(function(routeData) {{
                        const polyline = L.polyline(routeData.coordinates, {{
                            color: routeData.color,
                            weight: 5,
                            opacity: 0.8
                        }}).bindTooltip(routeData.tooltip);

                        polyline.addTo(mapObj);
                        currentRoutes.push(polyline);
                    }});

                    // 添加WGS84标记
                    waypointsWGS84.forEach(function(waypointData) {{
                        const marker = L.marker(waypointData.coordinates, {{
                            icon: L.icon({{
                                iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-' + waypointData.icon.color + '.png',
                                shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
                                iconSize: [25, 41],
                                iconAnchor: [12, 41],
                                popupAnchor: [1, -34],
                                shadowSize: [41, 41]
                            }})
                        }}).bindPopup(waypointData.popup);

                        marker.addTo(mapObj);
                        currentWaypoints.push(marker);
                    }});

                    currentCoordSystem = 'WGS84';
                }}

                // 切换到GCJ02
                function switchToGCJ02() {{
                    clearCurrentElements();

                    // 添加GCJ02路径
                    routesGCJ02.forEach(function(routeData) {{
                        const polyline = L.polyline(routeData.coordinates, {{
                            color: routeData.color,
                            weight: 5,
                            opacity: 0.8
                        }}).bindTooltip(routeData.tooltip);

                        polyline.addTo(mapObj);
                        currentRoutes.push(polyline);
                    }});

                    // 添加GCJ02标记
                    waypointsGCJ02.forEach(function(waypointData) {{
                        const marker = L.marker(waypointData.coordinates, {{
                            icon: L.icon({{
                                iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-' + waypointData.icon.color + '.png',
                                shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
                                iconSize: [25, 41],
                                iconAnchor: [12, 41],
                                popupAnchor: [1, -34],
                                shadowSize: [41, 41]
                            }})
                        }}).bindPopup(waypointData.popup);

                        marker.addTo(mapObj);
                        currentWaypoints.push(marker);
                    }});

                    currentCoordSystem = 'GCJ02';
                }}

                // 清除当前元素
                function clearCurrentElements() {{
                    currentRoutes.forEach(function(route) {{
                        mapObj.removeLayer(route);
                    }});
                    currentWaypoints.forEach(function(waypoint) {{
                        mapObj.removeLayer(waypoint);
                    }});
                    currentRoutes = [];
                    currentWaypoints = [];
                }}

                // 监听图层变化
                mapObj.on('baselayerchange', function(e) {{
                    console.log('底图切换:', e.name);

                    if (e.name.includes('CartoDB') || e.name.includes('WGS84')) {{
                        if (currentCoordSystem !== 'WGS84') {{
                            console.log('切换到WGS84坐标系');
                            initializeWGS84();
                        }}
                    }} else if (e.name.includes('高德') || e.name.includes('GCJ')) {{
                        if (currentCoordSystem !== 'GCJ02') {{
                            console.log('切换到GCJ02坐标系');
                            switchToGCJ02();
                        }}
                    }}
                }});

                // 默认初始化GCJ02（因为通常高德地图是默认的）
                switchToGCJ02();

                console.log('自动适配脚本已加载');
                console.log('WGS84路径数量:', routesWGS84.length);
                console.log('GCJ02路径数量:', routesGCJ02.length);
            }}, 1000);
        }});
        </script>
        """

        m.get_root().html.add_child(folium.Element(auto_adaptive_script))

    def _format_segment_tooltip(self, segment: AutoAdaptiveRouteSegment,
                              segment_num: int, coord_system: CoordinateSystem) -> str:
        """格式化路径段提示信息"""
        distance_km = segment.distance / 1000
        duration_min = segment.duration // 60

        tooltip = f"路径段 {segment_num} ({coord_system.value.upper()})"
        tooltip += f"\\n距离: {distance_km:.2f}公里"
        tooltip += f"\\n时间: {duration_min}分钟"
        if segment.tolls > 0:
            tooltip += f"\\n过路费: {segment.tolls}元"
        tooltip += f"\\n指引: {segment.instruction[:50]}..."

        return tooltip

    def _add_usage_info_panel(self, m: folium.Map, route_segments: List[AutoAdaptiveRouteSegment]):
        """添加使用说明面板"""
        total_distance = sum(seg.distance for seg in route_segments)
        total_duration = sum(seg.duration for seg in route_segments)
        total_tolls = sum(seg.tolls for seg in route_segments)

        info_html = f"""
        <div style="position: fixed;
                    top: 10px; left: 50px; width: 350px; height: 200px;
                    background-color: white; border:2px solid grey; z-index:9999;
                    font-size:14px; padding: 10px; border-radius: 5px;">
        <h4>🗺️ 自动适配坐标系路径</h4>
        <p><b>🔄 智能切换:</b> 底图切换时自动适配坐标系</p>
        <p><b>📍 CartoDB底图:</b> 自动使用WGS84坐标</p>
        <p><b>📍 高德地图底图:</b> 自动使用GCJ-02坐标</p>
        <hr>
        <p><b>📏 总距离:</b> {total_distance/1000:.2f} 公里</p>
        <p><b>⏱️ 总时间:</b> {total_duration//60} 分钟</p>
        <p><b>💰 总过路费:</b> {total_tolls} 元</p>
        <p><b>🛤️ 路径段数:</b> {len(route_segments)}</p>
        </div>
        """

        m.get_root().html.add_child(folium.Element(info_html))

    def visualize_auto_adaptive_delivery_route(self, checkpoints: List[Dict[str, Any]],
                                             save_path: str = None) -> folium.Map:
        """
        可视化自动适配配送路径
        :param checkpoints: 打卡点列表
        :param save_path: 保存路径
        :return: folium地图对象
        """
        if len(checkpoints) < 2:
            print("至少需要2个打卡点")
            return None

        print(f"正在处理 {len(checkpoints)} 个打卡点的自动适配配送路径...")

        route_segments = []
        waypoints = []

        # 获取每两个连续点之间的路径
        for i in range(len(checkpoints) - 1):
            current = checkpoints[i]
            next_point = checkpoints[i + 1]

            print(f"获取自动适配路径 {i+1}/{len(checkpoints)-1}: {current.get('name', f'点{i+1}')} -> {next_point.get('name', f'点{i+2}')}")

            segment = self.get_route_between_points(
                current['coordinates'],
                next_point['coordinates']
            )

            if segment:
                route_segments.append(segment)

                # 添加途径点信息
                coord_parts = current['coordinates'].split(',')
                waypoints.append({
                    'coordinates': [float(coord_parts[1]), float(coord_parts[0])],  # [纬度, 经度]
                    'name': current.get('name', f'打卡点{i+1}'),
                    'time': current.get('time', '')
                })
            else:
                print(f"❌ 获取路径失败: {current.get('name')} -> {next_point.get('name')}")

        # 添加最后一个点
        if checkpoints:
            last_point = checkpoints[-1]
            coord_parts = last_point['coordinates'].split(',')
            waypoints.append({
                'coordinates': [float(coord_parts[1]), float(coord_parts[0])],
                'name': last_point.get('name', f'打卡点{len(checkpoints)}'),
                'time': last_point.get('time', '')
            })

        if not route_segments:
            print("❌ 没有获取到任何有效路径")
            return None

        # 创建自动适配地图
        m = self.create_auto_adaptive_map(route_segments, waypoints)

        # 保存地图
        if save_path and m:
            m.save(save_path)
            print(f"✅ 自动适配配送路径地图已保存到: {save_path}")

        return m


def test_auto_adaptive_visualization():
    """测试自动适配可视化功能"""
    # 高德地图API密钥
    API_KEY = "0ba5d2b38bed74cf065fa4474586c3ca"

    # 创建自动适配可视化实例
    viz = AutoAdaptiveAmapFolium(API_KEY)

    # 模拟配送路径的打卡点数据
    delivery_checkpoints = [
        {
            'coordinates': '116.481028,39.989643',
            'name': '配送中心',
            'time': '08:00:00'
        },
        {
            'coordinates': '116.465302,40.004717',
            'name': '客户A',
            'time': '09:15:00'
        },
        {
            'coordinates': '116.434446,39.90816',
            'name': '客户B',
            'time': '10:30:00'
        }
    ]

    print("=== 自动适配坐标系测试 ===")

    # 可视化自动适配配送路径
    map_obj = viz.visualize_auto_adaptive_delivery_route(
        checkpoints=delivery_checkpoints,
        save_path="自动适配智能切换地图.html"
    )

    if map_obj:
        print("✅ 自动适配地图生成成功！")
        print("🔄 使用说明:")
        print("   • 切换底图时，路径和标记会自动适配正确的坐标系")
        print("   • CartoDB底图 → 自动使用WGS84坐标")
        print("   • 高德地图底图 → 自动使用GCJ-02坐标")
        print("   • 无需手动选择图层，完全自动化")


if __name__ == "__main__":
    test_auto_adaptive_visualization()