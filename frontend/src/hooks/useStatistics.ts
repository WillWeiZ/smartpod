'use client';

import { useState, useEffect } from 'react';

interface StatisticsData {
  totalRecords: number;
  activeDrivers: number;
  deliveryPoints: number;
  branchDistribution: { branch_name: string; count: number }[];
  dateRange: { min_date: string; max_date: string };
  topDrivers: {
    driver_id: string;
    driver_name: string;
    total_records: number;
    active_days: number;
    avg_distance_meters: number;
    total_distance_meters: number;
  }[];
  freightConfigStatus: 'active' | 'pending';
  calculatedRecords: number;
  pendingCalculations: number;
}

export function useStatistics() {
  const [data, setData] = useState<StatisticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchStatistics = async () => {
      try {
        setLoading(true);
        const response = await fetch('/api/statistics');
        const result = await response.json();

        if (result.success) {
          setData(result.data);
          setError(null);
        } else {
          setError(result.error || '获取数据失败');
        }
      } catch (err) {
        console.error('获取统计数据失败:', err);
        setError('网络请求失败');
      } finally {
        setLoading(false);
      }
    };

    fetchStatistics();
  }, []);

  return { data, loading, error, refetch: () => setLoading(true) };
}