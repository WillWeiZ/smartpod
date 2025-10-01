'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calculator, Settings, Save, Lightbulb, DollarSign, Fuel, Coins, User, TrendingUp } from "lucide-react";
import { FreightConfig } from "@/types";

export default function FreightConfigPage() {
  const [activeConfig, setActiveConfig] = useState<FreightConfig | null>(null);
  const [editConfig, setEditConfig] = useState({
    config_name: '',
    base_fee: 50,
    fuel_rate: 333,
    toll_fee: 20,
    driver_wage: 100
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // 模拟计算器状态
  const [simulatorDistance, setSimulatorDistance] = useState(10);
  const [simulatorTolls, setSimulatorTolls] = useState(20);

  useEffect(() => {
    fetchActiveConfig();
  }, []);

  const fetchActiveConfig = async () => {
    try {
      const response = await fetch('/api/freight/config');
      const result = await response.json();
      if (result.success && result.data) {
        setActiveConfig(result.data);
        setEditConfig({
          config_name: result.data.config_name,
          base_fee: result.data.base_fee,
          fuel_rate: result.data.fuel_rate,
          toll_fee: result.data.toll_fee,
          driver_wage: result.data.driver_wage
        });
      }
    } catch (error) {
      console.error('获取配置失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const saveConfig = async () => {
    if (!editConfig.config_name.trim()) {
      alert('请输入配置名称');
      return;
    }

    try {
      setSaving(true);
      const response = await fetch('/api/freight/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...editConfig,
          is_active: true
        }),
      });

      const result = await response.json();
      if (result.success) {
        await fetchActiveConfig();
        alert('✅ 配置保存成功！');
      } else {
        alert('❌ 保存失败: ' + result.error);
      }
    } catch (error) {
      console.error('保存配置失败:', error);
      alert('❌ 保存失败');
    } finally {
      setSaving(false);
    }
  };

  // 计算模拟运费
  const calculateSimulatedFreight = () => {
    const fuelCost = simulatorDistance * editConfig.fuel_rate;
    const total = editConfig.base_fee + fuelCost + simulatorTolls + editConfig.driver_wage;
    return {
      baseFee: editConfig.base_fee,
      fuelCost: fuelCost,
      tollFee: simulatorTolls,
      driverWage: editConfig.driver_wage,
      total: total
    };
  };

  const simulated = calculateSimulatedFreight();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">加载中...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* 页面标题 */}
      <div className="border-b pb-6">
        <h1 className="text-4xl font-bold tracking-tight flex items-center gap-3">
          <Settings className="h-10 w-10 text-primary" />
          运费配置
        </h1>
        <p className="text-muted-foreground mt-2 text-lg">
          配置运费计算参数，了解计算规则，并进行模拟测试
        </p>
      </div>

      <Tabs defaultValue="config" className="space-y-6">
        <TabsList className="grid w-full max-w-md grid-cols-3">
          <TabsTrigger value="config">
            <Settings className="h-4 w-4 mr-2" />
            参数配置
          </TabsTrigger>
          <TabsTrigger value="explanation">
            <Lightbulb className="h-4 w-4 mr-2" />
            计算说明
          </TabsTrigger>
          <TabsTrigger value="simulator">
            <Calculator className="h-4 w-4 mr-2" />
            模拟计算
          </TabsTrigger>
        </TabsList>

        {/* 参数配置 Tab */}
        <TabsContent value="config" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 当前生效配置 */}
            <Card className="border-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Badge variant="default">当前生效</Badge>
                  <span>运费配置</span>
                </CardTitle>
                <CardDescription>
                  系统当前使用的运费计算参数
                </CardDescription>
              </CardHeader>
              <CardContent>
                {activeConfig ? (
                  <div className="space-y-4">
                    <div className="bg-muted p-4 rounded-lg">
                      <div className="text-sm text-muted-foreground mb-1">配置名称</div>
                      <div className="font-semibold text-lg">{activeConfig.config_name}</div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="flex items-center gap-3 p-3 bg-blue-50 dark:bg-blue-950/20 rounded-lg">
                        <DollarSign className="h-8 w-8 text-blue-600" />
                        <div>
                          <div className="text-xs text-muted-foreground">基础费用</div>
                          <div className="text-xl font-bold">¥{activeConfig.base_fee}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 p-3 bg-orange-50 dark:bg-orange-950/20 rounded-lg">
                        <Fuel className="h-8 w-8 text-orange-600" />
                        <div>
                          <div className="text-xs text-muted-foreground">油费费率</div>
                          <div className="text-xl font-bold">¥{activeConfig.fuel_rate}/km</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 p-3 bg-green-50 dark:bg-green-950/20 rounded-lg">
                        <Coins className="h-8 w-8 text-green-600" />
                        <div>
                          <div className="text-xs text-muted-foreground">过路费</div>
                          <div className="text-xl font-bold">¥{activeConfig.toll_fee}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 p-3 bg-purple-50 dark:bg-purple-950/20 rounded-lg">
                        <User className="h-8 w-8 text-purple-600" />
                        <div>
                          <div className="text-xs text-muted-foreground">司机工资</div>
                          <div className="text-xl font-bold">¥{activeConfig.driver_wage}</div>
                        </div>
                      </div>
                    </div>

                    <div className="text-xs text-muted-foreground">
                      最后更新: {activeConfig.updated_at ? new Date(activeConfig.updated_at).toLocaleString('zh-CN') : '未知'}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <Settings className="h-16 w-16 text-muted-foreground mx-auto mb-4 opacity-50" />
                    <p className="text-muted-foreground">暂无配置</p>
                    <p className="text-sm text-muted-foreground mt-1">请在右侧创建配置</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 编辑配置表单 */}
            <Card className="border-2 border-primary/20">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="h-5 w-5" />
                  {activeConfig ? '修改配置' : '创建配置'}
                </CardTitle>
                <CardDescription>
                  {activeConfig ? '修改现有配置参数并保存' : '创建新的运费配置'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div>
                  <label className="text-sm font-semibold mb-2 block">
                    配置名称 <span className="text-red-500">*</span>
                  </label>
                  <Input
                    value={editConfig.config_name}
                    onChange={(e) => setEditConfig(prev => ({ ...prev, config_name: e.target.value }))}
                    placeholder="例如: 标准运费配置"
                    className="text-base"
                  />
                  <p className="text-xs text-muted-foreground mt-1">为此配置设置一个描述性名称</p>
                </div>

                <div className="space-y-4 pt-2">
                  <div className="flex items-center gap-3">
                    <DollarSign className="h-5 w-5 text-blue-600 flex-shrink-0" />
                    <div className="flex-1">
                      <label className="text-sm font-semibold mb-2 block">基础起运费用 (元)</label>
                      <Input
                        type="number"
                        value={editConfig.base_fee}
                        onChange={(e) => setEditConfig(prev => ({ ...prev, base_fee: Number(e.target.value) }))}
                        placeholder="50"
                        min="0"
                        step="1"
                      />
                      <p className="text-xs text-muted-foreground mt-1">每次配送的固定起步价</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <Fuel className="h-5 w-5 text-orange-600 flex-shrink-0" />
                    <div className="flex-1">
                      <label className="text-sm font-semibold mb-2 block">油费费率 (元/公里)</label>
                      <Input
                        type="number"
                        value={editConfig.fuel_rate}
                        onChange={(e) => setEditConfig(prev => ({ ...prev, fuel_rate: Number(e.target.value) }))}
                        placeholder="333"
                        min="0"
                        step="0.1"
                      />
                      <p className="text-xs text-muted-foreground mt-1">每公里的油费成本</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <Coins className="h-5 w-5 text-green-600 flex-shrink-0" />
                    <div className="flex-1">
                      <label className="text-sm font-semibold mb-2 block">过路费 (元)</label>
                      <Input
                        type="number"
                        value={editConfig.toll_fee}
                        onChange={(e) => setEditConfig(prev => ({ ...prev, toll_fee: Number(e.target.value) }))}
                        placeholder="20"
                        min="0"
                        step="1"
                      />
                      <p className="text-xs text-muted-foreground mt-1">默认过路费（如API返回过路费则使用实际值）</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <User className="h-5 w-5 text-purple-600 flex-shrink-0" />
                    <div className="flex-1">
                      <label className="text-sm font-semibold mb-2 block">司机工资 (元)</label>
                      <Input
                        type="number"
                        value={editConfig.driver_wage}
                        onChange={(e) => setEditConfig(prev => ({ ...prev, driver_wage: Number(e.target.value) }))}
                        placeholder="100"
                        min="0"
                        step="1"
                      />
                      <p className="text-xs text-muted-foreground mt-1">每次配送的司机工资</p>
                    </div>
                  </div>
                </div>

                <Button
                  className="w-full h-12 text-base"
                  onClick={saveConfig}
                  disabled={saving || !editConfig.config_name.trim()}
                  size="lg"
                >
                  <Save className="h-5 w-5 mr-2" />
                  {saving ? '保存中...' : '保存配置'}
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* 计算说明 Tab */}
        <TabsContent value="explanation" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Lightbulb className="h-6 w-6 text-yellow-500" />
                运费计算说明
              </CardTitle>
              <CardDescription>
                了解系统如何计算运费以及各项参数的含义
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* 计算公式 */}
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20 p-6 rounded-lg border-2 border-blue-200 dark:border-blue-800">
                <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                  <Calculator className="h-5 w-5" />
                  核心计算公式
                </h3>
                <div className="bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-800 dark:to-blue-900 p-6 rounded-lg border-2 border-slate-300 dark:border-slate-600 shadow-lg">
                  <div className="text-center text-xl font-bold text-slate-900 dark:text-slate-50 mb-3 tracking-wide">
                    总运费 = 基础费用 + 油费成本 + 过路费 + 司机工资
                  </div>
                  <div className="text-center text-slate-600 dark:text-slate-300 text-sm font-medium">
                    Total = BaseFee + (Distance × FuelRate) + TollFee + DriverWage
                  </div>
                </div>
              </div>

              {/* 参数说明 */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800">
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <DollarSign className="h-5 w-5 text-blue-600" />
                      基础起运费用
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <p className="text-sm">每次配送的固定成本，不随距离变化。</p>
                    <div className="text-xs text-muted-foreground space-y-1">
                      <div>• 包含车辆折旧、保险等固定成本</div>
                      <div>• 无论距离远近都会收取</div>
                      <div>• 建议范围: ¥30-100</div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-orange-50 dark:bg-orange-950/20 border-orange-200 dark:border-orange-800">
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Fuel className="h-5 w-5 text-orange-600" />
                      油费费率
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <p className="text-sm">每公里的燃油成本，与行驶距离成正比。</p>
                    <div className="text-xs text-muted-foreground space-y-1">
                      <div>• 根据实际油价和车辆油耗计算</div>
                      <div>• 距离越长，油费越高</div>
                      <div>• 建议范围: ¥1.5-5/km</div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800">
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Coins className="h-5 w-5 text-green-600" />
                      过路费
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <p className="text-sm">高速公路和收费路段产生的费用。</p>
                    <div className="text-xs text-muted-foreground space-y-1">
                      <div>• 优先使用高德地图API返回的实际过路费</div>
                      <div>• API无数据时使用此配置的默认值</div>
                      <div>• 建议范围: ¥0-50</div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-purple-50 dark:bg-purple-950/20 border-purple-200 dark:border-purple-800">
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <User className="h-5 w-5 text-purple-600" />
                      司机工资
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <p className="text-sm">支付给司机的每次配送劳务费。</p>
                    <div className="text-xs text-muted-foreground space-y-1">
                      <div>• 司机完成一次配送的基本收入</div>
                      <div>• 可根据配送难度调整</div>
                      <div>• 建议范围: ¥50-200</div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* 计算流程 */}
              <Card className="bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-950/20 dark:to-pink-950/20 border-purple-200 dark:border-purple-800">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <TrendingUp className="h-5 w-5" />
                    计算流程
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ol className="space-y-3 text-sm">
                    <li className="flex gap-3">
                      <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">1</span>
                      <div>
                        <div className="font-semibold">获取打卡记录</div>
                        <div className="text-muted-foreground text-xs">系统读取司机的GPS打卡数据，按时间排序</div>
                      </div>
                    </li>
                    <li className="flex gap-3">
                      <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">2</span>
                      <div>
                        <div className="font-semibold">调用高德地图API</div>
                        <div className="text-muted-foreground text-xs">计算相邻打卡点之间的实际行驶距离和过路费</div>
                      </div>
                    </li>
                    <li className="flex gap-3">
                      <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">3</span>
                      <div>
                        <div className="font-semibold">应用配置参数</div>
                        <div className="text-muted-foreground text-xs">使用当前生效的配置计算各项费用</div>
                      </div>
                    </li>
                    <li className="flex gap-3">
                      <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">4</span>
                      <div>
                        <div className="font-semibold">生成费用明细</div>
                        <div className="text-muted-foreground text-xs">保存分段费用和汇总数据到数据库</div>
                      </div>
                    </li>
                  </ol>
                </CardContent>
              </Card>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 模拟计算 Tab */}
        <TabsContent value="simulator" className="space-y-6">
          <Card className="border-2 border-primary/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calculator className="h-6 w-6 text-primary" />
                运费模拟计算器
              </CardTitle>
              <CardDescription>
                输入配送参数，实时查看运费计算结果
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* 输入参数 */}
                <div className="space-y-6">
                  <h3 className="font-semibold text-lg border-b pb-2">输入参数</h3>

                  <div>
                    <label className="text-sm font-semibold mb-2 block">
                      配送距离 (公里)
                    </label>
                    <Input
                      type="number"
                      value={simulatorDistance}
                      onChange={(e) => setSimulatorDistance(Number(e.target.value))}
                      min="0"
                      step="0.1"
                      className="text-lg h-12"
                    />
                    <div className="mt-2 flex gap-2">
                      {[5, 10, 20, 50].map(km => (
                        <Button
                          key={km}
                          variant="outline"
                          size="sm"
                          onClick={() => setSimulatorDistance(km)}
                        >
                          {km}km
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-sm font-semibold mb-2 block">
                      过路费 (元)
                    </label>
                    <Input
                      type="number"
                      value={simulatorTolls}
                      onChange={(e) => setSimulatorTolls(Number(e.target.value))}
                      min="0"
                      step="1"
                      className="text-lg h-12"
                    />
                    <div className="mt-2 flex gap-2">
                      {[0, 10, 20, 50].map(fee => (
                        <Button
                          key={fee}
                          variant="outline"
                          size="sm"
                          onClick={() => setSimulatorTolls(fee)}
                        >
                          ¥{fee}
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div className="bg-muted p-4 rounded-lg">
                    <h4 className="text-sm font-semibold mb-3">当前使用配置</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span>基础费用:</span>
                        <span className="font-mono">¥{editConfig.base_fee}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>油费费率:</span>
                        <span className="font-mono">¥{editConfig.fuel_rate}/km</span>
                      </div>
                      <div className="flex justify-between">
                        <span>司机工资:</span>
                        <span className="font-mono">¥{editConfig.driver_wage}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 计算结果 */}
                <div className="space-y-6">
                  <h3 className="font-semibold text-lg border-b pb-2">计算结果</h3>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-4 bg-blue-50 dark:bg-blue-950/20 rounded-lg">
                      <div className="flex items-center gap-3">
                        <DollarSign className="h-6 w-6 text-blue-600" />
                        <span className="font-medium">基础费用</span>
                      </div>
                      <span className="text-xl font-bold">¥{simulated.baseFee.toFixed(2)}</span>
                    </div>

                    <div className="flex items-center justify-between p-4 bg-orange-50 dark:bg-orange-950/20 rounded-lg">
                      <div className="flex items-center gap-3">
                        <Fuel className="h-6 w-6 text-orange-600" />
                        <div>
                          <div className="font-medium">油费成本</div>
                          <div className="text-xs text-muted-foreground">
                            {simulatorDistance}km × ¥{editConfig.fuel_rate}/km
                          </div>
                        </div>
                      </div>
                      <span className="text-xl font-bold">¥{simulated.fuelCost.toFixed(2)}</span>
                    </div>

                    <div className="flex items-center justify-between p-4 bg-green-50 dark:bg-green-950/20 rounded-lg">
                      <div className="flex items-center gap-3">
                        <Coins className="h-6 w-6 text-green-600" />
                        <span className="font-medium">过路费</span>
                      </div>
                      <span className="text-xl font-bold">¥{simulated.tollFee.toFixed(2)}</span>
                    </div>

                    <div className="flex items-center justify-between p-4 bg-purple-50 dark:bg-purple-950/20 rounded-lg">
                      <div className="flex items-center gap-3">
                        <User className="h-6 w-6 text-purple-600" />
                        <span className="font-medium">司机工资</span>
                      </div>
                      <span className="text-xl font-bold">¥{simulated.driverWage.toFixed(2)}</span>
                    </div>

                    <div className="flex items-center justify-between p-6 bg-gradient-to-r from-primary/10 to-primary/5 rounded-lg border-2 border-primary/30 mt-4">
                      <div className="flex items-center gap-3">
                        <Calculator className="h-8 w-8 text-primary" />
                        <span className="text-lg font-bold">总运费</span>
                      </div>
                      <span className="text-3xl font-bold text-primary">
                        ¥{simulated.total.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  <div className="bg-muted p-4 rounded-lg text-sm">
                    <h4 className="font-semibold mb-2">💡 计算说明</h4>
                    <p className="text-muted-foreground leading-relaxed">
                      此模拟器使用当前编辑的配置参数进行计算。
                      实际运费计算会调用高德地图API获取精确的行驶距离和过路费。
                      保存配置后，新的参数将应用于所有后续的运费计算。
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}