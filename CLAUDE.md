# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**项目摘要**: SmartPod是基于GPS轨迹的智能货运计费系统，使用Next.js 15 + TypeScript + SQLite技术栈，通过高德地图API计算实际路径距离，实现精准的运费计算和司机日报生成。

## 项目概述

SmartPod 是一个基于GPS轨迹的智能货运计费管理系统,专为物流企业设计。系统根据司机实际配送轨迹计算运费,生成详细的司机日报,并提供可视化的数据分析功能。

## 核心技术栈

### 前端
- **Next.js 15** with App Router and Turbopack
- **TypeScript** for type safety
- **Tailwind CSS V4** for styling
- **Shadcn/ui** for UI components
- **Lucide React** for icons
- **React Leaflet** for map visualization (alternative to AMap web components)
- **Recharts** for data visualization charts

### 后端和数据
- **SQLite** (database/smartpod.db) with Better SQLite3
- **高德地图API** for route calculation and geocoding
- **Python 3** for data import scripts

## 常用命令

```bash
# 开发服务器 (在 frontend/ 目录)
npm run dev          # 启动开发服务器 (使用 Turbopack)
npm run build        # 生产构建 (使用 Turbopack)
npm run start        # 启动生产服务器
npm run lint         # 运行 ESLint 检查

# 数据库操作 (在 database/ 目录)
python import_csv_data.py                    # 导入默认CSV文件 (2025-08-20_打卡_已匹配.csv)
python import_csv_data.py [CSV文件路径]      # 导入指定CSV文件
python update_driver_nicknames.py           # 更新司机昵称信息
python ../batch_calculate_freight.py        # 批量计算运费 (从根目录运行)

# SQLite 数据库查询 (在 database/ 目录)
sqlite3 smartpod.db "SELECT COUNT(*) FROM check_records"  # 查看记录总数
sqlite3 smartpod.db "SELECT * FROM freight_config"         # 查看运费配置

# 项目安装
cd frontend && npm install                   # 安装前端依赖

# 缺失UI组件安装
npx shadcn@latest add [组件名]               # 添加缺失的shadcn/ui组件
```

## 项目架构

### 目录结构
```
frontend/src/
├── app/              # Next.js App Router 页面和API路由
│   ├── api/         # API路由 (所有路由文件名为 route.ts)
│   │   ├── records/route.ts           # 打卡记录API
│   │   ├── statistics/route.ts        # 统计数据API
│   │   ├── freight/                   # 运费相关API
│   │   │   ├── config/route.ts       # 运费配置
│   │   │   └── calculate/route.ts    # 运费计算
│   │   ├── analytics/drivers/route.ts # 司机分析
│   │   └── amap/route/route.ts       # 高德地图路径规划
│   ├── page.tsx     # 首页仪表板 (路由: /)
│   ├── freight/     # 运费配置页面 (路由: /freight)
│   ├── analytics/   # 数据分析页面 (路由: /analytics)
│   ├── reports/     # 司机日报页面 (路由: /reports)
│   ├── map/         # 地图展示页面 (路由: /map)
│   ├── debug/       # 调试页面 (路由: /debug/amap-test)
│   ├── layout.tsx   # 根布局组件
│   └── globals.css  # 全局样式 (Tailwind CSS)
├── components/
│   ├── ui/          # Shadcn/ui 基础组件 (Button, Card, Table等)
│   ├── layout/      # MainLayout 等布局组件
│   ├── dashboard/   # 仪表板组件
│   ├── map/         # 地图相关组件
│   └── reports/     # 报表组件
├── lib/
│   ├── utils.ts     # 通用工具函数 (cn等)
│   ├── database.ts  # 数据库连接配置 (Better SQLite3)
│   └── amap.ts      # 高德地图工具函数和类型定义
├── services/
│   ├── freight.ts   # FreightCalculationService - 运费计算核心逻辑
│   └── database.ts  # 数据库操作服务
├── types/
│   └── index.ts     # TypeScript 类型定义 (CheckRecord, Driver, FreightConfig等)
├── hooks/           # React 自定义 Hooks
└── utils/           # 工具函数

database/
├── smartpod.db          # SQLite 数据库文件
├── create_tables.sql    # 数据库表结构定义
└── import_csv_data.py   # CSV 数据导入脚本

项目根目录还包含:
├── batch_calculate_freight.py        # 批量运费计算脚本
├── auto_adaptive_amap_folium.py      # 自动适配地图可视化脚本
├── coordinate_converter.py           # 坐标系转换工具
├── smartpod_auto_adaptive_visualizer.py  # 可视化工具
├── mcp-streamable-http-typescript-server/  # MCP服务器相关文件
```

