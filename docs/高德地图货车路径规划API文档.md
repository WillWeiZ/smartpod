# 高德地图货车路径规划API文档

## 1. API 基本信息

### 接口地址
```
https://restapi.amap.com/v4/direction/truck?parameters
```

### 请求方式
- GET
- POST（当avoidpolygons参数特别长时推荐使用）

## 2. 核心参数说明

### 必填参数
| 参数名 | 类型 | 说明 |
|--------|------|------|
| key | String | API授权密钥 |
| origin | String | 出发点坐标 |
| destination | String | 目的地坐标 |
| size | Integer | 车辆大小类别（1-4） |

### 车辆参数
| 参数名 | 类型 | 范围 | 说明 |
|--------|------|------|------|
| height | Number | 0-25.5m | 车辆高度 |
| width | Number | 0-25.5m | 车辆宽度 |
| load | Number | 0-100吨 | 车辆总重量 |
| weight | Number | 0-100吨 | 车辆额定载重 |
| axis | Integer |  | 车轴数量 |

### 其他重要参数
| 参数名 | 类型 | 说明 |
|--------|------|------|
| strategy | Integer | 路径规划策略，默认为1 |
| waypoints | String | 途径点，最多16个 |
| province | String | 车牌省份 |
| number | String | 车牌号码 |
| nosteps | Integer | 设置为1可优化性能（仅返回距离和时间） |

## 3. 路径规划策略

### TruckDriving 策略选项
- policy: 路径规划策略 (1-9)
  - 1: 最快捷模式
  - 2: 最经济模式
  - 3: 最短距离模式
  - 4: 考虑实时路况

## 4. 返回结果格式

### 响应数据结构
```json
{
  "info": "状态描述",
  "origin": "出发点坐标",
  "destination": "目的地坐标",
  "routes": [
    {
      "distance": "总距离",
      "duration": "预计用时",
      "strategy": "所用策略",
      "tolls": "过路费",
      "restriction": "限行信息",
      "steps": [
        {
          "instruction": "导航指令",
          "road": "道路名称",
          "distance": "路段距离",
          "duration": "路段用时",
          "polyline": "路径坐标串"
        }
      ]
    }
  ]
}
```

## 5. JavaScript API 使用示例

### 初始化货车路径规划
```javascript
// 创建货车路径规划实例
var truckDriving = new AMap.TruckDriving({
  policy: 1,              // 路径规划策略
  size: 2,                // 车辆大小类别
  width: 2.5,            // 车辆宽度（米）
  height: 3.0,           // 车辆高度（米）
  load: 15,              // 车辆总重量（吨）
  weight: 10,            // 车辆额定载重（吨）
  axlesNum: 2,           // 车轴数量
  extensions: 'all',      // 返回详细信息
  map: map,              // 地图实例
  panel: 'panel',        // 结果展示面板
  province: '京',        // 车牌省份
  number: 'A12345',      // 车牌号码
  cartype: 0             // 车辆类型：0-普通货车，1-电动，2-混动
});

// 坐标方式路径规划
var path = [
  { lnglat: [116.379028, 39.865042] },  // 起点
  { lnglat: [116.427281, 39.903719] },  // 途径点
  { lnglat: [116.508328, 39.919141] }   // 终点
];

truckDriving.search(path, function(status, result) {
  if (status === 'complete') {
    console.log('路径规划成功', result);
  } else {
    console.log('路径规划失败: ' + result);
  }
});

// 关键字方式路径规划
var keywordPath = [
  { keyword: '北京站', city: '010' },
  { keyword: '北京西站', city: '010' },
  { keyword: '北京大学', city: '010' }
];

truckDriving.search(keywordPath, function(status, result) {
  // 处理结果
});
```

### Web Service API调用示例
```javascript
// GET请求示例
const apiUrl = 'https://restapi.amap.com/v4/direction/truck';
const params = {
  key: 'YOUR_API_KEY',
  origin: '116.379028,39.865042',
  destination: '116.508328,39.919141',
  size: 2,
  height: 3.0,
  width: 2.5,
  load: 15,
  strategy: 1,
  province: '京',
  number: 'A12345'
};

fetch(\`\${apiUrl}?\${new URLSearchParams(params)}\`)
  .then(response => response.json())
  .then(data => {
    console.log('路径规划结果:', data);
  })
  .catch(error => {
    console.error('请求失败:', error);
  });
```

