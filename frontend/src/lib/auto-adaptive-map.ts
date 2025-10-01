/**
 * 自动适配坐标系的地图可视化工具库
 * 支持 CartoDB(WGS84) 和高德地图(GCJ-02) 的智能坐标匹配
 */

export interface TrackPoint {
  id: number;
  longitude: number;
  latitude: number;
  timestamp?: string;
  address?: string;
  submit_time?: string;
  name?: string;
  receiver_names?: string;  // 商店/收货方名称
  photo_urls?: string;       // 照片URL列表(逗号分隔)
}

export interface RouteSegment {
  start: TrackPoint;
  end: TrackPoint;
  coordinates_wgs84: [number, number][];
  coordinates_gcj02: [number, number][];
  distance: number;
  duration: number;
  tolls?: number;
  instruction?: string;
}

export interface AutoAdaptiveMapConfig {
  apiKey: string;
  center?: [number, number];
  zoom?: number;
}

/**
 * 坐标转换：GCJ-02 转 WGS84
 */
function gcj02ToWgs84(lng: number, lat: number): [number, number] {
  const a = 6378245.0;
  const ee = 0.00669342162296594323;

  let dLat = transformLat(lng - 105.0, lat - 35.0);
  let dLng = transformLng(lng - 105.0, lat - 35.0);

  const radLat = (lat / 180.0) * Math.PI;
  let magic = Math.sin(radLat);
  magic = 1 - ee * magic * magic;
  const sqrtMagic = Math.sqrt(magic);

  dLat = (dLat * 180.0) / (((a * (1 - ee)) / (magic * sqrtMagic)) * Math.PI);
  dLng = (dLng * 180.0) / ((a / sqrtMagic) * Math.cos(radLat) * Math.PI);

  const mgLat = lat - dLat;
  const mgLng = lng - dLng;

  return [mgLng, mgLat];
}

function transformLat(lng: number, lat: number): number {
  let ret = -100.0 + 2.0 * lng + 3.0 * lat + 0.2 * lat * lat + 0.1 * lng * lat + 0.2 * Math.sqrt(Math.abs(lng));
  ret += (20.0 * Math.sin(6.0 * lng * Math.PI) + 20.0 * Math.sin(2.0 * lng * Math.PI)) * 2.0 / 3.0;
  ret += (20.0 * Math.sin(lat * Math.PI) + 40.0 * Math.sin(lat / 3.0 * Math.PI)) * 2.0 / 3.0;
  ret += (160.0 * Math.sin(lat / 12.0 * Math.PI) + 320 * Math.sin(lat * Math.PI / 30.0)) * 2.0 / 3.0;
  return ret;
}

function transformLng(lng: number, lat: number): number {
  let ret = 300.0 + lng + 2.0 * lat + 0.1 * lng * lng + 0.1 * lng * lat + 0.1 * Math.sqrt(Math.abs(lng));
  ret += (20.0 * Math.sin(6.0 * lng * Math.PI) + 20.0 * Math.sin(2.0 * lng * Math.PI)) * 2.0 / 3.0;
  ret += (20.0 * Math.sin(lng * Math.PI) + 40.0 * Math.sin(lng / 3.0 * Math.PI)) * 2.0 / 3.0;
  ret += (150.0 * Math.sin(lng / 12.0 * Math.PI) + 300.0 * Math.sin(lng / 30.0 * Math.PI)) * 2.0 / 3.0;
  return ret;
}

/**
 * 批量坐标转换
 */
function batchCoordinateConvert(coordinates: [number, number][]): [number, number][] {
  return coordinates.map(([lng, lat]) => gcj02ToWgs84(lng, lat));
}

/**
 * 获取高德地图路径规划
 */
