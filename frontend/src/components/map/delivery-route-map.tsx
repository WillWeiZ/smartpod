'use client';

import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Polyline, Marker, Popup, Tooltip, useMap } from 'react-leaflet';
import { MapPin } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// 修复 Leaflet 默认图标问题
if (typeof window !== 'undefined') {
  delete (L.Icon.Default.prototype as any)._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
  });
}

interface GPSPoint {
  id: number;
  longitude: number;
  latitude: number;
  submit_time?: string;
  address?: string;
  name?: string;
}

interface DeliveryRouteMapProps {
  points?: GPSPoint[];
  driverName?: string;
  date?: string;
}

// 创建自定义图标
const createIcon = (color: string) => {
  return new L.Icon({
    iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-${color}.png`,
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41],
  });
};

// 自动调整地图视野以适应所有点
function FitBounds({ points }: { points: GPSPoint[] }) {
  const map = useMap();

  useEffect(() => {
    if (points && points.length > 0) {
      const bounds = L.latLngBounds(
        points.map(p => [p.latitude, p.longitude] as [number, number])
      );
      map.fitBounds(bounds, { padding: [50, 50] });
    }
  }, [points, map]);

  return null;
}

export function DeliveryRouteMap({ points = [], driverName, date }: DeliveryRouteMapProps) {
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  // 计算地图中心点
  const center: [number, number] = points.length > 0
    ? [points[0].latitude, points[0].longitude]
    : [39.99, 116.46];

  if (!isClient) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gray-100 rounded-lg">
        <p className="text-muted-foreground">地图加载中...</p>
      </div>
    );
  }

  // 如果没有数据，显示提示
  if (points.length === 0) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-gray-100 rounded-lg">
        <MapPin className="h-16 w-16 text-muted-foreground mb-4" />
        <p className="text-lg font-medium text-muted-foreground mb-2">暂无轨迹数据</p>
        <p className="text-sm text-muted-foreground">请选择司机和日期，然后点击"查看轨迹"</p>
      </div>
    );
  }

  // 将GPS点按时间排序，生成路径
  const sortedPoints = [...points].sort((a, b) => {
    if (!a.submit_time || !b.submit_time) return 0;
    return new Date(a.submit_time).getTime() - new Date(b.submit_time).getTime();
  });

  const routeCoordinates = sortedPoints.map(p => [p.latitude, p.longitude] as [number, number]);

  return (
    <div className="w-full h-full relative">
      <MapContainer
        center={center}
        zoom={13}
        style={{ height: '100%', width: '100%' }}
        className="rounded-lg z-0"
      >
        {/* OpenStreetMap 瓦片层 */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* 自动调整视野 */}
        <FitBounds points={sortedPoints} />

        {/* 绘制配送路径 */}
        {routeCoordinates.length > 1 && (
          <Polyline
            positions={routeCoordinates}
            pathOptions={{
              color: '#3388ff',
              weight: 4,
              opacity: 0.7,
            }}
          >
            <Tooltip sticky>
              {driverName ? `${driverName} - ` : ''}配送路径
              <br />
              共 {points.length} 个配送点
            </Tooltip>
          </Polyline>
        )}

        {/* 绘制配送点标记 */}
        {sortedPoints.map((point, index) => {
          let iconColor = 'blue';
          if (index === 0) iconColor = 'green'; // 起点
          if (index === sortedPoints.length - 1) iconColor = 'red'; // 终点

          return (
            <Marker
              key={point.id}
              position={[point.latitude, point.longitude]}
              icon={createIcon(iconColor)}
            >
              <Popup>
                <div className="text-sm">
                  <div className="font-semibold mb-1">
                    {index === 0 ? '🟢 起点' : index === sortedPoints.length - 1 ? '🔴 终点' : `📍 配送点 ${index + 1}`}
                  </div>
                  {point.address && (
                    <div className="text-muted-foreground mb-1">{point.address}</div>
                  )}
                  {point.submit_time && (
                    <div className="text-xs text-muted-foreground">
                      {new Date(point.submit_time).toLocaleString('zh-CN')}
                    </div>
                  )}
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>

      {/* 地图信息卡片 */}
      {driverName && (
        <div className="absolute top-4 right-4 bg-white p-3 rounded-lg shadow-lg z-[1000] text-sm">
          <div className="font-semibold">{driverName}</div>
          {date && <div className="text-muted-foreground text-xs">{date}</div>}
          <div className="mt-2 text-xs">
            <div>配送点: {points.length}</div>
          </div>
        </div>
      )}

      {/* 图例 */}
      <div className="absolute bottom-4 right-4 bg-white p-3 rounded-lg shadow-lg z-[1000] text-xs">
        <div className="font-semibold mb-2">图例</div>
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 rounded-full bg-green-500"></div>
            <span>起点</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 rounded-full bg-blue-500"></div>
            <span>配送点</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 rounded-full bg-red-500"></div>
            <span>终点</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-4 h-1 bg-[#3388ff]"></div>
            <span>路径</span>
          </div>
        </div>
      </div>
    </div>
  );
}