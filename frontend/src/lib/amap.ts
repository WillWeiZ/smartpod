// 高德地图配置和工具函数

export type LngLatTuple = [number, number];

export interface AMapLngLat {
  getLng: () => number;
  getLat: () => number;
  toString?: () => string;
}

export type LngLatLike =
  | LngLatTuple
  | { lng: number; lat: number }
  | { getLng: () => number; getLat: () => number }
  | AMapLngLat;

export type DrivingStatus = 'complete' | 'error' | 'no_data';

export interface AMapSize {
  width?: number;
  height?: number;
}

export interface AMapIcon {
  setImageSize?: (size: AMapSize) => void;
}

export interface AMapMarker {
  on: (event: string, handler: () => void) => void;
}

export interface AMapPolyline {
  getPath?: () => LngLatTuple[];
}

export interface AMapMap {
  add: (overlay: AMapMarker | AMapPolyline | Array<AMapMarker | AMapPolyline>) => void;
  remove: (overlay: AMapMarker | AMapPolyline | Array<AMapMarker | AMapPolyline>) => void;
  setFitView: (overlays?: Array<AMapMarker | AMapPolyline>, immediate?: boolean, avoid?: [number, number, number, number]) => void;
  setCenter: (center: LngLatTuple) => void;
  setZoom: (zoom: number) => void;
  destroy: () => void;
  addControl: (control: unknown) => void;
}

export interface AMapDrivingStep {
  path: LngLatLike[];
}

export interface AMapDrivingRoute {
  steps: AMapDrivingStep[];
}

export interface AMapDrivingResult {
  routes?: AMapDrivingRoute[];
}

export interface DrivingOptions {
  waypoints?: LngLatLike[];
  strategy?: string | number;
  extensions?: 'base' | 'all';
}

export interface AMapDrivingService {
  search: (
    origin: LngLatLike,
    destination: LngLatLike,
    opts: DrivingOptions | ((status: DrivingStatus, result: AMapDrivingResult) => void),
    cb?: (status: DrivingStatus, result: AMapDrivingResult) => void
  ) => void;
}

export interface AMapGeocoderResult {
  regeocode?: {
    formattedAddress?: string;
  };
}

export type GeocoderStatus = 'complete' | 'error' | 'no_data';

export const AMAP_CONFIG = {
  key: process.env.NEXT_PUBLIC_AMAP_API_KEY || '',
  version: '2.0',
  plugins: ['AMap.Scale', 'AMap.ToolBar', 'AMap.Polyline', 'AMap.Marker', 'AMap.Driving'],
  // 默认地图中心（江西省吉安市）
  center: [114.9669, 27.1138] as LngLatTuple,
  zoom: 10
};

// 动态加载高德地图API
export const loadAmapScript = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('Window object not available'));
      return;
    }

    if (window.AMap) {
      resolve();
      return;
    }

    const script = document.createElement('script');
    script.type = 'text/javascript';
    script.src = `https://webapi.amap.com/maps?v=${AMAP_CONFIG.version}&key=${AMAP_CONFIG.key}&plugin=${AMAP_CONFIG.plugins.join(',')}`;
    script.async = true;

    script.onload = () => {
      if (window.AMap) {
        resolve();
      } else {
        reject(new Error('高德地图加载失败'));
      }
    };

    script.onerror = () => {
      reject(new Error('高德地图脚本加载失败'));
    };

    document.head.appendChild(script);
  });
};

// 创建地图实例
export const createMapInstance = (container: string | HTMLElement, options?: Record<string, unknown>): AMapMap => {
  if (!window.AMap) {
    throw new Error('高德地图API未加载');
  }

  const defaultOptions = {
    center: AMAP_CONFIG.center,
    zoom: AMAP_CONFIG.zoom,
    resizeEnable: true,
    rotateEnable: true,
    pitchEnable: true,
    zoom3d: true,
    viewMode: '3D'
  };

  return new window.AMap.Map(container, { ...defaultOptions, ...options });
};

// 创建标记点
export const createMarker = (position: LngLatTuple, options?: Record<string, unknown>): AMapMarker => {
  if (!window.AMap) {
    throw new Error('高德地图API未加载');
  }

  const defaultOptions = {
    position,
    title: '配送点',
    icon: new window.AMap.Icon({
      size: new window.AMap.Size(25, 34),
      image: 'https://webapi.amap.com/theme/v1.3/markers/n/mark_b.png',
      imageSize: new window.AMap.Size(25, 34)
    })
  };

  return new window.AMap.Marker({ ...defaultOptions, ...options });
};

