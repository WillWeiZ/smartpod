'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MapPin, Calendar, Users, Route, Eye, Image as ImageIcon, ChevronDown, ChevronRight, ChevronLeft, Building2, RotateCw, Download, Maximize2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

// 动态导入地图组件，禁用SSR
const AutoAdaptiveMap = dynamic(
  () => import('@/components/map/auto-adaptive-map').then(mod => mod.AutoAdaptiveMap),
  {
    ssr: false,
    loading: () => (
      <Card className="w-full h-[600px] flex items-center justify-center">
        <p className="text-muted-foreground">地图组件加载中...</p>
      </Card>
    )
  }
);

interface Driver {
  driver_id: string;
  driver_name?: string;
  total_records: number;
}

interface CheckRecord {
  id: number;
  wechat_openid?: string;
  username?: string;
  submit_time?: string;
  longitude?: number;
  latitude?: number;
  delivery_address?: string;
  submit_date?: string;
  branch_name?: string;
  photo_urls?: string;
}

interface DeliverySegment {
  segment_order: number;
  start_address: string | null;
  end_address: string;
  receiver_names: string;
  order_nos: string;
  distance_km: number;
  submit_time: string;
  photo_urls: string;
  start_location: string;
  end_location: string;
}

export default function MapPage() {
  const [hubList, setHubList] = useState<string[]>([]);
  const [selectedHub, setSelectedHub] = useState<string>('');
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [selectedDriver, setSelectedDriver] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>('2025-08-20');
  const [records, setRecords] = useState<CheckRecord[]>([]);
  const [deliverySegments, setDeliverySegments] = useState<DeliverySegment[]>([]);
  const [loading, setLoading] = useState(false);

  // 照片预览弹窗状态
  const [photoDialogOpen, setPhotoDialogOpen] = useState(false);
  const [currentPhotos, setCurrentPhotos] = useState<string[]>([]);
  const [photoTitle, setPhotoTitle] = useState<string>('');
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState(0);
  const [photoRotation, setPhotoRotation] = useState(0);

  useEffect(() => {
    fetchHubList();
  }, []);

  useEffect(() => {
    if (selectedHub) {
      fetchDriversByHub();
      // Hub变化时清空地图和配送分段
      setDeliverySegments([]);
    }
  }, [selectedHub]);

  useEffect(() => {
    if (selectedDriver && selectedDate) {
      // 筛选条件变化时清空地图(但保留配送分段数据加载)
      // 通过key属性的变化,地图组件会自动重新创建
      fetchRecords();
      fetchDeliverySegments();
    }
  }, [selectedDriver, selectedDate]);

  const fetchHubList = async () => {
    try {
      const response = await fetch('/api/statistics');
      const result = await response.json();
      if (result.success && result.data.hubList) {
        setHubList(result.data.hubList);
        if (result.data.hubList.length > 0) {
          setSelectedHub(result.data.hubList[0]);
        }
      }
    } catch (error) {
      console.error('获取Hub列表失败:', error);
    }
  };

  const fetchDriversByHub = async () => {
    try {
      const params = new URLSearchParams();
      if (selectedHub) {
        params.append('hubName', selectedHub);
      }

      const response = await fetch(`/api/statistics?${params}`);
      const result = await response.json();
      if (result.success && result.data.topDrivers) {
        setDrivers(result.data.topDrivers);
        if (result.data.topDrivers.length > 0) {
          setSelectedDriver(result.data.topDrivers[0].driver_id);
        }
      }
    } catch (error) {
      console.error('获取司机列表失败:', error);
    }
  };

  const fetchRecords = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        driver_id: selectedDriver,
        date: selectedDate
      });

      const response = await fetch(`/api/records?${params}`);
      const result = await response.json();

      if (result.success) {
        const validRecords = result.data.records.filter(
          (record: CheckRecord) => record.longitude && record.latitude
        );
        setRecords(validRecords);
      }
    } catch (error) {
      console.error('获取记录失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchDeliverySegments = async () => {
    try {
      if (!selectedDriver || !selectedDate) {
        return;
      }

      const params = new URLSearchParams({
        driverId: selectedDriver,
        date: selectedDate
      });

      const response = await fetch(`/api/delivery-points?${params.toString()}`);
      const result = await response.json();

      if (result.success) {
        setDeliverySegments(result.data);
      }
    } catch (error) {
      console.error('获取送货点数据失败:', error);
    }
  };

  const selectedDriverInfo = drivers.find(d => d.driver_id === selectedDriver);

  const handlePhotoPreview = (photos: string | undefined, title: string) => {
    if (!photos) return;

    const photoArray = photos.split(',').map(p => p.trim()).filter(p => p);
    if (photoArray.length > 0) {
      setCurrentPhotos(photoArray);
      setPhotoTitle(title);
      setCurrentPhotoIndex(0); // 重置为第一张照片
      setPhotoRotation(0); // 重置旋转角度
      setPhotoDialogOpen(true);
    }
  };

  const nextPhoto = () => {
    setCurrentPhotoIndex((prevIndex) =>
      prevIndex === currentPhotos.length - 1 ? 0 : prevIndex + 1
    );
    setPhotoRotation(0); // 切换照片时重置旋转
  };

  const prevPhoto = () => {
    setCurrentPhotoIndex((prevIndex) =>
      prevIndex === 0 ? currentPhotos.length - 1 : prevIndex - 1
    );
    setPhotoRotation(0); // 切换照片时重置旋转
  };

  const rotatePhoto = () => {
    setPhotoRotation((prevRotation) => (prevRotation + 90) % 360);
  };

  const downloadPhoto = () => {
    const photoUrl = currentPhotos[currentPhotoIndex];
    const link = document.createElement('a');
    link.href = photoUrl;
    link.download = `${photoTitle}_照片${currentPhotoIndex + 1}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="border-b pb-6">
        <h1 className="text-4xl font-bold tracking-tight mb-2">地图轨迹</h1>
      </div>

      {/* Filter Controls */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Route className="h-5 w-5" />
            <span>轨迹筛选</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="text-sm font-medium mb-2 block flex items-center gap-2">
                <Building2 className="h-4 w-4" />
                选择Hub
              </label>
              <Select value={selectedHub} onValueChange={setSelectedHub}>
                <SelectTrigger>
                  <SelectValue placeholder="选择Hub" />
                </SelectTrigger>
                <SelectContent position="popper" className="z-[100]" sideOffset={5}>
                  {hubList.map((hub) => (
                    <SelectItem key={hub} value={hub}>
                      {hub}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block flex items-center gap-2">
                <Users className="h-4 w-4" />
                选择司机
              </label>
              <Select value={selectedDriver} onValueChange={setSelectedDriver}>
                <SelectTrigger>
                  <SelectValue placeholder="选择司机" />
                </SelectTrigger>
                <SelectContent>
                  {drivers.map((driver) => (
                    <SelectItem key={driver.driver_id} value={driver.driver_id}>
                      {`司机${driver.driver_id.slice(-4)}`}
                      <span className="ml-2 text-muted-foreground">
                        ({driver.total_records}次)
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                选择日期
              </label>
              <Input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 配送分段详情 */}
      {deliverySegments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Users className="h-5 w-5" />
                <span>{`司机${selectedDriver.slice(-4)}`} - 配送分段详情</span>
              </div>
              <Badge variant="default" className="text-base px-4 py-1">
                共 {deliverySegments.length} 个配送点
              </Badge>
            </CardTitle>
            <CardDescription>
              {selectedDate} 按时间顺序的配送路线
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">序号</TableHead>
                    <TableHead>起点地址</TableHead>
                    <TableHead>终点地址</TableHead>
                    <TableHead>收货方名称</TableHead>
                    <TableHead>订单号</TableHead>
                    <TableHead className="text-center">距离</TableHead>
                    <TableHead className="text-center">上传时间</TableHead>
                    <TableHead className="text-center">照片</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {deliverySegments.map((segment, index) => (
                    <TableRow key={index} className="hover:bg-muted/50">
                      <TableCell>
                        <Badge variant="outline">#{segment.segment_order}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="max-w-xs">
                          <div className="text-sm truncate" title={segment.start_address || '起点'}>
                            {segment.start_address || <span className="text-muted-foreground">起点</span>}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="max-w-xs">
                          <div className="text-sm truncate" title={segment.end_address}>
                            {segment.end_address}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          {segment.receiver_names || <span className="text-muted-foreground">-</span>}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm font-mono">
                          {segment.order_nos || <span className="text-muted-foreground">-</span>}
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="text-sm font-medium">
                          {segment.distance_km > 0 ? `${segment.distance_km.toFixed(2)}km` : <span className="text-muted-foreground">-</span>}
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="text-sm">
                          {segment.submit_time ? new Date(segment.submit_time).toLocaleString('zh-CN', {
                            month: '2-digit',
                            day: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit'
                          }) : <span className="text-muted-foreground">-</span>}
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        {segment.photo_urls ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handlePhotoPreview(segment.photo_urls, `配送点 #${segment.segment_order} - 照片`)}
                          >
                            <ImageIcon className="h-4 w-4 mr-1" />
                            查看
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">无照片</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 地图展示 */}
      <div>
        <AutoAdaptiveMap
            key={`${selectedDriver}-${selectedDate}`}
            points={(() => {
              // 从配送分段中提取唯一的配送点
              const uniquePoints = new Map<string, any>();

              deliverySegments.forEach((segment, index) => {
                // 添加起点(Hub或上一个配送点) - 只在第一段时添加Hub
                if (index === 0 && segment.start_address) {
                  const [startLng, startLat] = segment.start_location.split(',').map(Number);
                  uniquePoints.set(segment.start_location, {
                    id: 0,
                    longitude: startLng,
                    latitude: startLat,
                    submit_time: '',
                    address: segment.start_address,
                    name: segment.start_address
                  });
                }

                // 添加终点(配送点) - 跳过最后一段(返回Hub)
                if (segment.end_address !== deliverySegments[0]?.start_address) {
                  const [endLng, endLat] = segment.end_location.split(',').map(Number);
                  uniquePoints.set(segment.end_location, {
                    id: index + 1,
                    longitude: endLng,
                    latitude: endLat,
                    submit_time: segment.submit_time,
                    address: segment.end_address,
                    name: segment.end_address,
                    receiver_names: segment.receiver_names,
                    photo_urls: segment.photo_urls
                  });
                }
              });

              return Array.from(uniquePoints.values());
            })()}
            driverName={`司机${selectedDriver.slice(-4)}`}
            date={selectedDate}
            onPointClick={(point) => {
              console.log('点击了配送点:', point);
            }}
          />
      </div>

      {/* 照片预览弹窗 - 轮播模式 */}
      <Dialog open={photoDialogOpen} onOpenChange={setPhotoDialogOpen}>
        <DialogContent className="max-w-5xl max-h-[95vh] overflow-hidden bg-gray-900 text-white border-gray-700">
          <DialogHeader>
            <DialogTitle className="text-white">{photoTitle}</DialogTitle>
            <DialogDescription className="text-gray-300">
              第 {currentPhotoIndex + 1} / {currentPhotos.length} 张照片
            </DialogDescription>
          </DialogHeader>

          {/* 照片轮播区域 */}
          <div className="relative aspect-video bg-gray-800 rounded-lg overflow-hidden">
            {/* 当前照片 */}
            {currentPhotos.length > 0 && (
              <img
                src={currentPhotos[currentPhotoIndex]}
                alt={`照片 ${currentPhotoIndex + 1}`}
                className="w-full h-full object-contain transition-transform duration-300"
                style={{ transform: `rotate(${photoRotation}deg)` }}
                onError={(e) => {
                  (e.target as HTMLImageElement).src = '/placeholder-image.png';
                }}
              />
            )}

            {/* 上一张按钮 */}
            {currentPhotos.length > 1 && (
              <Button
                variant="outline"
                size="icon"
                className="absolute left-4 top-1/2 transform -translate-y-1/2 bg-background/80 hover:bg-background"
                onClick={prevPhoto}
              >
                <ChevronLeft className="h-6 w-6" />
              </Button>
            )}

            {/* 下一张按钮 */}
            {currentPhotos.length > 1 && (
              <Button
                variant="outline"
                size="icon"
                className="absolute right-4 top-1/2 transform -translate-y-1/2 bg-background/80 hover:bg-background"
                onClick={nextPhoto}
              >
                <ChevronRight className="h-6 w-6" />
              </Button>
            )}

            {/* 缩略图导航 */}
            {currentPhotos.length > 1 && (
              <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex gap-2">
                {currentPhotos.map((_, index) => (
                  <button
                    key={index}
                    className={`w-3 h-3 rounded-full transition-all ${
                      index === currentPhotoIndex
                        ? 'bg-primary'
                        : 'bg-muted-foreground/50 hover:bg-muted-foreground'
                    }`}
                    onClick={() => setCurrentPhotoIndex(index)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* 操作按钮和提示 */}
          <div className="flex items-center justify-between gap-4">
            {/* 操作按钮 */}
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={rotatePhoto}
                className="bg-gray-800 border-gray-600 text-white hover:bg-gray-700"
              >
                <RotateCw className="h-4 w-4 mr-2" />
                旋转
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={downloadPhoto}
                className="bg-gray-800 border-gray-600 text-white hover:bg-gray-700"
              >
                <Download className="h-4 w-4 mr-2" />
                下载
              </Button>
            </div>

            {/* 提示信息 */}
            <div className="text-sm text-gray-400">
              {currentPhotos.length > 1 && (
                <p>使用左右箭头或点击下方圆点切换照片</p>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}