-- 创建用户表
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(100) NOT NULL,
    plan VARCHAR(20) DEFAULT 'free' CHECK (plan IN ('free', 'premium')),
    usage_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 创建仓库表
CREATE TABLE repositories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    file_path TEXT,
    status VARCHAR(50) DEFAULT 'uploaded' CHECK (status IN ('uploaded', 'analyzing', 'completed', 'failed')),
    uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    analyzed_at TIMESTAMP WITH TIME ZONE
);

-- 创建分析结果表
CREATE TABLE analysis_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    repo_id UUID REFERENCES repositories(id) ON DELETE CASCADE,
    code_stats JSONB,
    time_distribution JSONB,
    work_pattern JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 创建贡献者表
CREATE TABLE contributors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    repo_id UUID REFERENCES repositories(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    commit_count INTEGER DEFAULT 0,
    lines_added INTEGER DEFAULT 0,
    lines_deleted INTEGER DEFAULT 0
);

-- 创建工作总结表
CREATE TABLE weekly_summaries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    contributor_id UUID REFERENCES contributors(id) ON DELETE CASCADE,
    week_start DATE NOT NULL,
    summary_content TEXT,
    work_stats JSONB,
    generated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 创建索引
CREATE INDEX idx_repositories_user_id ON repositories(user_id);
CREATE INDEX idx_analysis_results_repo_id ON analysis_results(repo_id);
CREATE INDEX idx_contributors_repo_id ON contributors(repo_id);
CREATE INDEX idx_weekly_summaries_contributor_id ON weekly_summaries(contributor_id);
CREATE INDEX idx_weekly_summaries_week_start ON weekly_summaries(week_start DESC);

-- 设置权限
GRANT SELECT ON users, repositories, analysis_results, contributors, weekly_summaries TO anon;
GRANT ALL PRIVILEGES ON users, repositories, analysis_results, contributors, weekly_summaries TO authenticated;

-- 初始化数据
INSERT INTO users (email, password_hash, name, plan) VALUES 
('demo@example.com', '$2b$10$example_hash', '演示用户', 'premium');