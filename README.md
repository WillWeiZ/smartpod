# SmartPod 货运计费系统

## 📋 项目概述

SmartPod 是一个基于GPS轨迹的智能货运计费管理系统，专为物流企业设计。系统能够根据司机的实际配送轨迹计算运费，生成详细的司机日报，并提供可视化的数据分析功能。

### 核心功能
- 🚛 **运费计算引擎** - 基于公式：基础起运费用 + 公里数×油费 + 过路费 + 司机工资
- 📍 **GPS轨迹分析** - 基于打卡GPS数据展示真实配送路径
- 📊 **司机日报** - 生成详细的司机配送报表和统计数据
- 🗺️ **地图可视化** - 集成高德地图展示配送轨迹和路径规划
- ⚙️ **参数配置** - 灵活的运费参数实时调节功能

## 🏗️ 项目架构

```
smartpod/
├── database/                 # 数据库相关文件
│   ├── smartpod.db          # SQLite数据库文件
│   ├── create_tables.sql    # 数据库表结构脚本
│   └── import_csv_data.py   # CSV数据导入工具
├── docs/                    # 项目文档
│   ├── todo.md             # 开发任务清单
│   ├── 产品需求确认文档.md    # 产品需求文档
│   └── 高德地图货车路径规划API文档.md
├── scripts/                 # 脚本和数据文件
│   └── 2025-08-20_打卡_已匹配.csv
├── frontend/                # Next.js前端应用
│   ├── src/
│   │   ├── app/            # Next.js App Router
│   │   ├── components/     # React组件
│   │   │   ├── ui/        # Shadcn/ui基础组件
│   │   │   ├── layout/    # 布局组件
│   │   │   ├── dashboard/ # 仪表板组件
│   │   │   ├── map/       # 地图相关组件
│   │   │   └── reports/   # 报表组件
│   │   ├── lib/           # 工具库和配置
│   │   ├── services/      # 业务服务层
│   │   ├── types/         # TypeScript类型定义
│   │   └── hooks/         # React Hooks
│   ├── public/            # 静态资源
│   └── package.json       # 依赖配置
├── CLAUDE.md              # Claude Code配置
└── README.md              # 项目说明文档
```

## 🛠️ 技术栈

### 前端技术
- **Next.js 15** - React全栈框架，使用App Router
- **TypeScript** - 静态类型检查
- **Tailwind CSS V4** - 原子化CSS框架
- **Shadcn/ui** - 现代化UI组件库
- **Lucide React** - 图标库

### 后端和数据
- **SQLite** - 轻量级关系型数据库
- **Better SQLite3** - Node.js SQLite驱动
- **高德地图API** - 地图服务和路径计算

### 开发工具
- **ESLint** - 代码质量检查
- **Python 3** - 数据处理和导入脚本

## 📊 数据库设计

### 核心数据表

1. **check_records** - 打卡记录主表
   - 存储司机打卡时间、位置、订单信息
   - 包含GPS坐标、配送地址、照片等信息

2. **drivers** - 司机信息表
   - 司机基本信息和状态管理

3. **freight_config** - 运费参数配置表
   - 可配置的运费计算参数

4. **freight_calculations** - 运费计算结果表
   - 存储分段计算的运费详情

5. **route_segments** - 路径分段表
   - 存储高德地图API返回的路径数据

## 🚀 快速开始

### 环境要求
- Node.js 18+
- Python 3.8+
- npm 或 yarn

### 启动步骤

1. **克隆项目**
   ```bash
   git clone <repository-url>
   cd smartpod
   ```

2. **安装前端依赖**
   ```bash
   cd frontend
   npm install
   ```

3. **数据库初始化**
   ```bash
   # 已包含初始化的数据库文件
   cd ../database
   python import_csv_data.py
   ```

4. **启动开发服务器**
   ```bash
   cd ../frontend
   npm run dev
   ```

5. **访问应用**
   - 打开浏览器访问：http://localhost:3000

## 📋 主要功能模块

### 1. 仪表板 (/)
- 数据概览和统计信息
- 快速操作入口
- 系统状态监控

### 2. 打卡记录 (/records)
- 司机打卡数据查看
- 数据筛选和搜索
- 详细信息展示

### 3. 运费计算 (/freight)
- 运费参数配置
- 实时运费计算
- 分段运费明细

### 4. 司机日报 (/reports)
- 按司机生成日报
- 多维度数据统计
- 报表导出功能

### 5. 地图轨迹 (/map)
- GPS轨迹可视化
- 配送路径展示
- 高德地图集成

### 6. 数据统计 (/analytics)
- 多维度数据分析
- 图表可视化
- 效率分析报告

### 7. 系统设置 (/settings)
- 运费参数管理
- 系统配置选项
- 用户权限设置

## 🔧 核心服务

### 运费计算服务 (FreightCalculationService)
- 实现核心运费计算逻辑
- 支持分段计算和汇总
- 参数验证和格式化

### 数据库服务 (DatabaseService)
- 统一的数据库操作接口
- 数据查询和统计功能
- 事务管理和错误处理

## 📈 数据概览

### 当前数据状态
- **打卡记录**: 176条 (2025-08-20)
- **活跃司机**: 17人
- **覆盖区域**: 吉安、赣州、郴州等地区
- **数据质量**: 100%成功导入

### 司机活跃度 TOP 5
1. oueuz7WX7KjHVrnYfaF6upmU75JA - 51次打卡 (29.0%)
2. oueuz7Yl0HrkTHA8njYy5uD3V850 - 30次打卡 (17.0%)
3. oueuz7ekdlksGvYY9gYfuHaZvD_g - 15次打卡 (8.5%)
4. oueuz7armHXPiHjybjSuzD6ui54Y - 13次打卡 (7.4%)
5. oueuz7dS4WJ1X0-e6-_T4-64zjd4 - 12次打卡 (6.8%)

## 🎯 开发计划

### 已完成 ✅
- [x] 项目架构搭建
- [x] 数据库设计和数据导入
- [x] Next.js前端框架配置
- [x] 基础UI组件和布局
- [x] 核心服务层设计

### 进行中 🚧
- [ ] 运费计算引擎完善
- [ ] 高德地图API集成
- [ ] 司机日报功能

### 待开发 📋
- [ ] 数据可视化图表
- [ ] Excel/PDF导出功能
- [ ] 高级筛选和搜索
- [ ] 性能优化和缓存

## 🤝 贡献指南

1. Fork 项目
2. 创建功能分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启 Pull Request

## 📄 开源协议

MIT License - 详见 [LICENSE](LICENSE) 文件

## 📞 联系方式

- 项目维护者：Will
- 技术支持：通过GitHub Issues

---

*最后更新：2024年9月27日*