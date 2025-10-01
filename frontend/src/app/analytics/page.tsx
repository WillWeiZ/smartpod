'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { BarChart3, TrendingUp, Users, MapPin, Calendar, Download } from "lucide-react";
import { useStatistics } from "@/hooks/useStatistics";

interface DriverAnalytics {
  driver_id: string;
  driver_name: string;
  total_records: number;
  active_days: number;
  avg_distance_meters: number;
  total_distance_meters: number;
}

export default function AnalyticsPage() {
  const { data: stats, loading: statsLoading } = useStatistics();
  const [driverAnalytics, setDriverAnalytics] = useState<DriverAnalytics[]>([]);
  const [loading, setLoading] = useState(false);
  const [dateRange, setDateRange] = useState({
    start: '2025-08-20',
    end: '2025-08-20'
  });

  useEffect(() => {
    fetchDriverAnalytics();
  }, []);

  const fetchDriverAnalytics = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/analytics/drivers');
      const result = await response.json();
      if (result.success) {
        setDriverAnalytics(result.data);
      }
    } catch (error) {
      console.error('获取司机分析数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const exportData = () => {
    // 简单的CSV导出功能
    const csvData = [
      ['司机ID', '司机姓名', '总打卡数', '活跃天数', '平均距离(米)', '总距离(米)'],
      ...driverAnalytics.map(driver => [
        driver.driver_id,
        `司机${driver.driver_id.slice(-4)}`,
        driver.total_records,
        driver.active_days,
        Math.round(driver.avg_distance_meters || 0),
        Math.round(driver.total_distance_meters || 0)
      ])
    ];

    const csv = csvData.map(row => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `司机分析数据_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">数据统计</h1>
          <p className="text-muted-foreground">
            司机活跃度和配送效率分析
          </p>
        </div>
        <Button onClick={exportData} variant="outline">
          <Download className="h-4 w-4 mr-2" />
          导出数据
        </Button>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">总司机数</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {statsLoading ? '...' : stats?.activeDrivers || 0}
            </div>
            <p className="text-xs text-muted-foreground">
              活跃司机统计
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">总打卡数</CardTitle>
            <MapPin className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {statsLoading ? '...' : stats?.totalRecords || 0}
            </div>
            <p className="text-xs text-muted-foreground">
              累计打卡记录
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">覆盖区域</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {statsLoading ? '...' : stats?.branchDistribution?.length || 0}
            </div>
            <p className="text-xs text-muted-foreground">
              分公司数量
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">平均效率</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {loading ? '...' : driverAnalytics.length > 0
                ? Math.round(driverAnalytics.reduce((sum, d) => sum + d.total_records, 0) / driverAnalytics.length)
                : 0
              }
            </div>
            <p className="text-xs text-muted-foreground">
              人均打卡数
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Driver Ranking */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Users className="h-5 w-5" />
              <span>司机活跃度排行</span>
            </CardTitle>
            <CardDescription>
              按打卡次数排序的司机活跃度统计
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8">加载中...</div>
            ) : (
              <div className="space-y-3">
                {driverAnalytics.slice(0, 10).map((driver, index) => (
                  <div key={driver.driver_id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex items-center space-x-3">
                      <Badge variant={index < 3 ? "default" : "secondary"}>
                        #{index + 1}
                      </Badge>
                      <div>
                        <div className="font-medium">
                          {`司机${driver.driver_id.slice(-4)}`}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          活跃 {driver.active_days} 天
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-primary">{driver.total_records}次</div>
                      <div className="text-sm text-muted-foreground">
                        {driver.total_distance_meters
                          ? `${Math.round(driver.total_distance_meters / 1000)}km`
                          : '距离未知'
                        }
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Branch Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <MapPin className="h-5 w-5" />
              <span>分公司分布</span>
            </CardTitle>
            <CardDescription>
              按分公司统计的打卡记录分布
            </CardDescription>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <div className="text-center py-8">加载中...</div>
            ) : stats?.branchDistribution ? (
              <div className="space-y-3">
                {stats.branchDistribution.map((branch, index) => {
                  const percentage = ((branch.count / stats.totalRecords) * 100).toFixed(1);
                  return (
                    <div key={branch.branch_name} className="space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="font-medium">{branch.branch_name}</span>
                        <span className="text-sm text-muted-foreground">
                          {branch.count}次 ({percentage}%)
                        </span>
                      </div>
                      <div className="w-full bg-muted rounded-full h-2">
                        <div
                          className="bg-primary h-2 rounded-full"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-8">
                <Badge variant="outline">暂无数据</Badge>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Efficiency Analysis */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <BarChart3 className="h-5 w-5" />
            <span>效率分析</span>
          </CardTitle>
          <CardDescription>
            司机配送效率和工作强度分析
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8">加载中...</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="text-center p-4 bg-muted rounded-lg">
                <div className="text-2xl font-bold text-primary">
                  {driverAnalytics.length > 0
                    ? Math.max(...driverAnalytics.map(d => d.total_records))
                    : 0
                  }
                </div>
                <div className="text-sm text-muted-foreground">最高打卡数</div>
              </div>

              <div className="text-center p-4 bg-muted rounded-lg">
                <div className="text-2xl font-bold text-primary">
                  {driverAnalytics.length > 0
                    ? Math.round(driverAnalytics.reduce((sum, d) => sum + d.total_records, 0) / driverAnalytics.length)
                    : 0
                  }
                </div>
                <div className="text-sm text-muted-foreground">平均打卡数</div>
              </div>

              <div className="text-center p-4 bg-muted rounded-lg">
                <div className="text-2xl font-bold text-primary">
                  {driverAnalytics.length > 0
                    ? Math.round(driverAnalytics.reduce((sum, d) => sum + (d.total_distance_meters || 0), 0) / driverAnalytics.length / 1000)
                    : 0
                  }km
                </div>
                <div className="text-sm text-muted-foreground">平均距离</div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}