### 数据库设计
核心数据表(见 [create_tables.sql](database/create_tables.sql)):
- **check_records**: 打卡记录主表,存储司机GPS打卡数据 (索引:submit_time, submit_date, wechat_openid, order_no)
- **drivers**: 司机信息表 (通过 wechat_openid 与打卡记录关联)
- **freight_config**: 运费参数配置表 (base_fee, fuel_rate, toll_fee, driver_wage)
- **freight_calculations**: 运费计算结果表 (索引:driver_id + calculation_date)
- **route_segments**: 路径分段表,存储高德地图API返回的路径数据 (amap_route_data 存JSON)

### API路由
主要API端点(均在 `frontend/src/app/api/` 目录):
- `GET /api/records` - 获取打卡记录(支持筛选:driverId, startDate, endDate)
- `GET /api/statistics` - 获取统计数据(司机数量、记录总数、日期范围等)
- `GET /api/freight/config` - 获取运费配置
- `PUT /api/freight/config` - 更新运费配置
- `POST /api/freight/calculate` - 计算运费(传入driver_id, date, config_id; 直接使用route_segments表数据)
- `GET /api/analytics/drivers` - 获取司机分析数据
- `POST /api/amap/route` - 调用高德地图路径规划API(单次调用)
- `POST /api/amap/batch-calculate` - 批量调用高德地图API计算路径并存储到route_segments表
- `GET /api/delivery-points` - 获取配送点列表和统计信息

### 核心业务逻辑

**运费计算公式**:
```
总运费 = 基础起运费用 + (公里数 × 油费费率) + 过路费 + 司机工资
```

**核心数据流**:
1. CSV数据导入 → SQLite数据库
2. GPS坐标 → 高德地图API → 实际路径距离
3. 路径数据 + 运费参数 → 运费计算
4. 按司机和日期 → 生成日报

**运费计算服务 ([services/freight.ts](frontend/src/services/freight.ts))**:
- `FreightCalculationService.calculateFreight()` - 计算单条记录运费
- `FreightCalculationService.calculateDailyTotal()` - 计算司机当日总运费
- `FreightCalculationService.calculateSegmentedFreight()` - 按打卡时间顺序分段计算
- `FreightCalculationService.validateConfig()` - 验证运费配置参数

**高德地图集成 ([lib/amap.ts](frontend/src/lib/amap.ts))**:
- Web API: 货车路径规划API ([api/amap/route/route.ts](frontend/src/app/api/amap/route/route.ts)) 通过服务端调用
- JavaScript API: 地图展示、标记点、路径绘制
- 坐标格式: `[经度, 纬度]` 数组格式 (LngLatTuple)
- 需要 `NEXT_PUBLIC_AMAP_API_KEY` 环境变量

## 开发指南

### 环境配置
环境变量配置文件:`frontend/.env.local`
```
NEXT_PUBLIC_AMAP_API_KEY=<高德地图API密钥>
DATABASE_PATH=../database/smartpod.db
```

### 代码规范
- TypeScript严格模式,所有组件和函数需要类型定义 (参考 [types/index.ts](frontend/src/types/index.ts))
- CSS样式使用Tailwind CSS V4语法
- 组件使用Shadcn/ui设计系统
- API路由遵循Next.js App Router规范,均为 `route.ts` 文件
- 数据库连接通过 `lib/database.ts` 统一管理

### 数据处理注意事项
- 数据库操作使用Better SQLite3 (`better-sqlite3` 包)
- 所有SQL查询使用参数化查询防止注入攻击
- GPS坐标使用高德地图坐标系 (GCJ-02,又称火星坐标系)
- 距离单位:数据库存储米,前端显示和运费计算时转换为公里
- 运费金额:精确到分(两位小数),使用 `Math.round(amount * 100) / 100`
- 高德地图API调用有频率限制,考虑使用 `route_segments` 表缓存路径数据

