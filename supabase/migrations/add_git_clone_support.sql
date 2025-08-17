-- 添加Git克隆支持的数据库迁移
-- 为repositories表添加source_url和is_private字段，并更新status约束

-- 添加source_url字段用于存储Git仓库URL
ALTER TABLE repositories ADD COLUMN source_url TEXT;

-- 添加is_private字段用于标识是否为私有仓库
ALTER TABLE repositories ADD COLUMN is_private BOOLEAN DEFAULT FALSE;

-- 更新status字段的约束，添加'cloning'状态
ALTER TABLE repositories DROP CONSTRAINT IF EXISTS repositories_status_check;
ALTER TABLE repositories ADD CONSTRAINT repositories_status_check 
  CHECK (status IN ('uploaded', 'cloning', 'analyzing', 'completed', 'failed'));

-- 为source_url字段添加索引以提高查询性能
CREATE INDEX IF NOT EXISTS idx_repositories_source_url ON repositories(source_url);

-- 为is_private字段添加索引
CREATE INDEX IF NOT EXISTS idx_repositories_is_private ON repositories(is_private);

-- 添加注释
COMMENT ON COLUMN repositories.source_url IS 'Git仓库的源URL地址';
COMMENT ON COLUMN repositories.is_private IS '标识仓库是否为私有仓库';