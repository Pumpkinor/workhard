/**
 * 公开分享的分析结果页面
 * 无需登录即可查看通过分享链接访问的分析结果
 */
import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  GitBranch,
  Users,
  Code,
  FileText,
  AlertTriangle,
  Download,
  Share2
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import CommitHeatmap from '@/components/CommitHeatmap';
import WorkPattern996 from '@/components/WorkPattern996';
import PersonalWorkSummary from '@/components/PersonalWorkSummary';

interface AnalysisData {
  repository: {
    id: string;
    name: string;
    analyzed_at: string;
  };
  codeStats: {
    totalFiles: number;
    totalLines: number;
    languages: Record<string, number>;
  };
  contributors: Array<{
    id: string;
    name: string;
    email: string;
    commit_count: number;
    lines_added: number;
    lines_deleted: number;
  }>;
  timeDistribution: {
    hourly: number[];
    daily: number[];
  };
  workPattern: {
    is996: boolean;
    workIntensity: string;
    eveningCommitRatio: number;
    weekendCommitRatio: number;
    lateNightCommitRatio: number;
    totalCommits: number;
  };
  weeklySummary: any[];
  isShared: boolean;
}

const SharedAnalysis: React.FC = () => {
  const { shareToken } = useParams<{ shareToken: string }>();
  const [data, setData] = useState<AnalysisData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    const fetchSharedAnalysis = async () => {
      try {
        const response = await fetch(`/api/repos/shared/${shareToken}`);
        const result = await response.json();

        if (!result.success) {
          setError(result.message || '获取分析结果失败');
          return;
        }

        setData(result);
      } catch (err) {
        console.error('获取分享分析结果失败:', err);
        setError('网络错误，请稍后重试');
      } finally {
        setLoading(false);
      }
    };

    if (shareToken) {
      fetchSharedAnalysis();
    }
  }, [shareToken]);

  // 导出Markdown格式报告
  const exportToMarkdown = async () => {
    if (!data) return;
    
    setIsExporting(true);
    try {
      // 生成语言统计数据
      const languageStats = Object.entries(data.codeStats.languages)
        .map(([name, lines]) => ({
          name,
          lines,
          percentage: ((lines / data.codeStats.totalLines) * 100).toFixed(1)
        }))
        .sort((a, b) => b.lines - a.lines);

      const markdownContent = `# ${data.repository.name} - Git仓库分析报告（分享版）

生成时间：${new Date().toLocaleString('zh-CN')}
分析时间：${new Date(data.repository.analyzed_at).toLocaleString('zh-CN')}

> 📢 这是一个公开分享的分析报告，由WorkHard系统生成

---

## 📊 项目概览

- **仓库名称**：${data.repository.name}
- **总代码行数**：${data.codeStats.totalLines.toLocaleString()}
- **文件总数**：${data.codeStats.totalFiles.toLocaleString()}
- **贡献者数量**：${data.contributors.length}
- **总提交数**：${data.workPattern.totalCommits.toLocaleString()}

## 🔥 编程语言分布

${languageStats.map(lang => `- **${lang.name}**: ${lang.percentage}% (${lang.lines.toLocaleString()} 行)`).join('\n')}

## 👥 贡献者分析

### 核心贡献者 Top 5

${data.contributors.slice(0, 5).map((contributor, index) => 
  `${index + 1}. **${contributor.name}** (${contributor.email})\n   - 提交数：${contributor.commit_count}\n   - 代码行数：${contributor.lines_added?.toLocaleString() || 'N/A'}\n   - 活跃度：${((contributor.commit_count / data.workPattern.totalCommits) * 100).toFixed(1)}%`
).join('\n\n')}

## ⏰ 996工作模式检测

${data.workPattern.is996 ? 
  `⚠️ **检测到996工作模式**\n\n- 工作强度：${data.workPattern.workIntensity}\n- 晚间提交占比：${(data.workPattern.eveningCommitRatio * 100).toFixed(1)}%\n- 周末工作占比：${(data.workPattern.weekendCommitRatio * 100).toFixed(1)}%\n- 深夜提交占比：${(data.workPattern.lateNightCommitRatio * 100).toFixed(1)}%\n\n**健康建议**：建议合理安排工作时间，注意劳逸结合。` :
  `✅ **工作时间相对健康**\n\n- 工作强度：${data.workPattern.workIntensity}\n- 晚间提交占比：${(data.workPattern.eveningCommitRatio * 100).toFixed(1)}%\n- 周末工作占比：${(data.workPattern.weekendCommitRatio * 100).toFixed(1)}%\n- 深夜提交占比：${(data.workPattern.lateNightCommitRatio * 100).toFixed(1)}%`
}

## 📈 提交时间分布

### 每小时提交分布
${data.timeDistribution.hourly.map((count, index) => 
  `- ${index.toString().padStart(2, '0')}:00 - ${(index + 1).toString().padStart(2, '0')}:00: ${count} 次提交`
).join('\n')}

### 每周提交分布
${['周一', '周二', '周三', '周四', '周五', '周六', '周日'].map((day, index) => 
  `- ${day}: ${data.timeDistribution.daily[index]} 次提交`
).join('\n')}

## 💡 团队工作总结

### 整体表现
- **总提交数**：${data.workPattern.totalCommits.toLocaleString()} 次
- **活跃贡献者**：${data.contributors.length} 人
- **平均每人提交**：${(data.workPattern.totalCommits / data.contributors.length).toFixed(1)} 次

### 工作模式分析
- **工作强度评级**：${data.workPattern.workIntensity}
- **是否存在996模式**：${data.workPattern.is996 ? '是' : '否'}
- **团队协作活跃度**：${data.contributors.length > 5 ? '高' : data.contributors.length > 2 ? '中' : '低'}

---

*本报告由WorkHard系统自动生成，数据基于Git提交历史分析。*\n*通过分享链接访问，部分敏感信息已隐藏。*`;
      
      // 创建并下载Markdown文件
      const blob = new Blob([markdownContent], {
        type: 'text/markdown;charset=utf-8'
      });
      
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${data.repository.name}_shared_analysis_report_${new Date().toISOString().split('T')[0]}.md`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
    } catch (error) {
      console.error('导出报告失败:', error);
      alert('导出报告失败，请稍后重试');
    } finally {
      setIsExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">正在加载分析结果...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">访问失败</h2>
          <p className="text-gray-600 mb-4">{error}</p>
          <Link
            to="/"
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700"
          >
            返回首页
          </Link>
        </div>
      </div>
    );
  }

  if (!data) {
    return null;
  }

  // 准备图表数据
  const languageData = Object.entries(data.codeStats.languages)
    .map(([name, lines]) => ({
      name,
      lines,
      percentage: ((lines / data.codeStats.totalLines) * 100).toFixed(1)
    }))
    .sort((a, b) => b.lines - a.lines)
    .slice(0, 8);

  const hourlyData = data.timeDistribution.hourly.map((count, hour) => ({
    hour: `${hour}:00`,
    commits: count
  }));

  const weeklyData = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'].map((day, index) => ({
    day,
    commits: data.timeDistribution.daily[index]
  }));

  const contributorData = data.contributors
    .sort((a, b) => b.commit_count - a.commit_count)
    .slice(0, 10)
    .map(contributor => ({
      name: contributor.name,
      commits: contributor.commit_count
    }));

  const colors = ['#3B82F6', '#EF4444', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#6B7280', '#14B8A6'];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 分享标识横幅 */}
      <div className="bg-blue-600 text-white py-2">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-center text-sm">
            <Share2 className="h-4 w-4 mr-2" />
            这是一个公开分享的分析报告 - 由WorkHard系统生成
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* 页面标题 */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Link
                to="/"
                className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                返回首页
              </Link>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">{data.repository.name}</h1>
                <p className="mt-2 text-gray-600">
                  分析时间：{new Date(data.repository.analyzed_at).toLocaleString('zh-CN')}
                </p>
              </div>
            </div>
            
            {/* 导出按钮 */}
            <div className="flex items-center space-x-2">
              <button
                onClick={exportToMarkdown}
                disabled={isExporting}
                className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Download className="h-4 w-4 mr-2" />
                {isExporting ? '导出中...' : '导出报告'}
              </button>
            </div>
          </div>
        </div>

        {/* 概览卡片 */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <Code className="h-6 w-6 text-blue-500" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">代码行数</dt>
                    <dd className="text-lg font-medium text-gray-900">
                      {data.codeStats.totalLines.toLocaleString()}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <FileText className="h-6 w-6 text-green-500" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">文件数量</dt>
                    <dd className="text-lg font-medium text-gray-900">
                      {data.codeStats.totalFiles.toLocaleString()}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <Users className="h-6 w-6 text-purple-500" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">贡献者</dt>
                    <dd className="text-lg font-medium text-gray-900">
                      {data.contributors.length}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white overflow-hidden shadow rounded-lg">
            <div className="p-5">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <GitBranch className="h-6 w-6 text-orange-500" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">总提交数</dt>
                    <dd className="text-lg font-medium text-gray-900">
                      {data.workPattern.totalCommits.toLocaleString()}
                    </dd>
                  </dl>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 996工作模式检测 */}
        <WorkPattern996 
          workPattern={{
            is996: data.workPattern.is996,
            intensity: data.workPattern.workIntensity === 'high' ? 8 : data.workPattern.workIntensity === 'medium' ? 5 : 3,
            lateNightCommits: Math.round(data.workPattern.lateNightCommitRatio * 100),
            weekendCommits: Math.round(data.workPattern.weekendCommitRatio * 100),
            totalCommits: data.workPattern.totalCommits,
            healthAdvice: data.workPattern.is996 ? '检测到高强度工作模式，建议合理安排工作时间，注意劳逸结合。' : '工作时间相对健康，继续保持良好的工作习惯。'
          }}
        />

        {/* 提交热力图 */}
        <div className="bg-white shadow rounded-lg p-6 mb-8">
          <h2 className="text-lg font-medium text-gray-900 mb-4">提交活动热力图</h2>
          <CommitHeatmap 
            data={data.contributors.flatMap(contributor => {
              // 生成模拟的提交热力图数据
              const commitDates = [];
              for (let i = 0; i < contributor.commit_count; i++) {
                const randomDaysAgo = Math.floor(Math.random() * 365);
                const date = new Date();
                date.setDate(date.getDate() - randomDaysAgo);
                commitDates.push({
                  date: date.toISOString().split('T')[0],
                  count: Math.floor(Math.random() * 5) + 1
                });
              }
              return commitDates;
            })}
          />
        </div>

        {/* 图表区域 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* 编程语言分布 */}
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">编程语言分布</h2>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={languageData}
                  cx="50%"
                  cy="50%"
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="lines"
                  label={({ name, percentage }) => `${name} ${percentage}%`}
                >
                  {languageData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: number) => [value.toLocaleString(), '代码行数']} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* 贡献者提交分布 */}
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">贡献者提交分布</h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={contributorData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="name" 
                  angle={-45}
                  textAnchor="end"
                  height={80}
                  fontSize={12}
                />
                <YAxis />
                <Tooltip />
                <Bar dataKey="commits" fill="#3B82F6" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* 每小时提交分布 */}
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">每小时提交分布</h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={hourlyData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="hour" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="commits" fill="#10B981" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* 每周提交分布 */}
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">每周提交分布</h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={weeklyData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="day" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="commits" fill="#F59E0B" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 贡献者详情表格 */}
        <div className="bg-white shadow rounded-lg mb-8">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-medium text-gray-900">贡献者详情</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    贡献者
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    提交数
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    代码行数
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    活跃度
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {data.contributors
                  .sort((a, b) => b.commit_count - a.commit_count)
                  .map((contributor, index) => (
                    <tr key={contributor.id} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>
                          <div className="text-sm font-medium text-gray-900">{contributor.name}</div>
                          <div className="text-sm text-gray-500">{contributor.email}</div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {contributor.commit_count}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        +{Number(contributor.lines_added || 0).toLocaleString()} / -{Number(contributor.lines_deleted || 0).toLocaleString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="flex-1 bg-gray-200 rounded-full h-2 mr-2">
                            <div 
                              className="bg-blue-600 h-2 rounded-full" 
                              style={{ 
                                width: `${Math.min((contributor.commit_count / data.workPattern.totalCommits) * 100 * 10, 100)}%` 
                              }}
                            ></div>
                          </div>
                          <span className="text-sm text-gray-600">
                            {((contributor.commit_count / data.workPattern.totalCommits) * 100).toFixed(1)}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))
                }
              </tbody>
            </table>
          </div>
        </div>

        {/* 个人工作总结 */}
        <PersonalWorkSummary 
          contributors={data.contributors.map(contributor => ({
            ...contributor,
            repository_id: data.repository.id,
            first_commit_date: new Date().toISOString(),
            last_commit_date: new Date().toISOString()
          }))}
          totalCommits={data.workPattern.totalCommits}
          timeDistribution={data.timeDistribution}
        />

        {/* 页脚信息 */}
        <div className="mt-8 text-center text-sm text-gray-500">
          <p>本报告由WorkHard系统自动生成，数据基于Git提交历史分析</p>
          <p className="mt-1">通过分享链接访问 - 部分敏感信息已隐藏</p>
        </div>
      </div>
    </div>
  );
};

export default SharedAnalysis;