### 关键架构决策
**数据库连接管理** ([lib/database.ts](frontend/src/lib/database.ts)):
- 使用单例模式管理数据库连接
- WAL模式 (`journal_mode = WAL`) 提升并发性能
- 数据库路径通过环境变量 `DATABASE_PATH` 配置(默认 `../database/smartpod.db`)

**运费计算流程**:
1. **批量路径计算**: 调用 `/api/amap/batch-calculate` 使用高德地图API计算所有打卡点之间的实际路径,结果存储到 `route_segments` 表
2. **运费计算**: 调用 `/api/freight/calculate` 从 `route_segments` 读取已计算的路径数据,应用运费公式,结果存储到 `freight_calculations` 表
3. **报表生成**: 前端组件从 `freight_calculations` 读取数据,按司机和日期聚合展示

**类型系统**:
- 所有数据类型在 [types/index.ts](frontend/src/types/index.ts) 中集中定义
- 数据库模型类型也在 [lib/database.ts](frontend/src/lib/database.ts) 中定义(应保持同步)
- API响应类型使用TypeScript严格模式确保类型安全

### 已知问题和解决方案

**Tailwind CSS V4 兼容性**:
- 某些 shadcn/ui 组件可能使用了 V3 的 class 名(如 `border-border`)
- 解决方案:在 [globals.css](frontend/src/app/globals.css) 中自定义对应的CSS变量

**地图功能限制**:
- 高德地图API需要有效密钥才能正常工作
- 货车路径规划可能需要企业级API权限
- 解决方案:确保环境变量 `NEXT_PUBLIC_AMAP_API_KEY` 正确配置

**数据导入注意事项**:
- CSV文件编码必须为UTF-8
- 默认会清空现有数据重新导入 (`DELETE FROM check_records`)
- GPS坐标数据需要有效性验证
- CSV列名映射见 [import_csv_data.py](database/import_csv_data.py):67-92

### 调试和测试
- `/debug/amap-test` - 高德地图功能测试页面(路由: [frontend/src/app/debug](frontend/src/app/debug))
- 使用浏览器开发者工具检查网络请求和控制台错误
- SQLite数据库可通过 DB Browser for SQLite 或 sqlite3 CLI 查看
- 常见问题排查:
  - 地图不显示:检查 `NEXT_PUBLIC_AMAP_API_KEY` 环境变量
  - 数据库连接失败:确认 `DATABASE_PATH` 指向正确的数据库文件
  - 运费计算错误:检查 `freight_config` 表中的参数配置
  - API路由404错误:确认路由文件位置和文件名为 `route.ts`
  - 组件导入错误:运行 `npx shadcn@latest add [组件名]` 添加缺失的UI组件
  - 端口占用:开发服务器会自动选择可用端口(默认 http://localhost:3000)
  - TypeScript类型错误:确保 [types/index.ts](frontend/src/types/index.ts) 和 [lib/database.ts](frontend/src/lib/database.ts) 中的类型定义保持同步

### 性能优化建议
- **数据库查询**: 已在关键字段上建立索引(submit_time, submit_date, wechat_openid, order_no)
- **路径计算缓存**: `route_segments` 表缓存高德地图API响应,避免重复调用
- **批量操作**: 使用 `/api/amap/batch-calculate` 批量处理路径计算,减少API调用次数
- **分页查询**: 大数据量查询应实现分页(目前部分API已支持)

### 快速启动指南
1. **环境准备**: 确保已安装 Node.js 18+ 和 Python 3.8+
2. **前端启动**: `cd frontend && npm install && npm run dev`
3. **数据导入**: `cd database && python import_csv_data.py`
4. **访问应用**: 打开 http://localhost:3000 (开发服务器会自动选择可用端口)
5. **查看数据**: 使用 sqlite3 CLI 或 DB Browser for SQLite 查看数据库

### 开发工作流
**典型的功能开发流程**:
1. 在 `frontend/src/app/api/` 中创建或修改API路由
2. 在 `frontend/src/services/` 中实现业务逻辑
3. 在 `frontend/src/components/` 中创建React组件
4. 在 `frontend/src/types/` 中定义TypeScript类型
5. 运行 `npm run lint` 检查代码规范
6. 测试API功能和前端交互

**数据库相关开发**:
- 修改表结构: 编辑 `database/create_tables.sql` 后重新创建数据库
- 批量导入数据: 使用 `database/import_csv_data.py` 脚本
- 性能分析: 使用SQLite EXPLAIN QUERY PLAN分析查询性能