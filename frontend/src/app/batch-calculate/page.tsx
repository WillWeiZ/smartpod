'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Play, CheckCircle, XCircle, AlertCircle, RefreshCw } from "lucide-react";

interface CalculationResult {
  driverId: string;
  date: string;
  success: boolean;
  segments?: number;
  totalDistance?: number;
  error?: string;
  message: string;
}

interface CalculationSummary {
  total_drivers: number;
  success_count: number;
  error_count: number;
  success_rate: number;
}

export default function BatchCalculatePage() {
  const [loading, setLoading] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [results, setResults] = useState<CalculationResult[]>([]);
  const [summary, setSummary] = useState<CalculationSummary | null>(null);
  const [error, setError] = useState<string>('');

  const fetchDriverData = async () => {
    try {
      setLoading(true);
      setError('');

      const response = await fetch('/api/amap/batch-calculate');
      const result = await response.json();

      if (result.success) {
        return result.data;
      } else {
        setError(result.error || '获取司机数据失败');
        return null;
      }
    } catch (error) {
      setError('网络请求失败');
      console.error('获取司机数据失败:', error);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const startBatchCalculation = async () => {
    try {
      setCalculating(true);
      setError('');
      setResults([]);
      setSummary(null);

      // 1. 获取司机数据
      const driverData = await fetchDriverData();
      if (!driverData) return;

      console.log('开始批量路径计算，共', driverData.driverRoutes.length, '个司机');

      // 2. 开始批量计算
      const response = await fetch('/api/amap/batch-calculate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          driverRoutes: driverData.driverRoutes
        })
      });

      const result = await response.json();

      if (result.success) {
        setResults(result.data.results);
        setSummary(result.data.summary);
        console.log('批量路径计算完成:', result.data.summary);
      } else {
        setError(result.error || '批量路径计算失败');
      }

    } catch (error) {
      setError('批量路径计算请求失败');
      console.error('批量路径计算失败:', error);
    } finally {
      setCalculating(false);
    }
  };

  const successResults = results.filter(r => r.success);
  const errorResults = results.filter(r => !r.success);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="border-b pb-6">
        <h1 className="text-4xl font-bold tracking-tight mb-2">批量路径计算</h1>
        <p className="text-muted-foreground text-lg">
          调用高德地图API计算所有司机的配送路径并保存到数据库
        </p>
      </div>

      {/* 控制面板 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Play className="h-5 w-5" />
            <span>路径计算控制</span>
          </CardTitle>
          <CardDescription>
            获取所有司机的GPS数据并调用高德地图API计算实际路径
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center space-x-4">
            <Button
              onClick={startBatchCalculation}
              disabled={loading || calculating}
              className="flex items-center space-x-2"
            >
              {calculating ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>计算中...</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  <span>开始批量计算</span>
                </>
              )}
            </Button>

            {loading && (
              <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>正在获取司机数据...</span>
              </div>
            )}
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* 进度和统计 */}
      {calculating && (
        <Card>
          <CardHeader>
            <CardTitle>计算进度</CardTitle>
            <CardDescription>
              正在调用高德地图API计算路径，请稍候...
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Progress value={50} className="w-full" />
            <p className="text-sm text-muted-foreground mt-2">
              为避免API限频，每段路径计算间隔1秒
            </p>
          </CardContent>
        </Card>
      )}

      {/* 结果统计 */}
      {summary && (
        <Card>
          <CardHeader>
            <CardTitle>计算结果统计</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold">{summary.total_drivers}</div>
                <div className="text-sm text-muted-foreground">总司机数</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">{summary.success_count}</div>
                <div className="text-sm text-muted-foreground">成功计算</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600">{summary.error_count}</div>
                <div className="text-sm text-muted-foreground">计算失败</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">{summary.success_rate}%</div>
                <div className="text-sm text-muted-foreground">成功率</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 详细结果 */}
      {results.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 成功结果 */}
          {successResults.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2 text-green-600">
                  <CheckCircle className="h-5 w-5" />
                  <span>成功计算 ({successResults.length})</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 max-h-96 overflow-y-auto">
                {successResults.map((result, index) => (
                  <div key={index} className="p-3 border rounded-lg bg-green-50">
                    <div className="flex justify-between items-center">
                      <div>
                        <div className="font-medium">{result.driverId}</div>
                        <div className="text-sm text-muted-foreground">{result.date}</div>
                      </div>
                      <div className="text-right">
                        <Badge variant="outline" className="bg-green-100">
                          {result.segments} 段
                        </Badge>
                        {result.totalDistance && (
                          <div className="text-xs text-muted-foreground mt-1">
                            {(result.totalDistance / 1000).toFixed(2)} km
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* 失败结果 */}
          {errorResults.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2 text-red-600">
                  <XCircle className="h-5 w-5" />
                  <span>计算失败 ({errorResults.length})</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 max-h-96 overflow-y-auto">
                {errorResults.map((result, index) => (
                  <div key={index} className="p-3 border rounded-lg bg-red-50">
                    <div className="flex justify-between items-center">
                      <div>
                        <div className="font-medium">{result.driverId}</div>
                        <div className="text-sm text-muted-foreground">{result.date}</div>
                      </div>
                      <div className="text-right">
                        <Badge variant="outline" className="bg-red-100">
                          失败
                        </Badge>
                        <div className="text-xs text-red-600 mt-1 max-w-xs truncate">
                          {result.error || result.message}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}