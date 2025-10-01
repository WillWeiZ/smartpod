'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  loadAmapScript,
  loadDrivingPlugin,
  createMapInstance,
  createMarker,
  createPolyline,
  createDrivingService,
  AMAP_CONFIG,
  type LngLatLike,
  type LngLatTuple,
  type AMapMarker,
  type AMapPolyline,
  type AMapMap,
  type AMapDrivingService,
  type AMapDrivingResult,
  type DrivingStatus,
  type AMapLngLat,
  createLngLat,
  decodePolyline,
} from '@/lib/amap';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MapPin, Navigation, Clock, Route } from 'lucide-react';

interface TrackPoint {
  id: number;
  longitude: number;
  latitude: number;
  timestamp?: string;
  address?: string;
  submit_time?: string;
}

interface AmapTrackProps {
  points: TrackPoint[];
  driverName?: string;
  date?: string;
  onPointClick?: (point: TrackPoint) => void;
}

const COORD_TOLERANCE = 1e-6;

const isValidCoordinate = (point: TrackPoint): boolean => {
  const lng = Number(point.longitude);
  const lat = Number(point.latitude);
  return Number.isFinite(lng) && Number.isFinite(lat) && lng >= -180 && lng <= 180 && lat >= -90 && lat <= 90;
};

const coordinateFromPoint = (point: TrackPoint): LngLatTuple => [Number(point.longitude), Number(point.latitude)];

const coordinatesEqual = (a: LngLatTuple, b: LngLatTuple): boolean =>
  Math.abs(a[0] - b[0]) <= COORD_TOLERANCE && Math.abs(a[1] - b[1]) <= COORD_TOLERANCE;

const extractTuple = (value: LngLatLike): LngLatTuple | null => {
  if (Array.isArray(value) && value.length >= 2) {
    const lng = Number(value[0]);
    const lat = Number(value[1]);
    return Number.isFinite(lng) && Number.isFinite(lat) ? [lng, lat] : null;
  }

  if (typeof value === 'object' && value !== null) {
    if ('lng' in value && 'lat' in value) {
      const candidate = value as { lng: number; lat: number };
      const lng = Number(candidate.lng);
      const lat = Number(candidate.lat);
      if (Number.isFinite(lng) && Number.isFinite(lat)) {
        return [lng, lat];
      }
    }

    if ('getLng' in value && 'getLat' in value) {
      const candidate = value as { getLng: () => number; getLat: () => number };
      const lng = Number(candidate.getLng());
      const lat = Number(candidate.getLat());
      if (Number.isFinite(lng) && Number.isFinite(lat)) {
        return [lng, lat];
      }
    }
  }

  return null;
};

const appendCoordinate = (target: LngLatTuple[], coordinate: LngLatTuple): void => {
  const [lng, lat] = coordinate;
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
    return;
  }

  const last = target[target.length - 1];
  if (!last || !coordinatesEqual(last, coordinate)) {
    target.push(coordinate);
  }
};

const toLngLatInstance = (point: TrackPoint) => createLngLat(Number(point.longitude), Number(point.latitude));

