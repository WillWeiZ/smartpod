'use client';

import { useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RoutePreview } from '@/components/map/route-preview';
import { decodePolyline, type LngLatTuple } from '@/lib/amap';

interface ParsedPoint {
  lng: number;
  lat: number;
}

const DEFAULT_POINTS = [
  '114.9669,27.1138',
  '115.0031,27.0982',
  '115.0415,27.0906',
  '115.0917,27.0882',
];

const toPoint = (value: string): ParsedPoint | null => {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const [lngStr, latStr] = trimmed.split(',');
  const lng = Number(lngStr);
  const lat = Number(latStr);
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
    return null;
  }

  return { lng, lat };
};

const parseInput = (input: string): ParsedPoint[] => {
  const lines = input.split('\n');
  const points: ParsedPoint[] = [];

  lines.forEach((line) => {
    const point = toPoint(line);
    if (point) {
      points.push(point);
    }
  });

  return points;
};

const fallbackPolylineFromPoints = (points: ParsedPoint[]): LngLatTuple[] =>
  points.map((point) => [point.lng, point.lat]);

export default function AmapRouteTestPage() {
  const [rawInput, setRawInput] = useState(DEFAULT_POINTS.join('\n'));
  const [strategy, setStrategy] = useState('0');
  const [coordinates, setCoordinates] = useState<LngLatTuple[]>([]);
  const [logs, setLogs] = useState<string>('');
  const [responseData, setResponseData] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const parsedPoints = useMemo(() => parseInput(rawInput), [rawInput]);

  const handleSubmit = async () => {
    if (parsedPoints.length < 2) {
      setError('请输入至少两个经纬度坐标，格式为 lng,lat');
      setCoordinates([]);
      return;
    }

    setError('');
    setLoading(true);
    setLogs('调用开始...');
    setResponseData(null);

    try {
      const res = await fetch('/api/amap/route', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          points: parsedPoints,
          strategy: Number(strategy) || 0,
        }),
      });

      const json = await res.json();
      setResponseData(json);

      if (!res.ok || !json.success) {
        const reason = json.error || '调用失败';
        setError(reason);
        setCoordinates(fallbackPolylineFromPoints(parsedPoints));
        setLogs((prev) => `${prev}\n接口返回错误: ${reason}`);
        return;
      }

      const routeSegments = json.data?.routes ?? [];
      const decoded: LngLatTuple[] = [];

      routeSegments.forEach((segment: { polyline?: string; fallback?: boolean }) => {
        if (segment.fallback || !segment.polyline) {
          return;
        }
        const coords = decodePolyline(segment.polyline);
        coords.forEach((coord) => {
          if (decoded.length === 0 || decoded[decoded.length - 1][0] !== coord[0] || decoded[decoded.length - 1][1] !== coord[1]) {
            decoded.push(coord);
          }
        });
      });

      if (decoded.length === 0) {
        setLogs((prev) => `${prev}\n未返回 polyline，使用原始坐标渲染。`);
        setCoordinates(fallbackPolylineFromPoints(parsedPoints));
      } else {
        setCoordinates(decoded);
        setLogs((prev) => `${prev}\n成功解析 polyline，共 ${decoded.length} 个点。`);
      }
    } catch (invokeError) {
      console.error('调用路径规划失败:', invokeError);
      setError('调用路径规划失败，请检查控制台日志');
      setCoordinates(fallbackPolylineFromPoints(parsedPoints));
      setLogs((prev) => `${prev}\n调用异常: ${String(invokeError)}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>高德路径规划测试</CardTitle>
          <CardDescription>输入一组经纬度，通过后端 API 验证路径规划结果。</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium text-foreground">经纬度列表 (lng,lat，每行一组)</label>
            <textarea
              className="mt-2 w-full h-32 rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              value={rawInput}
              onChange={(event) => setRawInput(event.target.value)}
            />
            <div className="mt-1 text-xs text-muted-foreground">当前已解析 {parsedPoints.length} 个坐标点。</div>
          </div>

          <div>
            <label className="text-sm font-medium text-foreground">路径策略 (0-速度优先, 1-费用最少, 2-距离最短 等)</label>
            <Input value={strategy} onChange={(event) => setStrategy(event.target.value)} className="mt-2 w-32" />
          </div>

          <div className="flex gap-3">
            <Button onClick={handleSubmit} disabled={loading}>
              {loading ? '调用中...' : '调用路径规划 API'}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setRawInput(DEFAULT_POINTS.join('\n'));
                setStrategy('0');
                setCoordinates([]);
                setResponseData(null);
                setLogs('已重置默认示例。');
                setError('');
              }}
            >
              重置示例
            </Button>
          </div>

          {error && <div className="text-sm text-destructive">{error}</div>}
          {logs && <pre className="max-h-40 overflow-auto rounded bg-muted p-3 text-xs whitespace-pre-wrap">{logs.trim()}</pre>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>路线预览</CardTitle>
          <CardDescription>成功调用后将在下方展示 polyline 结果。</CardDescription>
        </CardHeader>
        <CardContent>
          {coordinates.length >= 2 ? (
            <RoutePreview coordinates={coordinates} />
          ) : (
            <div className="text-sm text-muted-foreground">尚未生成路线。请先调用路径规划。</div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>原始响应数据</CardTitle>
          <CardDescription>用于调试接口返回。</CardDescription>
        </CardHeader>
        <CardContent>
          {responseData ? (
            <pre className="max-h-80 overflow-auto rounded bg-muted p-3 text-xs whitespace-pre-wrap">
              {JSON.stringify(responseData, null, 2)}
            </pre>
          ) : (
            <div className="text-sm text-muted-foreground">暂无响应数据。</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
