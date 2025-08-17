# Git仓库分析网站技术架构文档

## 1. 架构设计

```mermaid
graph TD
  A[用户浏览器] --> B[React前端应用]
  B --> C[Node.js后端服务]
  C --> D[Supabase数据库]
  C --> E[Git分析引擎]
  C --> F[文件存储服务]

  subgraph "前端层"
    B
  end

  subgraph "后端层"
    C
    E
    F
  end

  subgraph "数据层"
    D
  end
```

## 2. 技术描述

* 前端：React\@18 + TypeScript + Tailwind CSS + Vite + Chart.js

* 后端：Node.js + Express\@4 + TypeScript

* 数据库：Supabase (PostgreSQL)

* Git分析：simple-git + node-git-stats

* 文件处理：multer + archiver

## 3. 路由定义

| 路由                 | 用途                |
| ------------------ | ----------------- |
| /                  | 首页，产品介绍和仓库上传入口    |
| /login             | 登录页面，用户身份验证       |
| /register          | 注册页面，新用户注册        |
| /dashboard/:repoId | 分析仪表板，显示仓库统计数据和图表 |
| /report/:repoId    | 详细报告页，深度分析结果和工作总结 |
| /profile           | 用户中心，账户管理和历史记录    |
| /upload            | 仓库上传页面，处理文件上传和解析  |

## 4. API定义

### 4.1 核心API

用户认证相关

```
POST /api/auth/register
```

请求参数：

| 参数名      | 参数类型   | 是否必需 | 描述     |
| -------- | ------ | ---- | ------ |
| email    | string | true | 用户邮箱地址 |
| password | string | true | 用户密码   |
| name     | string | true | 用户姓名   |

响应参数：

| 参数名     | 参数类型    | 描述      |
| ------- | ------- | ------- |
| success | boolean | 注册是否成功  |
| user    | object  | 用户信息对象  |
| token   | string  | JWT认证令牌 |

仓库上传分析

```
POST /api/repos/upload
```

请求参数：

| 参数名      | 参数类型   | 是否必需 | 描述         |
| -------- | ------ | ---- | ---------- |
| repoFile | file   | true | 压缩的Git仓库文件 |
| repoName | string | true | 仓库名称       |

响应参数：

| 参数名          | 参数类型   | 描述     |
| ------------ | ------ | ------ |
| repoId       | string | 仓库分析ID |
| status       | string | 分析状态   |
| analysisData | object | 基础分析结果 |

获取分析结果

```
GET /api/repos/:repoId/analysis
```

响应参数：

| 参数名              | 参数类型   | 描述          |
| ---------------- | ------ | ----------- |
| codeStats        | object | 代码总量统计      |
| contributors     | array  | 提交者分布数据     |
| timeDistribution | object | 提交时间分布      |
| workPattern      | object | 996工作模式检测结果 |
| weeklySummary    | array  | 每个提交者的工作总结  |

示例请求：

```json
{
  "email": "user@example.com",
  "password": "password123",
  "name": "张三"
}
```

## 5. 服务器架构图

```mermaid
graph TD
  A[客户端/前端] --> B[控制器层]
  B --> C[服务层]
  C --> D[数据访问层]
  D --> E[(Supabase数据库)]
  C --> F[Git分析服务]
  C --> G[文件处理服务]

  subgraph 服务器
    B
    C
    D
    F
    G
  end
```

## 6. 数据模型

### 6.1 数据模型定义

```mermaid
erDiagram
  USERS ||--o{ REPOSITORIES : owns
  REPOSITORIES ||--o{ ANALYSIS_RESULTS : has
  REPOSITORIES ||--o{ CONTRIBUTORS : contains
  CONTRIBUTORS ||--o{ WEEKLY_SUMMARIES : generates

  USERS {
    uuid id PK
    string email
    string password_hash
    string name
    string plan
    integer usage_count
    timestamp created_at
    timestamp updated_at
  }
  
  REPOSITORIES {
    uuid id PK
    uuid user_id FK
    string name
    string file_path
    string status
    timestamp uploaded_at
    timestamp analyzed_at
  }
  
  ANALYSIS_RESULTS {
    uuid id PK
    uuid repo_id FK
    jsonb code_stats
    jsonb time_distribution
    jsonb work_pattern
    timestamp created_at
  }
  
  CONTRIBUTORS {
    uuid id PK
    uuid repo_id FK
    string name
    string email
    integer commit_count
    integer lines_added
    integer lines_deleted
  }
  
  WEEKLY_SUMMARIES {
    uuid id PK
    uuid contributor_id FK
    string week_start
    text summary_content
    jsonb work_stats
    timestamp generated_at
  }
```

### 6.2 数据定义语言

用户表 (users)

```sql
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
```