// 创建路径线
export const createPolyline = (path: LngLatTuple[], options?: Record<string, unknown>): AMapPolyline => {
  if (!window.AMap) {
    throw new Error('高德地图API未加载');
  }

  const defaultOptions = {
    path,
    strokeColor: '#3366FF',
    strokeWeight: 6,
    strokeOpacity: 0.8,
    strokeStyle: 'solid'
  };

  return new window.AMap.Polyline({ ...defaultOptions, ...options });
};

// 格式化GPS坐标（确保是高德地图坐标系）
export const formatCoordinates = (lng: number, lat: number): LngLatTuple => {
  return [lng, lat];
};

// 地址逆地理编码
export const reverseGeocode = async (lng: number, lat: number): Promise<string> => {
  try {
    return new Promise((resolve, reject) => {
      if (!window.AMap) {
        reject(new Error('高德地图API未加载'));
        return;
      }

      const geocoder = new window.AMap.Geocoder();
      geocoder.getAddress([lng, lat], (status: GeocoderStatus, result: AMapGeocoderResult) => {
        if (status === 'complete' && result.regeocode?.formattedAddress) {
          resolve(result.regeocode.formattedAddress);
        } else {
          reject(new Error('地址解析失败'));
        }
      });
    });
  } catch (error) {
    console.error('逆地理编码失败:', error);
    return '地址解析失败';
  }
};

export const loadDrivingPlugin = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    if (!window.AMap) {
      reject(new Error('高德地图API未加载'));
      return;
    }

    if (window.AMap.Driving) {
      resolve();
      return;
    }

    window.AMap.plugin('AMap.Driving', () => {
      resolve();
    });
  });
};

export const createDrivingService = (
  mapInstance?: AMapMap,
  options?: Record<string, unknown>
): AMapDrivingService => {
  if (!window.AMap || !window.AMap.Driving) {
    throw new Error('高德地图驾车服务不可用');
  }

  const defaultOptions = {
    showTraffic: false,
    hideMarkers: true,
    extensions: 'all' as const,
    map: mapInstance,
  };

  return new window.AMap.Driving({ ...defaultOptions, ...options });
};

export const createLngLat = (lng: number, lat: number): AMapLngLat => {
  if (!window.AMap) {
    throw new Error('高德地图API未加载');
  }
  return new window.AMap.LngLat(lng, lat);
};

const appendUniqueCoordinate = (target: LngLatTuple[], coordinate: LngLatTuple) => {
  const [lng, lat] = coordinate;
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
    return;
  }

  const last = target[target.length - 1];
  if (!last || last[0] !== lng || last[1] !== lat) {
    target.push([lng, lat]);
  }
};

export const decodePolyline = (polyline: string): LngLatTuple[] => {
  const coordinates: LngLatTuple[] = [];
  if (!polyline) {
    return coordinates;
  }

  polyline.split(';').forEach((segment) => {
    const [lngStr, latStr] = segment.split(',');
    const lng = Number(lngStr);
    const lat = Number(latStr);
    if (Number.isFinite(lng) && Number.isFinite(lat)) {
      appendUniqueCoordinate(coordinates, [lng, lat]);
    }
  });

  return coordinates;
};

// 类型定义
declare global {
  interface Window {
    AMap: {
      Map: new (container: string | HTMLElement, options: Record<string, unknown>) => AMapMap;
      Marker: new (options: Record<string, unknown>) => AMapMarker;
      Polyline: new (options: Record<string, unknown>) => AMapPolyline;
      Icon: new (options: Record<string, unknown>) => AMapIcon;
      Size: new (width: number, height: number) => AMapSize;
      Scale: new () => unknown;
      ToolBar: new (options?: Record<string, unknown>) => unknown;
      Geocoder: new (options?: Record<string, unknown>) => {
        getAddress: (location: LngLatLike, callback: (status: GeocoderStatus, result: AMapGeocoderResult) => void) => void;
      };
      Driving?: new (options?: Record<string, unknown>) => AMapDrivingService;
      DrivingPolicy?: Record<string, unknown>;
      LngLat: new (lng: number, lat: number) => AMapLngLat;
      plugin: (plugins: string | string[], callback: () => void) => void;
    };
  }
}

export interface MapPoint {
  lng: number;
  lat: number;
  address?: string;
  timestamp?: string;
}

export interface TrackSegment {
  start: MapPoint;
  end: MapPoint;
  distance?: number;
  duration?: number;
}