## 6. Android SDK 使用示例

```java
// 初始化路径搜索
RouteSearch mRouteSearch = new RouteSearch(this);
mRouteSearch.setRouteSearchListener(this);

// 构建货车路径查询对象
TruckRouteQuery query = new TruckRouteQuery(
    new LatLonPoint(39.865042, 116.379028), // 起点
    new LatLonPoint(39.919141, 116.508328), // 终点
    2 // 车辆大小类别
);

// 设置车辆参数
query.setTruckSize(2);
query.setTruckHeight(3.0f);
query.setTruckWidth(2.5f);
query.setTruckLoad(15.0f);
query.setProvince("京");
query.setNumber("A12345");

// 发送异步请求
mRouteSearch.calculateTruckRouteAsyn(query);
```

## 7. 货车限行处理机制

### 物理限制
- 根据传入的车辆宽度、高度、重量等参数
- 自动避开不符合车辆通行条件的道路

### 政策限行
- 根据车牌号（省份+号码）判断限行区域
- 考虑各地不同的货车限行政策

### 路牌限制
- 货车路线规划默认考虑道路标识限制
- 通行证情况按各地政策处理

## 8. 性能优化建议

### 参数优化
```javascript
// 如果只需要距离和时间，可设置nosteps=1提升性能
const optimizedParams = {
  // ... 其他参数
  nosteps: 1,  // 不返回详细步骤，提升性能
  extensions: 'base'  // 返回基础信息
};
```

### 避让区域设置
```javascript
// 设置避让多边形区域（最多3个）
truckDriving.setAvoidPolygons([
  [
    [116.368904, 39.923423],
    [116.382122, 39.923423],
    [116.382122, 39.907890],
    [116.368904, 39.907890]
  ]
]);

// 设置避让道路
truckDriving.setAvoidRoad("三环路");
```

## 9. 收费说明

- **收费接口**：货车路径规划API为物流API服务收费接口
- **申请流程**：需要通过[工单系统](https://console.amap.com/dev/ticket/type/others)提交商务合作类工单
- **试用申请**：支持试用申请，具体收费标准需联系商务
- **计费方式**：按调用次数计费（具体标准需商务洽谈）

## 10. 使用限制

### 技术限制
- 途径点最多16个
- 坐标精度最多6位小数
- 车辆参数必须在规定范围内

### 服务限制
- 需要有效的API Key
- 需要商务合作开通权限
- 调用频率有限制（具体需询问商务）

## 11. 错误码说明

| 错误码 | 说明 |
|--------|------|
| 10000 | 请求正常 |
| 10001 | key不正确或过期 |
| 10002 | 没有权限使用相应的服务 |
| 10003 | 访问已超出日访问量 |
| 20000 | 请求参数非法 |
| 20001 | 缺少必填参数 |
| 20002 | 请求协议非法 |
| 30000 | 规划失败 |
| 30001 | 规划点（包括起点、终点、途经点）不在中国范围内 |
| 30002 | 规划点（包括起点、终点、途经点）附近搜不到路 |
| 30003 | 路线计算失败，通常是由于道路连通关系导致 |

## 12. 官方参考链接

- **官方文档**: https://lbs.amap.com/api/logistic-service/guide/wagon_path/truck-route-plan-basis
- **开发者控制台**: https://console.amap.com/
- **工单系统**: https://console.amap.com/dev/ticket/type/others
- **Android SDK**: https://lbs.amap.com/api/android-navi-sdk/guide/truck-navi/truck-route-guide
- **iOS SDK**: https://lbs.amap.com/api/ios-navi-sdk/guide/truck-navi/truck-route-guide

---

*文档更新时间: 2024年*
*注意：使用前需要先申请高德地图开发者账号并获得API Key*