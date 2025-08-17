-- 修复shared_analyses表的外键约束

-- 删除现有的外键约束
ALTER TABLE IF EXISTS shared_analyses
    DROP CONSTRAINT IF EXISTS shared_analyses_created_by_fkey;

-- 更新RLS策略
DROP POLICY IF EXISTS "Users can manage their own shared analyses" ON shared_analyses;

-- 创建新的RLS策略：用户只能管理自己创建的分享记录
CREATE POLICY "Users can manage their own shared analyses" ON shared_analyses
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM repositories 
            WHERE repositories.id = shared_analyses.repo_id 
            AND repositories.user_id = auth.uid()
        )
    );

-- 确保权限正确
GRANT ALL PRIVILEGES ON shared_analyses TO authenticated;
GRANT SELECT ON shared_analyses TO anon;