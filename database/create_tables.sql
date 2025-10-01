-- SmartPod 货运计费系统数据库表结构

-- 1. 打卡记录主表（基于CSV数据结构）
CREATE TABLE IF NOT EXISTS check_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_no TEXT NOT NULL,                    -- 订单号
    distributor_id TEXT,                       -- 分销商ID
    dealer_name TEXT,                          -- 经销商名称
    wechat_openid TEXT,                        -- 微信open_id
    username TEXT,                             -- 用户名称
    input_method TEXT,                         -- 输入方式（手动/扫码）
    submit_time DATETIME,                      -- 提交时间
    longitude REAL,                            -- 经度
    latitude REAL,                             -- 纬度
    delivery_address TEXT,                     -- 送货地址
    photo_url TEXT,                            -- 照片URL
    ocr_order_no TEXT,                         -- OCR识别单号
    receiver_name TEXT,                        -- 收货方名称
    receiver_code TEXT,                        -- 收货方编码
    receiver_longitude REAL,                   -- 收货方经度
    receiver_latitude REAL,                    -- 收货方纬度
    distance_meters REAL,                      -- 距离(米)
    submit_date DATE,                          -- 提交日期
    hub_name TEXT,                             -- 匹配Hub_Name
    hub_address TEXT,                          -- 匹配Ship_to_Address
    hub_longitude REAL,                        -- 匹配经度
    hub_latitude REAL,                         -- 匹配纬度
    branch_name TEXT,                          -- 匹配分公司名
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 2. 司机信息表
CREATE TABLE IF NOT EXISTS drivers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    driver_id TEXT UNIQUE NOT NULL,            -- 司机ID（从check_records中提取）
    driver_name TEXT,                          -- 司机姓名
    wechat_openid TEXT UNIQUE,                 -- 微信openid
    phone TEXT,                                -- 联系电话
    employee_id TEXT,                          -- 员工编号
    status TEXT DEFAULT 'active',              -- 状态（active/inactive）
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 3. 运费参数配置表
CREATE TABLE IF NOT EXISTS freight_config (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    config_name TEXT NOT NULL,                 -- 配置名称
    base_fee REAL NOT NULL DEFAULT 0,          -- 基础起运费用
    fuel_rate REAL NOT NULL DEFAULT 0,         -- 油费费率（元/公里）
    toll_fee REAL NOT NULL DEFAULT 0,          -- 过路费
    driver_wage REAL NOT NULL DEFAULT 0,       -- 司机工资
    is_active BOOLEAN DEFAULT 1,               -- 是否激活
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 4. 运费计算结果表
CREATE TABLE IF NOT EXISTS freight_calculations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    check_record_id INTEGER NOT NULL,          -- 关联打卡记录ID
    driver_id TEXT NOT NULL,                   -- 司机ID
    calculation_date DATE NOT NULL,            -- 计算日期
    segment_order INTEGER,                     -- 分段顺序
    start_location TEXT,                       -- 起始位置
    end_location TEXT,                         -- 结束位置
    distance_km REAL,                          -- 距离（公里）
    base_fee REAL,                             -- 基础费用
    fuel_cost REAL,                            -- 油费成本（距离×费率）
    toll_fee REAL,                             -- 过路费
    driver_wage REAL,                          -- 司机工资
    total_fee REAL,                            -- 总费用
    config_id INTEGER,                         -- 使用的配置ID
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (check_record_id) REFERENCES check_records(id),
    FOREIGN KEY (config_id) REFERENCES freight_config(id)
);

-- 5. 路径分段表（用于存储计算的路径分段信息）
CREATE TABLE IF NOT EXISTS route_segments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    driver_id TEXT NOT NULL,                   -- 司机ID
    route_date DATE NOT NULL,                  -- 路径日期
    segment_order INTEGER NOT NULL,            -- 分段顺序
    start_time DATETIME,                       -- 起始时间
    end_time DATETIME,                         -- 结束时间
    start_longitude REAL,                      -- 起始经度
    start_latitude REAL,                       -- 起始纬度
    end_longitude REAL,                        -- 结束经度
    end_latitude REAL,                         -- 结束纬度
    start_address TEXT,                        -- 起始地址
    end_address TEXT,                          -- 结束地址
    distance_meters REAL,                      -- 距离（米）
    distance_km REAL,                          -- 距离（公里）
    duration_minutes INTEGER,                  -- 预估时长（分钟）
    amap_route_data TEXT,                      -- 高德地图返回的路径数据(JSON)
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 创建索引提高查询性能
CREATE INDEX IF NOT EXISTS idx_check_records_submit_time ON check_records(submit_time);
CREATE INDEX IF NOT EXISTS idx_check_records_submit_date ON check_records(submit_date);
CREATE INDEX IF NOT EXISTS idx_check_records_openid ON check_records(wechat_openid);
CREATE INDEX IF NOT EXISTS idx_check_records_order_no ON check_records(order_no);
CREATE INDEX IF NOT EXISTS idx_freight_calculations_driver_date ON freight_calculations(driver_id, calculation_date);
CREATE INDEX IF NOT EXISTS idx_route_segments_driver_date ON route_segments(driver_id, route_date);

-- 插入默认运费配置
INSERT OR IGNORE INTO freight_config (config_name, base_fee, fuel_rate, toll_fee, driver_wage, is_active)
VALUES ('默认配置', 50.0, 2.0, 20.0, 100.0, 1);