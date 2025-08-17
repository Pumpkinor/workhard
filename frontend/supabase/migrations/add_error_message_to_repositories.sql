-- 添加错误信息字段到repositories表
ALTER TABLE repositories ADD COLUMN IF NOT EXISTS error_message TEXT;

-- 更新现有失败记录的错误信息
UPDATE repositories 
SET error_message = '分析失败' 
WHERE status = 'failed' AND error_message IS NULL;