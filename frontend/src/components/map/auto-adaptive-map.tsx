'use client';

import { useState, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapPin, Navigation, Clock, Route, Download, Maximize2 } from "lucide-react";
import {
  TrackPoint,
  RouteSegment,
  getAmapRoute,
  generateAutoAdaptiveMapHtml,
  AutoAdaptiveMapConfig
} from '@/lib/auto-adaptive-map';

interface AutoAdaptiveMapProps {
  points: TrackPoint[];
  driverName?: string;
  date?: string;
  onPointClick?: (point: TrackPoint) => void;
  config?: Partial<AutoAdaptiveMapConfig>;
}

export function AutoAdaptiveMap({
  points,
  driverName,
  date,
  onPointClick,
  config = {}
}: AutoAdaptiveMapProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [segments, setSegments] = useState<RouteSegment[]>([]);
  const [mapHtml, setMapHtml] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [showInline, setShowInline] = useState(true); // 直接显示地图

  // 默认配置
  const mapConfig: AutoAdaptiveMapConfig = {
    apiKey: process.env.NEXT_PUBLIC_AMAP_API_KEY || '0ba5d2b38bed74cf065fa4474586c3ca',
    center: [25.8416, 114.8742],
    zoom: 11,
    ...config
  };

  // 处理路径规划
  const generateRoute = useCallback(async () => {
    if (points.length < 2) {
      setError('至少需要2个配送点才能生成路径');
      return;
    }

    setLoading(true);
    setError('');

    try {
      console.log('开始生成自动适配路径，共', points.length, '个点');

      // 获取路径规划
      const routeSegments = await getAmapRoute(points, mapConfig.apiKey);

      if (routeSegments.length === 0) {
        throw new Error('无法获取路径规划数据');
      }

      setSegments(routeSegments);

      // 生成自动适配地图HTML
      const htmlContent = generateAutoAdaptiveMapHtml(routeSegments, points);
      setMapHtml(htmlContent);

      console.log('自动适配路径生成成功，共', routeSegments.length, '个路径段');
    } catch (err) {
      console.error('路径生成失败:', err);
      setError(err instanceof Error ? err.message : '路径生成失败');
    } finally {
      setLoading(false);
    }
  }, [points, mapConfig]);

  // 下载HTML文件
  const downloadMap = useCallback(() => {
    if (!mapHtml) return;

    const blob = new Blob([mapHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SmartPod自适应地图_${driverName || '配送路径'}_${date || new Date().toISOString().split('T')[0]}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [mapHtml, driverName, date]);

  // 预览地图
  const previewMap = useCallback(() => {
    if (!mapHtml) return;

    const blob = new Blob([mapHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
  }, [mapHtml]);

  // 统计信息
  const totalDistance = segments.reduce((sum, seg) => sum + seg.distance, 0);
  const totalDuration = segments.reduce((sum, seg) => sum + seg.duration, 0);
  const totalTolls = segments.reduce((sum, seg) => sum + (seg.tolls || 0), 0);

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <MapPin className="h-5 w-5" />
            <span>自动适配配送地图</span>
          </div>
          <div className="flex space-x-2">
            <Button
              size="sm"
              onClick={generateRoute}
              disabled={loading || points.length < 2}
            >
              <Route className="h-4 w-4 mr-1" />
              {loading ? '生成中...' : '生成路径'}
            </Button>
            {mapHtml && (
              <>
                <Button size="sm" variant="outline" onClick={previewMap}>
                  <Maximize2 className="h-4 w-4 mr-1" />
                  全屏
                </Button>
                <Button size="sm" variant="outline" onClick={downloadMap}>
                  <Download className="h-4 w-4 mr-1" />
                  下载
                </Button>
              </>
            )}
          </div>
        </CardTitle>
        <CardDescription className="flex items-center space-x-4">
          {driverName && <span>司机: {driverName}</span>}
          {date && <span>日期: {date}</span>}
          {points.length > 0 && (
            <Badge variant="secondary">{points.length} 个配送点</Badge>
          )}
          {segments.length > 0 && (
            <Badge variant="outline">{segments.length} 个路径段</Badge>
          )}
        </CardDescription>
      </CardHeader>

      <CardContent>
        {/* 加载状态 */}
        {loading && (
          <div className="flex items-center justify-center py-8">
            <div className="text-center space-y-2">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto" />
              <div className="text-sm text-muted-foreground">正在生成自动适配路径...</div>
            </div>
          </div>
        )}

        {/* 错误信息 */}
        {error && !loading && (
          <div className="flex items-center justify-center py-8">
            <div className="text-center space-y-2">
              <MapPin className="h-12 w-12 text-muted-foreground mx-auto" />
              <div className="text-sm text-destructive">{error}</div>
              <Button size="sm" onClick={generateRoute}>
                重新生成
              </Button>
            </div>
          </div>
        )}

        {/* 成功状态 */}
        {segments.length > 0 && !loading && !error && (
          <div className="space-y-4">
            {/* 内联显示地图 */}
            {showInline && mapHtml && (
              <div className="w-full border rounded-lg overflow-hidden">
                <iframe
                  srcDoc={mapHtml}
                  className="w-full h-[600px] border-0"
                  title="配送路径地图"
                  sandbox="allow-scripts allow-same-origin"
                />
              </div>
            )}

            {/* 统计信息 */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
              <div className="flex items-center space-x-2">
                <Route className="h-4 w-4 text-muted-foreground" />
                <span>总距离: {(totalDistance / 1000).toFixed(2)}km</span>
              </div>
              <div className="flex items-center space-x-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <span>总时间: {Math.round(totalDuration / 60)}分钟</span>
              </div>
              <div className="flex items-center space-x-2">
                <Navigation className="h-4 w-4 text-muted-foreground" />
                <span>过路费: ¥{totalTolls.toFixed(1)}</span>
              </div>
              <div className="flex items-center space-x-2">
                <MapPin className="h-4 w-4 text-muted-foreground" />
                <span>路径段: {segments.length}段</span>
              </div>
            </div>

            {/* 路径详情 */}
            <div className="space-y-2">
              <h4 className="font-medium">路径详情</h4>
              <div className="max-h-40 overflow-y-auto space-y-1">
                {segments.map((segment, index) => (
                  <div key={index} className="p-2 border rounded text-xs">
                    <div className="font-medium">
                      段{index + 1}: {segment.start.name || segment.start.address || `点${segment.start.id}`}
                      → {segment.end.name || segment.end.address || `点${segment.end.id}`}
                    </div>
                    <div className="text-muted-foreground">
                      距离: {(segment.distance / 1000).toFixed(2)}km |
                      时间: {Math.round(segment.duration / 60)}分钟
                      {segment.tolls ? ` | 过路费: ¥${segment.tolls.toFixed(1)}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 操作提示 */}
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-sm text-blue-800">
                💡 <strong>使用提示:</strong> 点击&quot;预览&quot;按钮打开地图，在右上角切换底图可自动适配坐标系。
                下载的HTML文件可以独立使用，支持离线查看。
              </p>
            </div>
          </div>
        )}

        {/* 空状态 */}
        {points.length === 0 && !loading && (
          <div className="text-center py-8">
            <Badge variant="outline">请选择配送数据</Badge>
          </div>
        )}

        {/* 数据不足 */}
        {points.length === 1 && !loading && (
          <div className="text-center py-8">
            <Badge variant="outline">至少需要2个配送点</Badge>
          </div>
        )}
      </CardContent>
    </Card>
  );
}