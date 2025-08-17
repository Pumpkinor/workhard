# Git仓库分析网站

一个基于React + Express + Supabase的Git仓库分析平台，帮助开发者分析代码仓库的工作模式，检测996工作制，并提供详细的数据可视化报告。

## 功能特性

### 🔐 用户认证
- 用户注册和登录
- JWT令牌认证
- 安全的会话管理

### 📊 仓库分析
- Git仓库上传和解析
- 提交历史分析
- 贡献者统计
- 代码行数统计

### 🕒 工作模式检测
- 996工作制检测
- 工作时间分布分析
- 工作强度评估
- 个人工作总结

### 📈 数据可视化
- 交互式图表展示
- 周工作统计
- 贡献者排行
- 时间趋势分析

### 📋 报告系统
- 详细分析报告
- 数据导出功能
- 历史记录查看

## 技术栈

### 前端
- **React 18** - 用户界面框架
- **TypeScript** - 类型安全
- **Vite** - 构建工具
- **Tailwind CSS** - 样式框架
- **Recharts** - 图表库
- **React Router** - 路由管理
- **Zustand** - 状态管理
- **Lucide React** - 图标库

### 后端
- **Express.js** - Web框架
- **TypeScript** - 类型安全
- **Multer** - 文件上传
- **JWT** - 身份验证
- **Bcrypt** - 密码加密

### 数据库
- **Supabase** - 后端即服务
- **PostgreSQL** - 关系型数据库
- **Row Level Security** - 数据安全

## 项目结构

```
workhard/
├── src/                    # 前端源码
│   ├── components/         # React组件
│   ├── pages/             # 页面组件
│   ├── contexts/          # React上下文
│   ├── store/             # 状态管理
│   ├── types/             # TypeScript类型定义
│   └── utils/             # 工具函数
├── api/                   # 后端API
│   ├── routes/            # 路由处理
│   ├── middleware/        # 中间件
│   ├── utils/             # 工具函数
│   └── server.ts          # 服务器入口
├── supabase/              # 数据库配置
│   └── migrations/        # 数据库迁移文件
├── shared/                # 共享类型定义
└── dist/                  # 构建输出
```

## 快速开始

### 环境要求
- Node.js 18+
- npm 或 pnpm
- Supabase账户

### 安装依赖

```bash
npm install
# 或
pnpm install
```

### 环境配置

1. 创建 `.env` 文件：

```env
# Supabase配置
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# JWT密钥
JWT_SECRET=your_jwt_secret

# 服务器配置
PORT=3001
```

2. 配置Supabase数据库：
   - 运行 `supabase/migrations/` 中的SQL文件
   - 设置Row Level Security策略
   - 配置用户权限

### 开发模式

```bash
npm run dev
```

这将同时启动：
- 前端开发服务器 (http://localhost:5173)
- 后端API服务器 (http://localhost:3001)

### 生产构建

```bash
npm run build
```

### 代码检查

```bash
npm run check
```

## 数据库结构

### 主要数据表

- **users** - 用户信息
- **repositories** - 仓库信息
- **analysis_results** - 分析结果
- **contributors** - 贡献者信息
- **weekly_summaries** - 周工作统计

### 权限配置

项目使用Supabase的Row Level Security (RLS) 确保数据安全：
- 用户只能访问自己的数据
- 匿名用户可以注册和登录
- 认证用户可以进行完整操作

## 部署

### Vercel部署

1. 连接GitHub仓库到Vercel
2. 配置环境变量
3. 使用提供的 `vercel.json` 配置
4. 自动部署

### 环境变量配置

在Vercel中设置以下环境变量：
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `JWT_SECRET`

## API文档

### 认证接口
- `POST /api/auth/register` - 用户注册
- `POST /api/auth/login` - 用户登录
- `GET /api/auth/profile` - 获取用户信息

### 仓库接口
- `POST /api/repositories/upload` - 上传仓库
- `GET /api/repositories` - 获取仓库列表
- `GET /api/repositories/:id` - 获取仓库详情
- `GET /api/repositories/:id/analysis` - 获取分析结果

## 贡献指南

1. Fork项目
2. 创建功能分支
3. 提交更改
4. 推送到分支
5. 创建Pull Request

## 许可证

MIT License

## 联系方式

如有问题或建议，请创建Issue或联系开发团队。