export function AmapTrack({ points, driverName, date, onPointClick }: AmapTrackProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<AMapMap | null>(null);
  const drivingRef = useRef<AMapDrivingService | null>(null);
  const markersRef = useRef<AMapMarker[]>([]);
  const polylineRef = useRef<AMapPolyline | null>(null);
  const updateIdRef = useRef(0);

  const [mapReady, setMapReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchRouteViaApi = useCallback(async (validPoints: TrackPoint[]): Promise<LngLatTuple[] | null> => {
    const payload = {
      points: validPoints.map((point) => ({
        lng: Number(point.longitude),
        lat: Number(point.latitude),
      })),
      strategy: 0,
    };

    try {
      const response = await fetch('/api/amap/route', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        return null;
      }

      const result = await response.json();

      if (!result.success || !result.data?.routes) {
        return null;
      }

      const coordinates: LngLatTuple[] = [];
      result.data.routes.forEach((route: { polyline?: string; fallback?: boolean }) => {
        if (route.fallback || !route.polyline) {
          return;
        }
        const decoded = decodePolyline(route.polyline);
        decoded.forEach((coord) => appendCoordinate(coordinates, coord));
      });

      return coordinates.length > 1 ? coordinates : null;
    } catch (apiError) {
      console.warn('后端路径规划调用失败:', apiError);
      return null;
    }
  }, []);

  const clearMap = useCallback(() => {
    const mapInstance = mapRef.current;
    if (!mapInstance) {
      markersRef.current = [];
      polylineRef.current = null;
      return;
    }

    if (markersRef.current.length > 0) {
      mapInstance.remove(markersRef.current);
      markersRef.current = [];
    }

    if (polylineRef.current) {
      mapInstance.remove(polylineRef.current);
      polylineRef.current = null;
    }
  }, []);

  const ensureDrivingService = useCallback(async () => {
    if (typeof window === 'undefined' || !window.AMap) {
      return;
    }

    if (drivingRef.current) {
      return;
    }

    try {
      await loadDrivingPlugin();
      const policy = window.AMap.DrivingPolicy?.LEAST_TIME;
      const options = policy ? { policy } : undefined;
      drivingRef.current = createDrivingService(mapRef.current ?? undefined, options);
    } catch (pluginError) {
      console.warn('驾车路径规划插件加载失败:', pluginError);
    }
  }, []);

  const adjustViewToRoute = useCallback(() => {
    const mapInstance = mapRef.current;
    if (!mapInstance) {
      return;
    }

    const overlays: Array<AMapMarker | AMapPolyline> = [...markersRef.current];
    if (polylineRef.current) {
      overlays.push(polylineRef.current);
    }

    if (overlays.length > 0) {
      mapInstance.setFitView(overlays, false, [20, 20, 20, 20]);
    }
  }, []);

  const fetchDrivingRoute = useCallback(
    async (validPoints: TrackPoint[]): Promise<LngLatTuple[]> => {
      const fallback = validPoints.map(coordinateFromPoint);

      const apiRoute = await fetchRouteViaApi(validPoints);
      if (apiRoute && apiRoute.length > 1) {
        return apiRoute;
      }

      if (typeof window === 'undefined') {
        return fallback;
      }

      await ensureDrivingService();

      if (!window.AMap || validPoints.length < 2 || !drivingRef.current) {
        return fallback;
      }

      return new Promise<LngLatTuple[]>((resolve) => {
        const service = drivingRef.current!;
        try {
          // 使用 any 类型断言,因为高德地图类型定义不完整
          (service as any).clear?.();
        } catch (clearError) {
          console.warn('清理驾车实例时出错:', clearError);
        }

        const handler = (status: DrivingStatus, result: AMapDrivingResult) => {
          if (status === 'complete' && result.routes && result.routes.length > 0) {
            const [route] = result.routes;
            const coordinates: LngLatTuple[] = [];

            route.steps.forEach((step) => {
              step.path.forEach((node) => {
                const tuple = extractTuple(node);
                if (tuple) {
                  appendCoordinate(coordinates, tuple);
                }
              });
            });

            if (coordinates.length > 1) {
              resolve(coordinates);
              return;
            }
          }

          resolve(fallback);
        };

        const path = validPoints.map(toLngLatInstance);

        try {
          // 使用 any 类型断言避免类型检查,因为高德地图类型定义不完整
          (service.search as any)(path, handler);
        } catch (routeError) {
          console.warn('驾车路径规划失败:', routeError);
          resolve(fallback);
        }
      });
    },
    [ensureDrivingService, fetchRouteViaApi],
  );

  const updateTrack = useCallback(async () => {
    const mapInstance = mapRef.current;
    if (!mapInstance) {
      return;
    }

    const currentUpdateId = updateIdRef.current + 1;
    updateIdRef.current = currentUpdateId;

    clearMap();

    if (points.length === 0) {
      setError('');
      return;
    }

    try {
      const validPoints = points.filter(isValidCoordinate);

      if (validPoints.length === 0) {
        setError('没有有效的GPS数据，请检查坐标格式');
        return;
      }

      const markerInstances = validPoints.map((point, index) => {
        const coordinate = coordinateFromPoint(point);
        const isStart = index === 0;
        const isEnd = index === validPoints.length - 1;
        let title = `配送点 ${index + 1}`;

        if (isStart) {
          title = '起点';
        } else if (isEnd) {
          title = '终点';
        }

        const marker = createMarker(coordinate, {
          title: `${title}\n时间: ${point.submit_time ? new Date(point.submit_time).toLocaleTimeString() : '未知'}\n地址: ${point.address || '未知'}`,
          icon: new window.AMap.Icon({
            size: new window.AMap.Size(20, 28),
            image: `https://webapi.amap.com/theme/v1.3/markers/n/mark_${isStart ? 'g' : isEnd ? 'r' : 'b'}.png`,
            imageSize: new window.AMap.Size(20, 28),
          }),
          extData: point,
        });

        marker.on('click', () => {
          onPointClick?.(point);
        });

        return marker;
      });

      if (updateIdRef.current !== currentUpdateId) {
        markerInstances.forEach((marker) => mapInstance.remove(marker));
        return;
      }

      markerInstances.forEach((marker) => mapInstance.add(marker));
      markersRef.current = markerInstances;

      await ensureDrivingService();

      const routeCoordinates = await fetchDrivingRoute(validPoints);

      if (updateIdRef.current !== currentUpdateId) {
        return;
      }

      if (routeCoordinates.length > 1) {
        const trackLine = createPolyline(routeCoordinates, {
          strokeColor: '#3366FF',
          strokeWeight: 4,
          strokeOpacity: 0.85,
          strokeStyle: 'solid',
        });
        mapInstance.add(trackLine);
        polylineRef.current = trackLine;
      } else {
        polylineRef.current = null;
      }

      setError('');
      adjustViewToRoute();
    } catch (err) {
      console.error('轨迹更新失败:', err);
      if (updateIdRef.current === currentUpdateId) {
        setError('轨迹加载失败');
      }
    }
  }, [adjustViewToRoute, clearMap, ensureDrivingService, fetchDrivingRoute, onPointClick, points]);

  const initializeMap = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      if (!mapContainerRef.current) {
        throw new Error('地图容器未找到');
      }

      await loadAmapScript();

      const mapInstance = createMapInstance(mapContainerRef.current, {
        center: AMAP_CONFIG.center,
        zoom: AMAP_CONFIG.zoom,
      });

      mapInstance.addControl(new window.AMap.Scale());
      mapInstance.addControl(new window.AMap.ToolBar({ position: 'RB' }));

      mapRef.current = mapInstance;
      setMapReady(true);

      await ensureDrivingService();
    } catch (err) {
      console.error('地图初始化失败:', err);
      setError('地图加载失败，请检查网络连接');
    } finally {
      setLoading(false);
    }
  }, [ensureDrivingService]);

  useEffect(() => {
    initializeMap();

    return () => {
      clearMap();
      if (mapRef.current) {
        mapRef.current.destroy();
        mapRef.current = null;
      }
      drivingRef.current = null;
    };
  }, [clearMap, initializeMap]);

  useEffect(() => {
    if (!mapReady) {
      return;
    }

    updateTrack();

    return () => {
      updateIdRef.current += 1;
    };
  }, [mapReady, points, updateTrack]);

  const fitView = useCallback(() => {
    adjustViewToRoute();
  }, [adjustViewToRoute]);

  const resetView = useCallback(() => {
    const mapInstance = mapRef.current;
    if (!mapInstance) {
      return;
    }
    mapInstance.setCenter(AMAP_CONFIG.center);
    mapInstance.setZoom(AMAP_CONFIG.zoom);
  }, []);

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <MapPin className="h-5 w-5" />
            <span>配送轨迹地图</span>
          </div>
          <div className="flex space-x-2">
            <Button size="sm" variant="outline" onClick={fitView}>
              <Navigation className="h-4 w-4 mr-1" />
              适应视野
            </Button>
            <Button size="sm" variant="outline" onClick={resetView}>
              <Route className="h-4 w-4 mr-1" />
              重置视野
            </Button>
          </div>
        </CardTitle>
        <CardDescription className="flex items-center space-x-4">
          {driverName && <span>司机: {driverName}</span>}
          {date && <span>日期: {date}</span>}
          {points.length > 0 && (
            <Badge variant="secondary">{points.filter(isValidCoordinate).length} 个GPS点</Badge>
          )}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="relative">
          <div ref={mapContainerRef} className="w-full h-96 rounded-lg overflow-hidden" style={{ minHeight: '400px' }} />

          {loading && (
            <div className="absolute inset-0 bg-background/80 flex items-center justify-center rounded-lg">
              <div className="text-center space-y-2">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto" />
                <div className="text-sm text-muted-foreground">正在加载地图...</div>
              </div>
            </div>
          )}

          {error && !loading && (
            <div className="absolute inset-0 bg-background/80 flex items-center justify-center rounded-lg">
              <div className="text-center space-y-2">
                <MapPin className="h-12 w-12 text-muted-foreground mx-auto" />
                <div className="text-sm text-destructive">{error}</div>
                <Button size="sm" onClick={initializeMap}>
                  重新加载
                </Button>
              </div>
            </div>
          )}
        </div>

        {points.length > 0 && !loading && !error && (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="flex items-center space-x-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span>起始: {new Date(points[0]?.submit_time || '').toLocaleTimeString()}</span>
            </div>
            <div className="flex items-center space-x-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span>结束: {new Date(points[points.length - 1]?.submit_time || '').toLocaleTimeString()}</span>
            </div>
            <div className="flex items-center space-x-2">
              <Route className="h-4 w-4 text-muted-foreground" />
              <span>总点数: {points.filter(isValidCoordinate).length}</span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
