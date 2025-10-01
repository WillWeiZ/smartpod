import { FreightConfig, FreightCalculation, CheckRecord } from '@/types';

/**
 * 运费计算服务
 * 实现核心运费计算逻辑：基础起运费用 + 公里数×油费 + 过路费 + 司机工资
 */
export class FreightCalculationService {
  /**
   * 计算单条记录的运费
   * @param record 打卡记录
   * @param config 运费配置
   * @param distanceKm 实际距离（公里）
   * @returns 运费计算结果
   */
  static calculateFreight(
    record: CheckRecord,
    config: FreightConfig,
    distanceKm: number
  ): Omit<FreightCalculation, 'id' | 'created_at'> {
    const baseFee = config.base_fee;
    const fuelCost = distanceKm * config.fuel_rate;
    const tollFee = config.toll_fee;
    const driverWage = config.driver_wage;
    const totalFee = baseFee + fuelCost + tollFee + driverWage;

    return {
      check_record_id: record.id,
      driver_id: record.wechat_openid || '',
      calculation_date: record.submit_date || new Date().toISOString().split('T')[0],
      distance_km: distanceKm,
      base_fee: baseFee,
      fuel_cost: fuelCost,
      toll_fee: tollFee,
      driver_wage: driverWage,
      total_fee: totalFee,
      config_id: config.id,
    };
  }

  /**
   * 计算司机当日总运费
   * @param calculations 运费计算结果数组
   * @returns 总运费信息
   */
  static calculateDailyTotal(calculations: FreightCalculation[]) {
    const totalDistance = calculations.reduce((sum, calc) => sum + (calc.distance_km || 0), 0);
    const totalBaseFee = calculations.reduce((sum, calc) => sum + (calc.base_fee || 0), 0);
    const totalFuelCost = calculations.reduce((sum, calc) => sum + (calc.fuel_cost || 0), 0);
    const totalTollFee = calculations.reduce((sum, calc) => sum + (calc.toll_fee || 0), 0);
    const totalDriverWage = calculations.reduce((sum, calc) => sum + (calc.driver_wage || 0), 0);
    const totalFee = calculations.reduce((sum, calc) => sum + (calc.total_fee || 0), 0);

    return {
      totalDistance: Math.round(totalDistance * 100) / 100, // 保留2位小数
      totalBaseFee: Math.round(totalBaseFee * 100) / 100,
      totalFuelCost: Math.round(totalFuelCost * 100) / 100,
      totalTollFee: Math.round(totalTollFee * 100) / 100,
      totalDriverWage: Math.round(totalDriverWage * 100) / 100,
      totalFee: Math.round(totalFee * 100) / 100,
      segmentCount: calculations.length,
    };
  }

  /**
   * 按打卡时间顺序分段计算距离和运费
   * @param records 打卡记录数组（按时间排序）
   * @param config 运费配置
   * @returns 分段计算结果
   */
  static calculateSegmentedFreight(
    records: CheckRecord[],
    config: FreightConfig
  ): Omit<FreightCalculation, 'id' | 'created_at'>[] {
    const calculations: Omit<FreightCalculation, 'id' | 'created_at'>[] = [];

    // 确保记录按时间排序
    const sortedRecords = [...records].sort((a, b) => {
      return new Date(a.submit_time || 0).getTime() - new Date(b.submit_time || 0).getTime();
    });

    for (let i = 0; i < sortedRecords.length; i++) {
      const record = sortedRecords[i];
      let distanceKm = 0;

      // 计算距离（如果有距离数据，转换为公里）
      if (record.distance_meters && record.distance_meters > 0) {
        distanceKm = record.distance_meters / 1000;
      }

      const calculation = this.calculateFreight(record, config, distanceKm);
      calculation.segment_order = i + 1;
      calculation.start_location = i === 0 ? '起点' : sortedRecords[i - 1].delivery_address || '未知';
      calculation.end_location = record.delivery_address || '未知';

      calculations.push(calculation);
    }

    return calculations;
  }

  /**
   * 验证运费配置参数
   * @param config 运费配置
   * @returns 验证结果
   */
  static validateConfig(config: FreightConfig): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (config.base_fee < 0) {
      errors.push('基础费用不能为负数');
    }

    if (config.fuel_rate < 0) {
      errors.push('油费费率不能为负数');
    }

    if (config.toll_fee < 0) {
      errors.push('过路费不能为负数');
    }

    if (config.driver_wage < 0) {
      errors.push('司机工资不能为负数');
    }

    if (!config.config_name?.trim()) {
      errors.push('配置名称不能为空');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * 格式化金额显示
   * @param amount 金额
   * @returns 格式化后的金额字符串
   */
  static formatAmount(amount: number): string {
    return `¥${amount.toFixed(2)}`;
  }

  /**
   * 格式化距离显示
   * @param distanceKm 距离（公里）
   * @returns 格式化后的距离字符串
   */
  static formatDistance(distanceKm: number): string {
    if (distanceKm < 1) {
      return `${Math.round(distanceKm * 1000)}米`;
    }
    return `${distanceKm.toFixed(2)}公里`;
  }
}