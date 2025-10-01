'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FileText, Download, Calculator, Users, Eye } from "lucide-react";
import { AutoAdaptiveMap } from "@/components/map/auto-adaptive-map";
import type { TrackPoint } from "@/lib/auto-adaptive-map";

interface FreightCalculation {
  id: number;
  driver_id: string;
  calculation_date: string;
  segment_order?: number;
  start_location?: string;
  end_location?: string;
  distance_km?: number;
  base_fee?: number;
  fuel_cost?: number;
  toll_fee?: number;
  driver_wage?: number;
  total_fee?: number;
}

interface ReportSummary {
  driver_id: string;
  calculation_date: string;
  total_distance: number;
  total_fee: number;
  segment_count: number;
}

export default function ReportsPage() {
  const [calculations, setCalculations] = useState<FreightCalculation[]>([]);
  const [summary, setSummary] = useState<ReportSummary[]>([]);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [selectedDriver, setSelectedDriver] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [trackPoints, setTrackPoints] = useState<TrackPoint[]>([]);

  useEffect(() => {
    fetchDrivers();
    fetchCalculations();
  }, []);

  useEffect(() => {
    if (selectedDriver || selectedDate) {
      fetchCalculations();
    }
  }, [selectedDriver, selectedDate]);

  const fetchDrivers = async () => {
    try {
      const response = await fetch('/api/statistics');
      const result = await response.json();
      if (result.success && result.data.topDrivers) {
        setDrivers(result.data.topDrivers);
      }
    } catch (error) {
      console.error('获取司机列表失败:', error);
    }
  };

  const fetchCalculations = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (selectedDriver) params.append('driver_id', selectedDriver);
      if (selectedDate) params.append('date', selectedDate);

      const response = await fetch(`/api/freight/calculate?${params}`);
      const result = await response.json();

      if (result.success) {
        setCalculations(result.data.calculations || []);
        setSummary(result.data.summary || []);
      }
    } catch (error) {
      console.error('获取计算结果失败:', error);
    } finally {
      setLoading(false);
    }
  };

  // 获取GPS轨迹点
  const fetchTrackPoints = async () => {
    if (!selectedDriver || !selectedDate) {
      setTrackPoints([]);
      return;
    }

    try {
      const params = new URLSearchParams({
        driver_id: selectedDriver,
        date: selectedDate
      });

      const response = await fetch(`/api/records?${params}`);
      const result = await response.json();

      if (result.success && result.data) {
        // 转换为TrackPoint格式
        const points: TrackPoint[] = result.data.map((record: any) => ({
          id: record.id,
          longitude: record.longitude,
          latitude: record.latitude,
          address: record.address,
          name: record.name,
          submit_time: record.submit_time
        }));
        setTrackPoints(points);
      }
    } catch (error) {
      console.error('获取轨迹数据失败:', error);
      setTrackPoints([]);
    }
  };

  // 当司机或日期变化时,获取轨迹数据
  useEffect(() => {
    if (selectedDriver && selectedDate) {
      fetchTrackPoints();
    } else {
      setTrackPoints([]);
    }
  }, [selectedDriver, selectedDate]);

  const exportReport = () => {
    const csvData = [
      ['司机ID', '日期', '起始地点', '结束地点', '距离(km)', '基础费用', '油费', '过路费', '司机工资', '总费用'],
      ...calculations.map(calc => [
        calc.driver_id,
        calc.calculation_date,
        calc.start_location || '',
        calc.end_location || '',
        calc.distance_km || 0,
        calc.base_fee || 0,
        calc.fuel_cost || 0,
        calc.toll_fee || 0,
        calc.driver_wage || 0,
        calc.total_fee || 0
      ])
    ];

    const csv = csvData.map(row => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `运费计算报表_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const selectedDriverInfo = drivers.find(d => d.driver_id === selectedDriver);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">报表管理</h1>
          <p className="text-muted-foreground">
            查看和导出运费计算报表
          </p>
        </div>
        <Button onClick={exportReport} variant="outline" disabled={calculations.length === 0}>
          <Download className="h-4 w-4 mr-2" />
          导出报表
        </Button>
      </div>

      {/* Filter Controls */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <FileText className="h-5 w-5" />
            <span>报表筛选</span>
          </CardTitle>
          <CardDescription>
            选择司机和日期来查看运费计算报表
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-sm font-medium mb-2 block">选择司机</label>
              <Select value={selectedDriver || "all"} onValueChange={(value) => setSelectedDriver(value === "all" ? "" : value)}>
                <SelectTrigger>
                  <SelectValue placeholder="所有司机" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">所有司机</SelectItem>
                  {drivers.map((driver) => (
                    <SelectItem key={driver.driver_id} value={driver.driver_id}>
                      {`司机${driver.driver_id.slice(-4)}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">选择日期</label>
              <Input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                placeholder="所有日期"
              />
            </div>

            <div className="flex items-end">
              <Button
                onClick={fetchCalculations}
                disabled={loading}
                className="w-full"
              >
                <Eye className="h-4 w-4 mr-2" />
                {loading ? '加载中...' : '查看报表'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      {summary.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">计算记录</CardTitle>
              <Calculator className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{calculations.length}</div>
              <p className="text-xs text-muted-foreground">分段计算数</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">总距离</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {calculations.reduce((sum, calc) => sum + (calc.distance_km || 0), 0).toFixed(1)}km
              </div>
              <p className="text-xs text-muted-foreground">累计配送距离</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">总费用</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                ¥{calculations.reduce((sum, calc) => sum + (calc.total_fee || 0), 0).toFixed(2)}
              </div>
              <p className="text-xs text-muted-foreground">累计运费</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">平均费用</CardTitle>
              <Calculator className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                ¥{calculations.length > 0
                  ? (calculations.reduce((sum, calc) => sum + (calc.total_fee || 0), 0) / calculations.length).toFixed(2)
                  : '0.00'
                }
              </div>
              <p className="text-xs text-muted-foreground">平均单段费用</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* 地图显示 */}
      {selectedDriver && selectedDate && trackPoints.length > 0 && (
        <AutoAdaptiveMap
          points={trackPoints}
          driverName={`司机${selectedDriver.slice(-4)}`}
          date={selectedDate}
        />
      )}

      {/* Detailed Report Table */}
      <Card>
        <CardHeader>
          <CardTitle>详细报表</CardTitle>
          <CardDescription>
            运费计算的详细分段信息
            {selectedDriverInfo && (
              <span className="ml-2">
                - {`司机${selectedDriverInfo.driver_id.slice(-4)}`}
              </span>
            )}
            {selectedDate && <span className="ml-2">- {selectedDate}</span>}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8">加载中...</div>
          ) : calculations.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>司机</TableHead>
                    <TableHead>日期</TableHead>
                    <TableHead>分段</TableHead>
                    <TableHead>起始地点</TableHead>
                    <TableHead>结束地点</TableHead>
                    <TableHead>距离(km)</TableHead>
                    <TableHead>基础费用</TableHead>
                    <TableHead>油费</TableHead>
                    <TableHead>过路费</TableHead>
                    <TableHead>司机工资</TableHead>
                    <TableHead>总费用</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {calculations.map((calc) => (
                    <TableRow key={calc.id}>
                      <TableCell className="font-medium">
                        {calc.driver_id.slice(-4)}
                      </TableCell>
                      <TableCell>{calc.calculation_date}</TableCell>
                      <TableCell>
                        <Badge variant="outline">#{calc.segment_order}</Badge>
                      </TableCell>
                      <TableCell className="max-w-32 truncate">
                        {calc.start_location || '-'}
                      </TableCell>
                      <TableCell className="max-w-32 truncate">
                        {calc.end_location || '-'}
                      </TableCell>
                      <TableCell>{calc.distance_km?.toFixed(2) || 0}</TableCell>
                      <TableCell>¥{calc.base_fee?.toFixed(2) || 0}</TableCell>
                      <TableCell>¥{calc.fuel_cost?.toFixed(2) || 0}</TableCell>
                      <TableCell>¥{calc.toll_fee?.toFixed(2) || 0}</TableCell>
                      <TableCell>¥{calc.driver_wage?.toFixed(2) || 0}</TableCell>
                      <TableCell className="font-bold">
                        ¥{calc.total_fee?.toFixed(2) || 0}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-8">
              <Badge variant="outline">暂无计算结果</Badge>
              <p className="text-sm text-muted-foreground mt-2">
                请先在运费计算页面执行批量计算
              </p>
              <Button
                className="mt-4"
                onClick={() => window.location.href = '/freight'}
                variant="outline"
              >
                <Calculator className="h-4 w-4 mr-2" />
                前往运费计算
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}