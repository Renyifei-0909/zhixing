SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP DATABASE IF EXISTS bus_system;
CREATE DATABASE bus_system DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

-- 1. 用户表（登录 / 注册）
DROP TABLE IF EXISTS trip_query_log;
DROP TABLE IF EXISTS line_cluster;
DROP TABLE IF EXISTS bus_station;
DROP TABLE IF EXISTS bus_line;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL COMMENT '用户名',
    password VARCHAR(100) NOT NULL COMMENT '密码（后续可改 bcrypt）',
    role VARCHAR(20) NOT NULL DEFAULT 'user' COMMENT '角色: admin / user',
    status TINYINT NOT NULL DEFAULT 1 COMMENT '1正常 0禁用',
    create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '注册时间',
    update_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    UNIQUE KEY uk_username (username),
    KEY idx_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户表';

INSERT INTO users (username, password, role) VALUES
('admin', '123456', 'admin'),
('test', '123456', 'user');

-- 2. 公交线路表
CREATE TABLE bus_line (
    line_id INT AUTO_INCREMENT PRIMARY KEY,
    line_name VARCHAR(100) NOT NULL COMMENT '线路名称',
    total_price VARCHAR(50) DEFAULT NULL COMMENT '票价，如 2元 / 2~4元',
    city VARCHAR(50) DEFAULT NULL COMMENT '所属行政区',
    category VARCHAR(50) DEFAULT NULL COMMENT '线路类型，如 汉口线路 / 市郊线路',
    polyline MEDIUMTEXT DEFAULT NULL COMMENT '线路轨迹坐标串',
    station_count INT NOT NULL DEFAULT 0 COMMENT '站点数量',
    create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    UNIQUE KEY uk_line_city (line_name, city),
    KEY idx_line_name (line_name),
    KEY idx_city (city),
    KEY idx_category (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='公交线路表';


-- ============================================================
-- 3. 公交站点表（一线路多站点）
-- ============================================================
CREATE TABLE bus_station (
    station_id INT AUTO_INCREMENT PRIMARY KEY,
    line_id INT NOT NULL COMMENT '所属线路ID',
    station_name VARCHAR(100) NOT NULL COMMENT '站点名称',
    station_order INT NOT NULL COMMENT '站序，从1开始',
    station_coord VARCHAR(50) DEFAULT NULL COMMENT '经纬度 经度,纬度',
    city VARCHAR(50) DEFAULT NULL COMMENT '所属行政区',
    create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    UNIQUE KEY uk_line_order (line_id, station_order),
    UNIQUE KEY uk_line_station (line_id, station_name),
    KEY idx_station_name (station_name),
    KEY idx_city (city),
    KEY idx_line_id (line_id),
    CONSTRAINT fk_station_line FOREIGN KEY (line_id) REFERENCES bus_line(line_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='公交站点表';


-- 4. 线路聚类结果（KMeans 智能分类）
CREATE TABLE line_cluster (
    cluster_id INT AUTO_INCREMENT PRIMARY KEY,
    line_id INT NOT NULL COMMENT '线路ID',
    cluster_label INT DEFAULT NULL COMMENT '聚类编号 0,1,2...',
    cluster_name VARCHAR(100) DEFAULT NULL COMMENT '聚类名称，如 城区短线',
    station_count INT DEFAULT NULL COMMENT '站点数（分析快照）',
    price_value DECIMAL(6,2) DEFAULT NULL COMMENT '数值化票价（分析用）',
    update_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    UNIQUE KEY uk_line_id (line_id),
    KEY idx_cluster_label (cluster_label),
    KEY idx_cluster_name (cluster_name),
    CONSTRAINT fk_cluster_line FOREIGN KEY (line_id) REFERENCES bus_line(line_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='线路聚类结果表';


-- 5. 出行查询记录（出行建议 + 大模型）
CREATE TABLE trip_query_log (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT DEFAULT NULL COMMENT '用户ID，未登录为空',
    origin VARCHAR(200) NOT NULL COMMENT '起点',
    destination VARCHAR(200) NOT NULL COMMENT '终点',
    origin_location VARCHAR(50) DEFAULT NULL COMMENT '起点坐标 经度,纬度',
    destination_location VARCHAR(50) DEFAULT NULL COMMENT '终点坐标 经度,纬度',
    preference VARCHAR(30) NOT NULL COMMENT 'time_shortest/few_transfers/less_walking/lowest_fare',
    duration_min INT DEFAULT NULL COMMENT '预计耗时(分钟)',
    transfer_count INT DEFAULT NULL COMMENT '换乘次数',
    walking_distance_m INT DEFAULT NULL COMMENT '步行距离(米)',
    fare VARCHAR(50) DEFAULT NULL COMMENT '参考票价',
    route_summary TEXT COMMENT '线路摘要',
    segments JSON DEFAULT NULL COMMENT '分段详情 JSON',
    advice TEXT COMMENT '出行建议文案',
    advice_source VARCHAR(20) DEFAULT 'rule' COMMENT '建议来源: llm / rule',
    extra_context VARCHAR(500) DEFAULT NULL COMMENT '用户补充说明',
    alternatives_count INT DEFAULT NULL COMMENT '备选方案数量',
    create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '查询时间',
    KEY idx_user_id (user_id),
    KEY idx_create_time (create_time),
    KEY idx_preference (preference),
    CONSTRAINT fk_trip_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='出行查询记录表';

SET FOREIGN_KEY_CHECKS = 1;

-- 导入数据后执行:
--   cd backend && python import_bus_data.py
