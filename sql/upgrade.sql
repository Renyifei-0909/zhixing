-- 已有 bus_system 库时增量升级（保留已导入数据）
-- 用法: mysql -u root -p bus_system < sql/upgrade.sql
-- 若某列已存在会报 Duplicate column，可忽略

USE bus_system;

-- users 扩展
ALTER TABLE users ADD COLUMN status TINYINT NOT NULL DEFAULT 1 COMMENT '1正常 0禁用' AFTER role;
ALTER TABLE users ADD COLUMN update_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间' AFTER create_time;

-- bus_line 扩展
ALTER TABLE bus_line ADD COLUMN category VARCHAR(50) DEFAULT NULL COMMENT '线路类型' AFTER city;
ALTER TABLE bus_line ADD COLUMN update_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间' AFTER create_time;
ALTER TABLE bus_line MODIFY COLUMN polyline MEDIUMTEXT DEFAULT NULL COMMENT '线路轨迹坐标串';

-- bus_station 扩展
ALTER TABLE bus_station ADD COLUMN station_coord VARCHAR(50) DEFAULT NULL COMMENT '经纬度' AFTER station_order;
ALTER TABLE bus_station ADD COLUMN create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间' AFTER city;

-- 出行记录表（若不存在则创建）
CREATE TABLE IF NOT EXISTS trip_query_log (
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

-- 若表已存在但缺字段，补列
ALTER TABLE trip_query_log ADD COLUMN origin_location VARCHAR(50) DEFAULT NULL COMMENT '起点坐标' AFTER destination;
ALTER TABLE trip_query_log ADD COLUMN destination_location VARCHAR(50) DEFAULT NULL COMMENT '终点坐标' AFTER origin_location;
ALTER TABLE trip_query_log ADD COLUMN segments JSON DEFAULT NULL COMMENT '分段详情' AFTER route_summary;
ALTER TABLE trip_query_log ADD COLUMN advice_source VARCHAR(20) DEFAULT 'rule' COMMENT 'llm/rule' AFTER advice;
ALTER TABLE trip_query_log ADD COLUMN extra_context VARCHAR(500) DEFAULT NULL COMMENT '用户补充' AFTER advice_source;
ALTER TABLE trip_query_log ADD COLUMN alternatives_count INT DEFAULT NULL COMMENT '备选方案数' AFTER extra_context;

SELECT 'upgrade finished' AS message;