export async function getAmapRoute(points: TrackPoint[], apiKey: string): Promise<RouteSegment[]> {
  console.log('🚀 开始获取高德路径规划', {
    pointsCount: points.length,
    apiKeyLength: apiKey?.length,
    hasApiKey: !!apiKey,
    firstPoint: points[0] ? `${points[0].longitude},${points[0].latitude}` : 'N/A'
  });

  if (points.length < 2) {
    console.warn('⚠️ 点数不足，至少需要2个点');
    return [];
  }

  if (!apiKey || apiKey.trim() === '') {
    console.error('❌ API Key 为空');
    throw new Error('API Key未配置');
  }

  const segments: RouteSegment[] = [];

  for (let i = 0; i < points.length - 1; i++) {
    const start = points[i];
    const end = points[i + 1];

    console.log(`📍 处理路径段 ${i + 1}/${points.length - 1}:`, {
      from: `${start.longitude},${start.latitude}`,
      to: `${end.longitude},${end.latitude}`
    });

    try {
      const url = `https://restapi.amap.com/v3/direction/driving?key=${apiKey}&origin=${start.longitude},${start.latitude}&destination=${end.longitude},${end.latitude}&strategy=0&extensions=all&output=json`;
      console.log('🌐 请求URL:', url.replace(apiKey, 'API_KEY_HIDDEN'));

      const response = await fetch(url);

      console.log('📡 响应状态:', {
        ok: response.ok,
        status: response.status,
        statusText: response.statusText,
        headers: Object.fromEntries(response.headers.entries())
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      console.log('📦 API响应数据:', {
        status: data.status,
        info: data.info,
        infocode: data.infocode,
        hasRoute: !!data.route,
        pathsCount: data.route?.paths?.length || 0,
        errorInfo: data.status !== '1' ? data : undefined
      });

      if (data.status === '1' && data.route?.paths?.[0]) {
        const path = data.route.paths[0];
        const steps = path.steps || [];

        // 提取路径坐标
        const coordinates_gcj02: [number, number][] = [];
        steps.forEach((step: { polyline?: string; instruction?: string }) => {
          if (step.polyline) {
            const points = step.polyline.split(';');
            points.forEach((point: string) => {
              const [lng, lat] = point.split(',').map(Number);
              if (!isNaN(lng) && !isNaN(lat)) {
                coordinates_gcj02.push([lng, lat]);
              }
            });
          }
        });

        // 转换为WGS84坐标
        const coordinates_wgs84 = batchCoordinateConvert(coordinates_gcj02);

        segments.push({
          start,
          end,
          coordinates_wgs84,
          coordinates_gcj02,
          distance: parseInt(path.distance) || 0,
          duration: parseInt(path.duration) || 0,
          tolls: parseFloat(path.tolls) || 0,
          instruction: steps.map((s: { instruction?: string }) => s.instruction).join(' → ')
        });

        console.log(`✅ 路径段 ${i + 1} 成功获取`, {
          distance: path.distance,
          duration: path.duration,
          coordinatesCount: coordinates_gcj02.length
        });
      } else {
        console.warn(`⚠️ 路径段 ${i + 1} 无有效数据:`, {
          status: data.status,
          info: data.info,
          infocode: data.infocode,
          fullResponse: data
        });
        throw new Error(`高德API返回错误: ${data.info || data.infocode || '未知错误'}`);
      }
    } catch (error) {
      const err = error as Error;
      console.error(`❌ 获取路径失败 ${start.name || start.id} -> ${end.name || end.id}:`, {
        error: err.message,
        errorType: err.constructor.name,
        stack: err.stack,
        fromPoint: `${start.longitude},${start.latitude}`,
        toPoint: `${end.longitude},${end.latitude}`
      });

      // 回退到直线连接
      const coordinates_gcj02: [number, number][] = [
        [start.longitude, start.latitude],
        [end.longitude, end.latitude]
      ];
      const coordinates_wgs84 = batchCoordinateConvert(coordinates_gcj02);

      segments.push({
        start,
        end,
        coordinates_wgs84,
        coordinates_gcj02,
        distance: 0,
        duration: 0,
        instruction: `直线连接 (API错误: ${err.message})`
      });
    }

    // API调用间隔
    await new Promise(resolve => setTimeout(resolve, 200));
  }

  console.log('🏁 路径规划完成', {
    totalSegments: segments.length,
    validSegments: segments.filter(s => s.distance > 0).length,
    fallbackSegments: segments.filter(s => s.distance === 0).length
  });

  return segments;
}

/**
 * 生成自动适配地图HTML
 */
export function generateAutoAdaptiveMapHtml(
  segments: RouteSegment[],
  points: TrackPoint[]
): string {
  if (segments.length === 0) {
    return '';
  }

  // 计算地图中心点
  const allCoords = points.map(p => [p.latitude, p.longitude]);
  const centerLat = allCoords.reduce((sum, coord) => sum + coord[0], 0) / allCoords.length;
  const centerLng = allCoords.reduce((sum, coord) => sum + coord[1], 0) / allCoords.length;

  // 准备路径数据
  const routeDataWgs84 = segments.map((segment, index) => ({
    coordinates: segment.coordinates_wgs84.map(([lng, lat]) => [lat, lng]), // Leaflet格式 [lat, lng]
    color: index % 2 === 0 ? '#3388ff' : '#ff6b6b',
    tooltip: `路径段 ${index + 1} (WGS84)\\n距离: ${(segment.distance / 1000).toFixed(2)}公里\\n时间: ${Math.round(segment.duration / 60)}分钟${segment.instruction ? `\\n指引: ${segment.instruction.substring(0, 50)}...` : ''}`
  }));

  const routeDataGcj02 = segments.map((segment, index) => ({
    coordinates: segment.coordinates_gcj02.map(([lng, lat]) => [lat, lng]), // Leaflet格式 [lat, lng]
    color: index % 2 === 0 ? '#3388ff' : '#ff6b6b',
    tooltip: `路径段 ${index + 1} (GCJ02)\\n距离: ${(segment.distance / 1000).toFixed(2)}公里\\n时间: ${Math.round(segment.duration / 60)}分钟${segment.instruction ? `\\n指引: ${segment.instruction.substring(0, 50)}...` : ''}`
  }));

  // 准备标记数据
  const waypointsWgs84 = points.map((point, index) => {
    const [wgs84Lng, wgs84Lat] = gcj02ToWgs84(point.longitude, point.latitude);

    // 构建详细的popup内容
    const photos = point.photo_urls ? point.photo_urls.split(',').map(p => p.trim()).filter(p => p) : [];
    const receiverNames = point.receiver_names || '';

    let popupContent = `<div style="min-width:250px;max-width:400px;">`;

    if (receiverNames) {
      popupContent += `<h4 style="margin:0 0 8px 0;color:#1f2937;font-size:14px;font-weight:600;">🏪 ${receiverNames}</h4>`;
    }

    if (point.address) {
      popupContent += `<p style="margin:4px 0;color:#4b5563;font-size:12px;">📍 ${point.address}</p>`;
    }

    if (photos.length > 0) {
      popupContent += `<div style="margin-top:8px;"><strong style="font-size:12px;">📷 照片(${photos.length}张):</strong></div>`;
      popupContent += `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(80px,1fr));gap:4px;margin-top:4px;">`;
      photos.forEach((photoUrl, idx) => {
        popupContent += `<img src="${photoUrl}" style="width:100%;height:80px;object-fit:cover;border-radius:4px;cursor:pointer;" onclick="window.open('${photoUrl}','_blank')" alt="照片${idx + 1}" />`;
      });
      popupContent += `</div>`;
    }

    popupContent += `</div>`;

    return {
      coordinates: [wgs84Lat, wgs84Lng],
      popup: popupContent,
      icon: {
        color: index === 0 ? 'green' : index === points.length - 1 ? 'red' : 'blue',
        icon: index === 0 ? 'play' : index === points.length - 1 ? 'stop' : 'info-sign'
      }
    };
  });

  const waypointsGcj02 = points.map((point, index) => {
    const photos = point.photo_urls ? point.photo_urls.split(',').map(p => p.trim()).filter(p => p) : [];
    const receiverNames = point.receiver_names || '';

    let popupContent = `<div style="min-width:250px;max-width:400px;">`;

    if (receiverNames) {
      popupContent += `<h4 style="margin:0 0 8px 0;color:#1f2937;font-size:14px;font-weight:600;">🏪 ${receiverNames}</h4>`;
    }

    if (point.address) {
      popupContent += `<p style="margin:4px 0;color:#4b5563;font-size:12px;">📍 ${point.address}</p>`;
    }

    if (photos.length > 0) {
      popupContent += `<div style="margin-top:8px;"><strong style="font-size:12px;">📷 照片(${photos.length}张):</strong></div>`;
      popupContent += `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(80px,1fr));gap:4px;margin-top:4px;">`;
      photos.forEach((photoUrl, idx) => {
        popupContent += `<img src="${photoUrl}" style="width:100%;height:80px;object-fit:cover;border-radius:4px;cursor:pointer;" onclick="window.open('${photoUrl}','_blank')" alt="照片${idx + 1}" />`;
      });
      popupContent += `</div>`;
    }

    popupContent += `</div>`;

    return {
      coordinates: [point.latitude, point.longitude],
      popup: popupContent,
      icon: {
        color: index === 0 ? 'green' : index === points.length - 1 ? 'red' : 'blue',
        icon: index === 0 ? 'play' : index === points.length - 1 ? 'stop' : 'info-sign'
      }
    };
  });

  // 统计信息
  const totalDistance = segments.reduce((sum, seg) => sum + seg.distance, 0);
  const totalDuration = segments.reduce((sum, seg) => sum + seg.duration, 0);
  const totalTolls = segments.reduce((sum, seg) => sum + (seg.tolls || 0), 0);

  return `
<!DOCTYPE html>
<html>
<head>
    <title>自动适配配送路径地图</title>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <script src="https://unpkg.com/leaflet-polylinedecorator@1.6.0/dist/leaflet.polylineDecorator.js"></script>
    <style>
        #map { height: 100vh; }
        .info-panel {
            position: fixed;
            top: 10px;
            left: 10px;
            width: 350px;
            background: white;
            border: 2px solid #ccc;
            border-radius: 5px;
            padding: 10px;
            z-index: 1000;
            font-family: Arial, sans-serif;
            font-size: 14px;
        }
    </style>
</head>
<body>
    <div id="map"></div>

    <div class="info-panel">
        <h3>🚚 SmartPod 配送路径</h3>
        <hr>
        <p><b>📏 总距离:</b> ${(totalDistance / 1000).toFixed(2)} 公里</p>
        <p><b>⏱️ 总时间:</b> ${Math.round(totalDuration / 60)} 分钟</p>
        <p><b>💰 总过路费:</b> ${totalTolls.toFixed(1)} 元</p>
        <p><b>🛤️ 路径段数:</b> ${segments.length}</p>
        <p><b>🔄 自动适配:</b> 切换底图自动转换坐标系</p>
    </div>

    <script>
        // 创建地图
        const map = L.map('map').setView([${centerLat}, ${centerLng}], 11);

        // 添加CartoDB图层（WGS84坐标系）
        const cartodbLayer = L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
            attribution: 'CartoDB',
            name: 'CartoDB Positron (WGS84)'
        }).addTo(map);

        // 添加高德地图图层（GCJ-02坐标系）
        const amapLayer = L.tileLayer('http://webrd02.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}', {
            attribution: '高德地图',
            name: '高德地图 (GCJ-02)'
        });

        // 图层控制
        const baseLayers = {
            'CartoDB Positron (WGS84)': cartodbLayer,
            '高德地图 (GCJ-02)': amapLayer
        };
        L.control.layers(baseLayers).addTo(map);

        // 路径和标记数据
        const routesWGS84 = ${JSON.stringify(routeDataWgs84)};
        const routesGCJ02 = ${JSON.stringify(routeDataGcj02)};
        const waypointsWGS84 = ${JSON.stringify(waypointsWgs84)};
        const waypointsGCJ02 = ${JSON.stringify(waypointsGcj02)};

        // 存储当前路径和标记
        let currentRoutes = [];
        let currentDecorators = [];
        let currentWaypoints = [];
        let currentCoordSystem = 'GCJ02';

        // 清理当前元素
        function clearCurrentElements() {
            currentRoutes.forEach(route => map.removeLayer(route));
            currentDecorators.forEach(decorator => map.removeLayer(decorator));
            currentWaypoints.forEach(waypoint => map.removeLayer(waypoint));
            currentRoutes = [];
            currentDecorators = [];
            currentWaypoints = [];
        }

        // 切换到WGS84
        function switchToWGS84() {
            clearCurrentElements();

            // 添加WGS84路径
            routesWGS84.forEach(routeData => {
                const polyline = L.polyline(routeData.coordinates, {
                    color: routeData.color,
                    weight: 5,
                    opacity: 0.8
                }).bindTooltip(routeData.tooltip);
                polyline.addTo(map);
                currentRoutes.push(polyline);

                // 添加方向箭头
                const decorator = L.polylineDecorator(polyline, {
                    patterns: [
                        {
                            offset: '5%',
                            repeat: 100,
                            symbol: L.Symbol.arrowHead({
                                pixelSize: 12,
                                polygon: false,
                                pathOptions: {
                                    stroke: true,
                                    color: routeData.color,
                                    weight: 3
                                }
                            })
                        }
                    ]
                }).addTo(map);
                currentDecorators.push(decorator);
            });

            // 添加WGS84标记
            waypointsWGS84.forEach(waypointData => {
                const marker = L.marker(waypointData.coordinates, {
                    icon: L.icon({
                        iconUrl: \`https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-\${waypointData.icon.color}.png\`,
                        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
                        iconSize: [25, 41],
                        iconAnchor: [12, 41],
                        popupAnchor: [1, -34],
                        shadowSize: [41, 41]
                    })
                }).bindPopup(waypointData.popup);
                marker.addTo(map);
                currentWaypoints.push(marker);
            });

            currentCoordSystem = 'WGS84';
        }

        // 切换到GCJ02
        function switchToGCJ02() {
            clearCurrentElements();

            // 添加GCJ02路径
            routesGCJ02.forEach(routeData => {
                const polyline = L.polyline(routeData.coordinates, {
                    color: routeData.color,
                    weight: 5,
                    opacity: 0.8
                }).bindTooltip(routeData.tooltip);
                polyline.addTo(map);
                currentRoutes.push(polyline);

                // 添加方向箭头
                const decorator = L.polylineDecorator(polyline, {
                    patterns: [
                        {
                            offset: '5%',
                            repeat: 100,
                            symbol: L.Symbol.arrowHead({
                                pixelSize: 12,
                                polygon: false,
                                pathOptions: {
                                    stroke: true,
                                    color: routeData.color,
                                    weight: 3
                                }
                            })
                        }
                    ]
                }).addTo(map);
                currentDecorators.push(decorator);
            });

            // 添加GCJ02标记
            waypointsGCJ02.forEach(waypointData => {
                const marker = L.marker(waypointData.coordinates, {
                    icon: L.icon({
                        iconUrl: \`https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-\${waypointData.icon.color}.png\`,
                        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
                        iconSize: [25, 41],
                        iconAnchor: [12, 41],
                        popupAnchor: [1, -34],
                        shadowSize: [41, 41]
                    })
                }).bindPopup(waypointData.popup);
                marker.addTo(map);
                currentWaypoints.push(marker);
            });

            currentCoordSystem = 'GCJ02';
        }

        // 监听图层变化
        map.on('baselayerchange', function(e) {
            console.log('底图切换:', e.name);

            if (e.name.includes('CartoDB') || e.name.includes('WGS84')) {
                if (currentCoordSystem !== 'WGS84') {
                    console.log('切换到WGS84坐标系');
                    switchToWGS84();
                }
            } else if (e.name.includes('高德') || e.name.includes('GCJ')) {
                if (currentCoordSystem !== 'GCJ02') {
                    console.log('切换到GCJ02坐标系');
                    switchToGCJ02();
                }
            }
        });

        // 默认初始化GCJ02（高德地图）
        switchToGCJ02();

        console.log('自动适配脚本已加载');
        console.log('WGS84路径数量:', routesWGS84.length);
        console.log('GCJ02路径数量:', routesGCJ02.length);
    </script>
</body>
</html>`;
}