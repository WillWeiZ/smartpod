'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FileText, Users, MapPin, TrendingUp, Calendar, Building2, BarChart3, ChevronDown, ChevronRight, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

interface StatsData {
  totalRecords: number;
  activeDrivers: number;
  deliveryPoints: number;
  topDriver: {
    driver_name: string;
    wechat_openid: string;
    total_records: number;
  } | null;
  hubList: string[];
  dateRange: {
    min_date: string | null;
    max_date: string | null;
  };
  filters: {
    hubName: string | null;
    startDate: string | null;
    endDate: string | null;
  };
}

interface FreightStats {
  totalCalculations: number;
  totalDistance: number;
  totalFee: number;
  averageFee: number;
}

interface DriverFreightData {
  driverName: string;
  driverId: string;
  baseFee: number;
  fuelCost: number;
  tollFee: number;
  driverWage: number;
  totalFee: number;
  segments?: SegmentDetail[];
}

interface SegmentDetail {
  segment_order: number;
  calculation_date: string;
  start_location: string;
  end_location: string;
  distance_km: number;
  base_fee: number;
  fuel_cost: number;
  toll_fee: number;
  driver_wage: number;
  total_fee: number;
}

export default function Home() {
  const [stats, setStats] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [hubName, setHubName] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [freightStats, setFreightStats] = useState<FreightStats | null>(null);
  const [freightLoading, setFreightLoading] = useState(false);
  const [driverFreightData, setDriverFreightData] = useState<DriverFreightData[]>([]);
  const [hiddenDataKeys, setHiddenDataKeys] = useState<Set<string>>(new Set());
  const [expandedDrivers, setExpandedDrivers] = useState<Set<string>>(new Set());
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'totalFee', direction: 'desc' });
  const [selectedCard, setSelectedCard] = useState<string | null>(null);

  // 调试：在控制台显示选中的卡片
  useEffect(() => {
    if (selectedCard) {
      console.log('Selected card:', selectedCard);
    }
  }, [selectedCard]);

  // 加载统计数据
  const loadStats = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (hubName !== 'all') {
        params.append('hubName', hubName);
      }
      if (startDate) {
        params.append('startDate', startDate);
      }
      if (endDate) {
        params.append('endDate', endDate);
      }

      const response = await fetch(`/api/statistics?${params.toString()}`);
      const result = await response.json();

      if (result.success) {
        setStats(result.data);
      }
    } catch (error) {
      console.error('加载统计数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  // 加载运费统计数据
  const loadFreightStats = async () => {
    try {
      setFreightLoading(true);
      const params = new URLSearchParams();
      if (hubName !== 'all') {
        params.append('hubName', hubName);
      }
      if (startDate) {
        params.append('startDate', startDate);
      }
      if (endDate) {
        params.append('endDate', endDate);
      }

      const response = await fetch(`/api/freight/calculate?${params.toString()}`);
      const result = await response.json();

      if (result.success && result.data.calculations) {
        const calculations = result.data.calculations;
        const totalDistance = calculations.reduce((sum: number, calc: any) => sum + (calc.distance_km || 0), 0);
        const totalFee = calculations.reduce((sum: number, calc: any) => sum + (calc.total_fee || 0), 0);

        setFreightStats({
          totalCalculations: calculations.length,
          totalDistance,
          totalFee,
          averageFee: calculations.length > 0 ? totalFee / calculations.length : 0
        });

        // 按司机汇总数据并保存分段明细
        const driverMap = new Map<string, DriverFreightData>();

        calculations.forEach((calc: any) => {
          const driverId = calc.driver_id;
          if (!driverMap.has(driverId)) {
            // 使用司机+后4位ID格式
            const displayName = `司机${driverId.slice(-4)}`;

            driverMap.set(driverId, {
              driverName: displayName,
              driverId: driverId,
              baseFee: 0,
              fuelCost: 0,
              tollFee: 0,
              driverWage: 0,
              totalFee: 0,
              segments: []
            });
          }

          const driver = driverMap.get(driverId)!;
          driver.baseFee += calc.base_fee || 0;
          driver.fuelCost += calc.fuel_cost || 0;
          driver.tollFee += calc.toll_fee || 0;
          driver.driverWage += calc.driver_wage || 0;
          driver.totalFee += calc.total_fee || 0;

          // 添加分段明细
          driver.segments!.push({
            segment_order: calc.segment_order,
            calculation_date: calc.calculation_date,
            start_location: calc.start_location,
            end_location: calc.end_location,
            distance_km: calc.distance_km,
            base_fee: calc.base_fee,
            fuel_cost: calc.fuel_cost,
            toll_fee: calc.toll_fee,
            driver_wage: calc.driver_wage,
            total_fee: calc.total_fee
          });
        });

        // 转换为数组并按总费用降序排列
        const sortedData = Array.from(driverMap.values()).sort((a, b) => b.totalFee - a.totalFee);
        setDriverFreightData(sortedData);
      } else {
        setFreightStats({
          totalCalculations: 0,
          totalDistance: 0,
          totalFee: 0,
          averageFee: 0
        });
        setDriverFreightData([]);
      }
    } catch (error) {
      console.error('加载运费统计失败:', error);
      setFreightStats({
        totalCalculations: 0,
        totalDistance: 0,
        totalFee: 0,
        averageFee: 0
      });
      setDriverFreightData([]);
    } finally {
      setFreightLoading(false);
    }
  };

  // 排序函数
  const handleSort = (key: string) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'desc' ? 'asc' : 'desc'
    }));
  };

  // 获取排序后的数据
  const sortedDriverData = [...driverFreightData].sort((a, b) => {
    const aValue = a[sortConfig.key as keyof DriverFreightData] as number;
    const bValue = b[sortConfig.key as keyof DriverFreightData] as number;

    if (sortConfig.direction === 'desc') {
      return bValue - aValue;
    } else {
      return aValue - bValue;
    }
  });

  // 初始加载和筛选变化时重新加载
  useEffect(() => {
    loadStats();
    loadFreightStats();
  }, [hubName, startDate, endDate]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="border-b pb-6">
        <h1 className="text-5xl font-bold tracking-tight mb-3">数据统计</h1>
        <p className="text-lg text-muted-foreground">
          根据Hub和日期查看统计数据
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Building2 className="h-5 w-5" />
            <span>数据筛选</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Hub Name Filter */}
            <div className="space-y-2">
              <label className="text-sm font-medium">选择Hub</label>
              <Select value={hubName} onValueChange={setHubName}>
                <SelectTrigger>
                  <SelectValue placeholder="选择Hub" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部Hub</SelectItem>
                  {stats?.hubList.map((hub) => (
                    <SelectItem key={hub} value={hub}>
                      {hub}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Start Date Filter */}
            <div className="space-y-2">
              <label className="text-sm font-medium">开始日期</label>
              <input
                type="date"
                className="w-full px-3 py-2 border rounded-md"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                min={stats?.dateRange?.min_date || undefined}
                max={stats?.dateRange?.max_date || undefined}
              />
            </div>

            {/* End Date Filter */}
            <div className="space-y-2">
              <label className="text-sm font-medium">结束日期</label>
              <input
                type="date"
                className="w-full px-3 py-2 border rounded-md"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                min={startDate || stats?.dateRange?.min_date || undefined}
                max={stats?.dateRange?.max_date || undefined}
              />
            </div>
          </div>

          {/* Date Range Info */}
          {stats?.dateRange && (
            <div className="mt-4 text-sm text-muted-foreground flex items-center space-x-2">
              <Calendar className="h-4 w-4" />
              <span>
                数据日期范围: {stats.dateRange.min_date} ~ {stats.dateRange.max_date}
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* 总打卡记录 */}
        <Card
          className={`cursor-pointer transition-all duration-200 ${
            selectedCard === 'total-records'
              ? 'bg-green-600 border-green-600 hover:bg-green-700'
              : 'hover:bg-muted/50'
          }`}
          onClick={() => setSelectedCard(selectedCard === 'total-records' ? null : 'total-records')}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className={`text-sm font-medium ${
              selectedCard === 'total-records' ? 'text-white' : 'text-muted-foreground'
            }`}>总打卡记录</CardTitle>
            <FileText className={`h-4 w-4 ${
              selectedCard === 'total-records' ? 'text-white' : 'text-muted-foreground'
            }`} />
          </CardHeader>
          <CardContent className="text-center">
            <div className={`text-4xl font-bold ${
              selectedCard === 'total-records' ? 'text-white' : ''
            }`}>
              {loading ? '...' : stats?.totalRecords || 0}
            </div>
            <p className={`text-xs mt-2 ${
              selectedCard === 'total-records' ? 'text-white/90' : 'text-muted-foreground'
            }`}>
              {hubName !== 'all' ? `${hubName}` : '全部Hub'}
            </p>
          </CardContent>
        </Card>

        {/* 活跃司机 */}
        <Card
          className={`cursor-pointer transition-all duration-200 ${
            selectedCard === 'active-drivers'
              ? 'bg-green-600 border-green-600 hover:bg-green-700'
              : 'hover:bg-muted/50'
          }`}
          onClick={() => setSelectedCard(selectedCard === 'active-drivers' ? null : 'active-drivers')}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className={`text-sm font-medium ${
              selectedCard === 'active-drivers' ? 'text-white' : 'text-muted-foreground'
            }`}>活跃司机</CardTitle>
            <Users className={`h-4 w-4 ${
              selectedCard === 'active-drivers' ? 'text-white' : 'text-muted-foreground'
            }`} />
          </CardHeader>
          <CardContent className="text-center">
            <div className={`text-4xl font-bold ${
              selectedCard === 'active-drivers' ? 'text-white' : ''
            }`}>
              {loading ? '...' : stats?.activeDrivers || 0}
            </div>
            <p className={`text-xs mt-2 ${
              selectedCard === 'active-drivers' ? 'text-white/90' : 'text-muted-foreground'
            }`}>
              不同司机数量
            </p>
          </CardContent>
        </Card>

        {/* 配送点数 */}
        <Card
          className={`cursor-pointer transition-all duration-200 ${
            selectedCard === 'delivery-points'
              ? 'bg-green-600 border-green-600 hover:bg-green-700'
              : 'hover:bg-muted/50'
          }`}
          onClick={() => setSelectedCard(selectedCard === 'delivery-points' ? null : 'delivery-points')}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className={`text-sm font-medium ${
              selectedCard === 'delivery-points' ? 'text-white' : 'text-muted-foreground'
            }`}>配送点数</CardTitle>
            <MapPin className={`h-4 w-4 ${
              selectedCard === 'delivery-points' ? 'text-white' : 'text-muted-foreground'
            }`} />
          </CardHeader>
          <CardContent className="text-center">
            <div className={`text-4xl font-bold ${
              selectedCard === 'delivery-points' ? 'text-white' : ''
            }`}>
              {loading ? '...' : stats?.deliveryPoints || 0}
            </div>
            <p className={`text-xs mt-2 ${
              selectedCard === 'delivery-points' ? 'text-white/90' : 'text-muted-foreground'
            }`}>
              不同收货方数量
            </p>
          </CardContent>
        </Card>

        {/* 最活跃司机 */}
        <Card
          className={`cursor-pointer transition-all duration-200 ${
            selectedCard === 'top-driver'
              ? 'bg-green-600 border-green-600 hover:bg-green-700'
              : 'hover:bg-muted/50'
          }`}
          onClick={() => setSelectedCard(selectedCard === 'top-driver' ? null : 'top-driver')}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className={`text-sm font-medium ${
              selectedCard === 'top-driver' ? 'text-white' : 'text-muted-foreground'
            }`}>最活跃司机</CardTitle>
            <TrendingUp className={`h-4 w-4 ${
              selectedCard === 'top-driver' ? 'text-white' : 'text-muted-foreground'
            }`} />
          </CardHeader>
          <CardContent className="text-center">
            <div className={`text-4xl font-bold ${
              selectedCard === 'top-driver' ? 'text-white' : ''
            }`}>
              {loading ? '...' : (
                stats?.topDriver
                  ? `司机${stats.topDriver.wechat_openid.slice(-4)}`
                  : '暂无数据'
              )}
            </div>
            <p className={`text-xs mt-2 ${
              selectedCard === 'top-driver' ? 'text-white/90' : 'text-muted-foreground'
            }`}>
              {loading ? '...' : (
                stats?.topDriver
                  ? `${stats.topDriver.total_records} 次打卡`
                  : '没有司机数据'
              )}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 运费计算统计 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* 计算记录 */}
        <Card
          className={`cursor-pointer transition-all duration-200 ${
            selectedCard === 'calculations'
              ? 'bg-green-600 border-green-600 hover:bg-green-700'
              : 'hover:bg-muted/50'
          }`}
          onClick={() => setSelectedCard(selectedCard === 'calculations' ? null : 'calculations')}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className={`text-sm font-medium ${
              selectedCard === 'calculations' ? 'text-white' : 'text-muted-foreground'
            }`}>计算记录</CardTitle>
            <FileText className={`h-4 w-4 ${
              selectedCard === 'calculations' ? 'text-white' : 'text-muted-foreground'
            }`} />
          </CardHeader>
          <CardContent className="text-center">
            <div className={`text-4xl font-bold ${
              selectedCard === 'calculations' ? 'text-white' : ''
            }`}>
              {freightLoading ? '...' : (freightStats?.totalCalculations || 0).toLocaleString('zh-CN')}
            </div>
            <p className={`text-xs mt-2 ${
              selectedCard === 'calculations' ? 'text-white/90' : 'text-muted-foreground'
            }`}>
              分段计算数
            </p>
          </CardContent>
        </Card>

        {/* 总距离 */}
        <Card
          className={`cursor-pointer transition-all duration-200 ${
            selectedCard === 'total-distance'
              ? 'bg-green-600 border-green-600 hover:bg-green-700'
              : 'hover:bg-muted/50'
          }`}
          onClick={() => setSelectedCard(selectedCard === 'total-distance' ? null : 'total-distance')}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className={`text-sm font-medium ${
              selectedCard === 'total-distance' ? 'text-white' : 'text-muted-foreground'
            }`}>总距离</CardTitle>
            <MapPin className={`h-4 w-4 ${
              selectedCard === 'total-distance' ? 'text-white' : 'text-muted-foreground'
            }`} />
          </CardHeader>
          <CardContent className="text-center">
            <div className={`text-4xl font-bold ${
              selectedCard === 'total-distance' ? 'text-white' : ''
            }`}>
              {freightLoading ? '...' : `${(freightStats?.totalDistance || 0).toLocaleString('zh-CN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}km`}
            </div>
            <p className={`text-xs mt-2 ${
              selectedCard === 'total-distance' ? 'text-white/90' : 'text-muted-foreground'
            }`}>
              累计配送距离
            </p>
          </CardContent>
        </Card>

        {/* 总费用 */}
        <Card
          className={`cursor-pointer transition-all duration-200 ${
            selectedCard === 'total-fee'
              ? 'bg-green-600 border-green-600 hover:bg-green-700'
              : 'hover:bg-muted/50'
          }`}
          onClick={() => setSelectedCard(selectedCard === 'total-fee' ? null : 'total-fee')}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className={`text-sm font-medium ${
              selectedCard === 'total-fee' ? 'text-white' : 'text-muted-foreground'
            }`}>总费用</CardTitle>
            <TrendingUp className={`h-4 w-4 ${
              selectedCard === 'total-fee' ? 'text-white' : 'text-muted-foreground'
            }`} />
          </CardHeader>
          <CardContent className="text-center">
            <div className={`text-4xl font-bold ${
              selectedCard === 'total-fee' ? 'text-white' : ''
            }`}>
              {freightLoading ? '...' : `¥${(freightStats?.totalFee || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
            </div>
            <p className={`text-xs mt-2 ${
              selectedCard === 'total-fee' ? 'text-white/90' : 'text-muted-foreground'
            }`}>
              累计运费
            </p>
          </CardContent>
        </Card>

        {/* 平均费用 */}
        <Card
          className={`cursor-pointer transition-all duration-200 ${
            selectedCard === 'average-fee'
              ? 'bg-green-600 border-green-600 hover:bg-green-700'
              : 'hover:bg-muted/50'
          }`}
          onClick={() => setSelectedCard(selectedCard === 'average-fee' ? null : 'average-fee')}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className={`text-sm font-medium ${
              selectedCard === 'average-fee' ? 'text-white' : 'text-muted-foreground'
            }`}>平均费用</CardTitle>
            <Users className={`h-4 w-4 ${
              selectedCard === 'average-fee' ? 'text-white' : 'text-muted-foreground'
            }`} />
          </CardHeader>
          <CardContent className="text-center">
            <div className={`text-4xl font-bold ${
              selectedCard === 'average-fee' ? 'text-white' : ''
            }`}>
              {freightLoading ? '...' : `¥${(freightStats?.averageFee || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
            </div>
            <p className={`text-xs mt-2 ${
              selectedCard === 'average-fee' ? 'text-white/90' : 'text-muted-foreground'
            }`}>
              平均单段费用
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 司机费用堆叠柱状图 */}
      {driverFreightData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <BarChart3 className="h-5 w-5" />
              <span>司机运费分析</span>
            </CardTitle>
            <p className="text-sm text-muted-foreground mt-2">
              点击下方图例可以显示/隐藏对应的费用类型
            </p>
          </CardHeader>
          <CardContent>
            <div style={{ width: '95%', marginLeft: '0' }}>
              <ResponsiveContainer width="100%" height={500}>
                <BarChart
                  data={driverFreightData}
                  margin={{ top: 20, right: 40, left: 20, bottom: 100 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="driverName"
                    angle={-45}
                    textAnchor="end"
                    height={80}
                    interval={0}
                    style={{ fontSize: '13px' }}
                  />
                  <YAxis
                    width={90}
                    style={{ fontSize: '12px' }}
                    tickFormatter={(value) => value.toLocaleString('zh-CN')}
                    label={{
                      value: '费用 (¥)',
                      angle: -90,
                      position: 'insideLeft',
                      style: { textAnchor: 'middle', fontSize: '14px' }
                    }}
                  />
                <Tooltip
                  formatter={(value: number) => `¥${value.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                  contentStyle={{ backgroundColor: 'rgba(255, 255, 255, 0.95)', border: '1px solid #ccc' }}
                />
                <Legend
                  wrapperStyle={{ paddingTop: '30px' }}
                  iconType="rect"
                  onClick={(e) => {
                    const dataKey = e.dataKey as string;
                    setHiddenDataKeys(prev => {
                      const newSet = new Set(prev);
                      if (newSet.has(dataKey)) {
                        newSet.delete(dataKey);
                      } else {
                        newSet.add(dataKey);
                      }
                      return newSet;
                    });
                  }}
                />
                <Bar
                  dataKey="driverWage"
                  stackId="a"
                  fill="#3b82f6"
                  name="司机工资"
                  hide={hiddenDataKeys.has('driverWage')}
                />
                <Bar
                  dataKey="baseFee"
                  stackId="a"
                  fill="#10b981"
                  name="基础费用"
                  hide={hiddenDataKeys.has('baseFee')}
                />
                <Bar
                  dataKey="fuelCost"
                  stackId="a"
                  fill="#f59e0b"
                  name="油费"
                  hide={hiddenDataKeys.has('fuelCost')}
                />
                <Bar
                  dataKey="tollFee"
                  stackId="a"
                  fill="#8b5cf6"
                  name="过路费"
                  hide={hiddenDataKeys.has('tollFee')}
                />
              </BarChart>
            </ResponsiveContainer>
            </div>

            {/* 详细数据表格 */}
            <div className="mt-8">
              <h3 className="text-lg font-semibold mb-4">详细费用数据</h3>
              <div className="border rounded-lg overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[50px]"></TableHead>
                      <TableHead>司机信息</TableHead>
                      <TableHead
                        className="text-right cursor-pointer hover:bg-muted/50"
                        onClick={() => handleSort('baseFee')}
                      >
                        <div className="flex items-center justify-end space-x-1">
                          <span>基础费用</span>
                          {sortConfig.key === 'baseFee' ? (
                            sortConfig.direction === 'desc' ? <ArrowDown className="h-4 w-4" /> : <ArrowUp className="h-4 w-4" />
                          ) : (
                            <ArrowUpDown className="h-4 w-4 opacity-50" />
                          )}
                        </div>
                      </TableHead>
                      <TableHead
                        className="text-right cursor-pointer hover:bg-muted/50"
                        onClick={() => handleSort('fuelCost')}
                      >
                        <div className="flex items-center justify-end space-x-1">
                          <span>油费</span>
                          {sortConfig.key === 'fuelCost' ? (
                            sortConfig.direction === 'desc' ? <ArrowDown className="h-4 w-4" /> : <ArrowUp className="h-4 w-4" />
                          ) : (
                            <ArrowUpDown className="h-4 w-4 opacity-50" />
                          )}
                        </div>
                      </TableHead>
                      <TableHead
                        className="text-right cursor-pointer hover:bg-muted/50"
                        onClick={() => handleSort('tollFee')}
                      >
                        <div className="flex items-center justify-end space-x-1">
                          <span>过路费</span>
                          {sortConfig.key === 'tollFee' ? (
                            sortConfig.direction === 'desc' ? <ArrowDown className="h-4 w-4" /> : <ArrowUp className="h-4 w-4" />
                          ) : (
                            <ArrowUpDown className="h-4 w-4 opacity-50" />
                          )}
                        </div>
                      </TableHead>
                      <TableHead
                        className="text-right cursor-pointer hover:bg-muted/50"
                        onClick={() => handleSort('driverWage')}
                      >
                        <div className="flex items-center justify-end space-x-1">
                          <span>司机工资</span>
                          {sortConfig.key === 'driverWage' ? (
                            sortConfig.direction === 'desc' ? <ArrowDown className="h-4 w-4" /> : <ArrowUp className="h-4 w-4" />
                          ) : (
                            <ArrowUpDown className="h-4 w-4 opacity-50" />
                          )}
                        </div>
                      </TableHead>
                      <TableHead
                        className="text-right font-semibold cursor-pointer hover:bg-muted/50"
                        onClick={() => handleSort('totalFee')}
                      >
                        <div className="flex items-center justify-end space-x-1">
                          <span>总费用</span>
                          {sortConfig.key === 'totalFee' ? (
                            sortConfig.direction === 'desc' ? <ArrowDown className="h-4 w-4" /> : <ArrowUp className="h-4 w-4" />
                          ) : (
                            <ArrowUpDown className="h-4 w-4 opacity-50" />
                          )}
                        </div>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedDriverData.map((driver, index) => {
                      const isExpanded = expandedDrivers.has(driver.driverId);
                      return (
                        <React.Fragment key={driver.driverId}>
                          <TableRow
                            className={`cursor-pointer transition-all duration-200 ${
                              isExpanded
                                ? 'bg-green-800/30 hover:bg-green-800/50'
                                : 'hover:bg-green-700/20'
                            }`}
                            onClick={() => {
                              setExpandedDrivers(prev => {
                                const newSet = new Set(prev);
                                if (newSet.has(driver.driverId)) {
                                  newSet.delete(driver.driverId);
                                } else {
                                  newSet.add(driver.driverId);
                                }
                                return newSet;
                              });
                            }}
                          >
                            <TableCell>
                              {isExpanded ? (
                                <ChevronDown className="h-4 w-4" />
                              ) : (
                                <ChevronRight className="h-4 w-4" />
                              )}
                            </TableCell>
                            <TableCell className="font-medium">{driver.driverName}</TableCell>
                            <TableCell className="text-right">
                              ¥{driver.baseFee.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </TableCell>
                            <TableCell className="text-right">
                              ¥{driver.fuelCost.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </TableCell>
                            <TableCell className="text-right">
                              ¥{driver.tollFee.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </TableCell>
                            <TableCell className="text-right">
                              ¥{driver.driverWage.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </TableCell>
                            <TableCell className="text-right font-bold">
                              ¥{driver.totalFee.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </TableCell>
                          </TableRow>
                          {isExpanded && driver.segments && driver.segments.map((segment, segIndex) => (
                            <TableRow key={`${driver.driverId}-${segIndex}`} className="bg-muted/30 hover:bg-muted/50 transition-all duration-200">
                              <TableCell></TableCell>
                              <TableCell className="pl-12 text-sm text-muted-foreground">
                                <div className="flex items-center space-x-2">
                                  <Badge variant="outline">分段 #{segment.segment_order}</Badge>
                                  <span>{segment.calculation_date}</span>
                                </div>
                                <div className="text-xs mt-1">
                                  {segment.start_location} → {segment.end_location}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  距离: {segment.distance_km.toFixed(2)}km
                                </div>
                              </TableCell>
                              <TableCell className="text-right text-sm">
                                ¥{segment.base_fee.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </TableCell>
                              <TableCell className="text-right text-sm">
                                ¥{segment.fuel_cost.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </TableCell>
                              <TableCell className="text-right text-sm">
                                ¥{segment.toll_fee.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </TableCell>
                              <TableCell className="text-right text-sm">
                                ¥{segment.driver_wage.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </TableCell>
                              <TableCell className="text-right text-sm">
                                ¥{segment.total_fee.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </TableCell>
                            </TableRow>
                          ))}
                        </React.Fragment>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}