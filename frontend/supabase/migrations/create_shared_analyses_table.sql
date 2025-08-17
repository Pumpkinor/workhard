-- 创建分享分析结果表
CREATE TABLE IF NOT EXISTS shared_analyses (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    repo_id UUID NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
    share_token VARCHAR(32) UNIQUE NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_by UUID NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 创建索引以提高查询性能
CREATE INDEX IF NOT EXISTS idx_shared_analyses_share_token ON shared_analyses(share_token);
CREATE INDEX IF NOT EXISTS idx_shared_analyses_repo_id ON shared_analyses(repo_id);
CREATE INDEX IF NOT EXISTS idx_shared_analyses_expires_at ON shared_analyses(expires_at);

-- 启用行级安全策略
ALTER TABLE shared_analyses ENABLE ROW LEVEL SECURITY;

-- 创建RLS策略：用户只能管理自己创建的分享记录
CREATE POLICY "Users can manage their own shared analyses" ON shared_analyses
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM repositories 
            WHERE repositories.id = shared_analyses.repo_id 
            AND repositories.user_id = auth.uid()
        )
    );

-- 创建RLS策略：允许通过有效的share_token公开访问
CREATE POLICY "Public access via valid share token" ON shared_analyses
    FOR SELECT USING (expires_at > NOW());

-- 授权给anon和authenticated角色
GRANT SELECT ON shared_analyses TO anon;
GRANT ALL PRIVILEGES ON shared_analyses TO authenticated;

-- 创建自动更新updated_at的触发器
CREATE OR REPLACE FUNCTION update_shared_analyses_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_shared_analyses_updated_at
    BEFORE UPDATE ON shared_analyses
    FOR EACH ROW
    EXECUTE FUNCTION update_shared_analyses_updated_at();