'use client';

import { useEffect, useRef } from 'react';

export function TestMap() {
  const mapContainer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const initMap = async () => {
      try {
        console.log('测试地图初始化开始...');
        console.log('API Key:', process.env.NEXT_PUBLIC_AMAP_API_KEY);

        if (!mapContainer.current) return;

        // 创建script标签加载高德地图
        const script = document.createElement('script');
        script.src = `https://webapi.amap.com/maps?v=2.0&key=${process.env.NEXT_PUBLIC_AMAP_API_KEY}`;
        script.onload = () => {
          console.log('高德地图加载成功');

          // 创建地图
          const map = new (window as any).AMap.Map(mapContainer.current, {
            center: [114.9669, 27.1138], // 吉安市中心
            zoom: 10
          });

          console.log('测试地图创建成功');

          // 添加一个测试标记
          const marker = new (window as any).AMap.Marker({
            position: [114.9669, 27.1138],
            title: '测试标记'
          });
          map.add(marker);
        };

        script.onerror = () => {
          console.error('高德地图加载失败');
        };

        document.head.appendChild(script);
      } catch (error) {
        console.error('测试地图初始化失败:', error);
      }
    };

    initMap();
  }, []);

  return (
    <div style={{ width: '100%', height: '400px' }}>
      <div ref={mapContainer} style={{ width: '100%', height: '100%' }} />
    </div>
  );
}