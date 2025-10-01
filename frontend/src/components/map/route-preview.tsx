'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  loadAmapScript,
  createMapInstance,
  createMarker,
  createPolyline,
  AMAP_CONFIG,
  type AMapMap,
  type AMapMarker,
  type AMapPolyline,
  type LngLatTuple,
} from '@/lib/amap';

interface RoutePreviewProps {
  coordinates: LngLatTuple[];
  showMarkers?: boolean;
}

const hasValidCoordinates = (coordinates: LngLatTuple[]): boolean =>
  coordinates.length >= 2 && coordinates.every(([lng, lat]) => Number.isFinite(lng) && Number.isFinite(lat));

export function RoutePreview({ coordinates, showMarkers = true }: RoutePreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<AMapMap | null>(null);
  const markersRef = useRef<AMapMarker[]>([]);
  const polylineRef = useRef<AMapPolyline | null>(null);
  const [ready, setReady] = useState(false);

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

  useEffect(() => {
    const initialize = async () => {
      if (!containerRef.current) {
        return;
      }

      await loadAmapScript();
      const mapInstance = createMapInstance(containerRef.current, {
        center: AMAP_CONFIG.center,
        zoom: AMAP_CONFIG.zoom,
      });

      mapInstance.addControl(new window.AMap.Scale());
      mapInstance.addControl(new window.AMap.ToolBar({ position: 'RB' }));

      mapRef.current = mapInstance;
      setReady(true);
    };

    initialize();

    return () => {
      clearMap();
      if (mapRef.current) {
        mapRef.current.destroy();
        mapRef.current = null;
      }
      setReady(false);
    };
  }, [clearMap]);

  useEffect(() => {
    if (!ready) {
      return;
    }

    const mapInstance = mapRef.current;
    if (!mapInstance) {
      return;
    }

    clearMap();

    if (!hasValidCoordinates(coordinates)) {
      return;
    }

    if (showMarkers) {
      const startMarker = createMarker(coordinates[0], {
        title: '起点',
        icon: new window.AMap.Icon({
          size: new window.AMap.Size(20, 28),
          image: 'https://webapi.amap.com/theme/v1.3/markers/n/mark_g.png',
          imageSize: new window.AMap.Size(20, 28),
        }),
      });

      const endMarker = createMarker(coordinates[coordinates.length - 1], {
        title: '终点',
        icon: new window.AMap.Icon({
          size: new window.AMap.Size(20, 28),
          image: 'https://webapi.amap.com/theme/v1.3/markers/n/mark_r.png',
          imageSize: new window.AMap.Size(20, 28),
        }),
      });

      markersRef.current = [startMarker, endMarker];
      mapInstance.add(markersRef.current);
    }

    const line = createPolyline(coordinates, {
      strokeColor: '#108ee9',
      strokeWeight: 5,
      strokeOpacity: 0.85,
      strokeStyle: 'solid',
    });

    polylineRef.current = line;
    mapInstance.add(line);
    mapInstance.setFitView(showMarkers ? [...markersRef.current, line] : [line], false, [20, 20, 20, 20]);
  }, [clearMap, coordinates, ready, showMarkers]);

  return <div ref={containerRef} className="w-full h-80 rounded-lg border border-muted" />;
}
