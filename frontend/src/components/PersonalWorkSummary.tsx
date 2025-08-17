/**
 * 个人工作总结组件
 * 显示个人工作习惯、效率分析和改进建议
 */
import { useState, useMemo } from 'react';
import {
  User,
  Calendar,
  Clock,
  TrendingUp,
  Target,
  Award,
  Coffee,
  Moon,
  Sun,
  Activity,
  ChevronDown,
  Users,
  Lightbulb
} from 'lucide-react';
import { Contributor } from '@/store/useAppStore';

interface PersonalWorkSummaryProps {
  contributors: Contributor[];
  totalCommits: number;
  timeDistribution: {
    hourly: number[];
    daily: number[];
  };
  className?: string;
}

const PersonalWorkSummary: React.FC<PersonalWorkSummaryProps> = ({
  contributors,
  totalCommits,
  timeDistribution,
  className = ''
}) => {
  // 用户选择状态：'all' 表示查看所有用户，具体ID表示查看单个用户
  const [selectedUserId, setSelectedUserId] = useState<string>('all');
  
  // 获取当前选中的贡献者或所有贡献者
  const currentContributor = useMemo(() => {
    if (selectedUserId === 'all') {
      return null;
    }
    return contributors.find(c => c.id === selectedUserId) || contributors[0];
  }, [selectedUserId, contributors]);
  
  // 获取最活跃的贡献者（用于默认显示）
  const topContributor = contributors.reduce((prev: any, current: any) => 
    (prev.commit_count > current.commit_count) ? prev : current
  );

  // 分析工作时间偏好
  const analyzeWorkingHours = () => {
    const hourlyCommits = timeDistribution.hourly;
    let peakHour = 0;
    let maxCommits = 0;
    
    hourlyCommits.forEach((commits: number, hour: number) => {
      if (commits > maxCommits) {
        maxCommits = commits;
        peakHour = hour;
      }
    });
    
    const getTimeCategory = (hour: number) => {
      if (hour >= 6 && hour < 12) return { category: '上午', icon: <Sun className="h-4 w-4" />, color: 'text-yellow-600' };
      if (hour >= 12 && hour < 18) return { category: '下午', icon: <Sun className="h-4 w-4" />, color: 'text-orange-600' };
      if (hour >= 18 && hour < 22) return { category: '晚上', icon: <Moon className="h-4 w-4" />, color: 'text-blue-600' };
      return { category: '深夜', icon: <Moon className="h-4 w-4" />, color: 'text-purple-600' };
    };
    
    return {
      peakHour,
      maxCommits,
      timeInfo: getTimeCategory(peakHour)
    };
  };

  // 分析工作日偏好
  const analyzeWorkingDays = () => {
    const dailyCommits = timeDistribution.daily;
    const dayNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    
    let peakDay = 0;
    let maxCommits = 0;
    
    dailyCommits.forEach((commits: number, day: number) => {
      if (commits > maxCommits) {
        maxCommits = commits;
        peakDay = day;
      }
    });
    
    const weekdayCommits = dailyCommits.slice(1, 6).reduce((sum: number, commits: number) => sum + commits, 0);
    const weekendCommits = dailyCommits[0] + dailyCommits[6];
    const weekendRatio = weekendCommits / (weekdayCommits + weekendCommits);
    
    return {
      peakDay: dayNames[peakDay],
      maxCommits,
      weekendRatio,
      isWeekendWorker: weekendRatio > 0.2
    };
  };

  // 计算工作效率指标
  const calculateEfficiencyMetrics = () => {
    const isTeamView = selectedUserId === 'all';
    
    if (isTeamView) {
      // 团队整体视图：计算整个团队的日期范围
      const validContributors = contributors.filter(c => 
        c.first_commit_date && c.last_commit_date
      );
      
      if (validContributors.length === 0) {
        return {
          totalDays: 0,
          avgCommitsPerDay: 0,
          avgLinesPerCommit: 0,
          productivity: 'low'
        };
      }
      
      // 找到最早的首次提交日期和最晚的最后提交日期
      const earliestDate = new Date(Math.min(...validContributors.map(c => 
        new Date(c.first_commit_date).getTime()
      )));
      const latestDate = new Date(Math.max(...validContributors.map(c => 
        new Date(c.last_commit_date).getTime()
      )));
      
      // 计算存在提交的天数（活跃天数）
      const activeDays = new Set(
        contributors.flatMap(c => {
          // 这里需要从实际的提交数据中获取日期，暂时使用估算
          // 基于提交数量和时间范围估算活跃天数
          const commitDays = Math.min(c.commit_count, Math.ceil((latestDate.getTime() - earliestDate.getTime()) / (1000 * 60 * 60 * 24)));
          return Array.from({length: commitDays}, (_, i) => {
            const date = new Date(earliestDate.getTime() + i * 24 * 60 * 60 * 1000);
            return date.toDateString();
          });
        })
      ).size;
      
      const totalDays = activeDays;
      const avgCommitsPerDay = activeDays > 0 ? totalCommits / activeDays : 0;
      
      // 团队平均每次提交的代码行数
      const totalLines = contributors.reduce((sum: number, c: any) => 
        sum + Number(c.lines_added || 0) + Number(c.lines_deleted || 0), 0
      );
      const avgLinesPerCommit = totalCommits > 0 ? totalLines / totalCommits : 0;
      
      return {
        totalDays,
        avgCommitsPerDay,
        avgLinesPerCommit,
        productivity: avgCommitsPerDay > 2 ? 'high' : avgCommitsPerDay > 1 ? 'medium' : 'low'
      };
    } else {
      // 单个用户视图：使用原有逻辑
      const targetContributor = currentContributor || topContributor;
      const targetCommits = currentContributor ? currentContributor.commit_count : (topContributor?.commit_count || 0);
      
      if (!targetContributor || !targetContributor.first_commit_date || !targetContributor.last_commit_date) {
        return {
          totalDays: 0,
          avgCommitsPerDay: 0,
          avgLinesPerCommit: 0,
          productivity: 'low'
        };
      }
      
      const totalDays = Math.ceil((new Date(targetContributor.last_commit_date).getTime() - 
                    new Date(targetContributor.first_commit_date).getTime()) / (1000 * 60 * 60 * 24));
      
      const avgCommitsPerDay = totalDays > 0 ? targetCommits / totalDays : 0;
      const avgLinesPerCommit = targetContributor.commit_count > 0 ? 
        (Number(targetContributor.lines_added || 0) + Number(targetContributor.lines_deleted || 0)) / targetContributor.commit_count : 0;
      
      return {
        totalDays,
        avgCommitsPerDay,
        avgLinesPerCommit,
        productivity: avgCommitsPerDay > 2 ? 'high' : avgCommitsPerDay > 1 ? 'medium' : 'low'
      };
    }
  };

  const workingHours = analyzeWorkingHours();
  const workingDays = analyzeWorkingDays();
  const efficiency = calculateEfficiencyMetrics();

  // 生成个性化建议
  const generatePersonalizedTips = () => {
    const tips: any[] = [];
    const isTeamView = selectedUserId === 'all';
    
    if (workingHours.peakHour >= 22 || workingHours.peakHour <= 6) {
      tips.push({
        icon: <Moon className="h-5 w-5 text-purple-500" />,
        title: '作息调整建议',
        content: isTeamView ? '团队高峰工作时间在深夜，建议调整整体作息安排。' : '您的高峰工作时间在深夜，建议调整作息，保证充足睡眠。'
      });
    }
    
    if (workingDays.weekendRatio > 0.3) {
      tips.push({
        icon: <Calendar className="h-5 w-5 text-blue-500" />,
        title: '休息时间建议',
        content: isTeamView ? '团队周末工作较多，建议合理安排团队休息时间。' : '周末工作较多，建议合理安排休息时间，保持工作生活平衡。'
      });
    }
    
    if (efficiency.productivity === 'high') {
      tips.push({
        icon: <Award className="h-5 w-5 text-green-500" />,
        title: '效率表现优秀',
        content: isTeamView ? '团队整体工作效率很高，请继续保持这种良好的协作节奏。' : '您的工作效率很高，请继续保持这种良好的工作节奏。'
      });
    } else if (efficiency.productivity === 'low') {
      tips.push({
        icon: <Target className="h-5 w-5 text-orange-500" />,
        title: '效率提升建议',
        content: isTeamView ? '团队可以尝试敏捷开发或时间管理工具来提高整体效率。' : '可以尝试番茄工作法或时间块管理来提高工作效率。'
      });
    }
    
    if (efficiency.avgLinesPerCommit > 200) {
      tips.push({
        icon: <Coffee className="h-5 w-5 text-brown-500" />,
        title: '提交粒度建议',
        content: isTeamView ? '团队单次提交代码量较大，建议制定代码提交规范。' : '单次提交代码量较大，建议将大的功能拆分成小的提交。'
      });
    }
    
    if (isTeamView && contributors.length > 1) {
      tips.push({
        icon: <Users className="h-5 w-5 text-indigo-500" />,
        title: '团队协作建议',
        content: `团队共有${contributors.length}名贡献者，建议定期进行代码审查和知识分享。`
      });
    }
    
    return tips;
  };

  const personalizedTips = generatePersonalizedTips();

  return (
    <div className={`space-y-6 ${className}`}>
      {/* 个人工作概览 */}
      <div className="bg-white shadow rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-medium text-gray-900 flex items-center">
            {selectedUserId === 'all' ? <Users className="h-5 w-5 mr-2" /> : <User className="h-5 w-5 mr-2" />}
            {selectedUserId === 'all' ? '团队工作总结' : '个人工作总结'}
          </h2>
          
          {/* 用户选择下拉菜单 */}
          <div className="relative">
            <select
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="appearance-none bg-white border border-gray-300 rounded-md px-4 py-2 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">查看所有用户</option>
              {contributors.map((contributor) => (
                <option key={contributor.id} value={contributor.id}>
                  {contributor.name}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
          </div>
        </div>
        
        {contributors.length > 0 && (
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-4">
            {selectedUserId === 'all' ? (
              // 团队整体视图
              <div>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">团队整体表现</h3>
                    <p className="text-sm text-gray-600">{contributors.length} 名贡献者</p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-blue-600">{totalCommits}</div>
                    <div className="text-sm text-gray-600">总提交数</div>
                  </div>
                </div>
                
                <div className="mt-4 grid grid-cols-2 gap-4">
                  <div className="text-center">
                    <div className="text-lg font-semibold text-green-600">
                      +{contributors.reduce((sum, c) => sum + Number(c.lines_added || 0), 0).toLocaleString()}
                    </div>
                    <div className="text-xs text-gray-600">总新增代码行</div>
                  </div>
                  <div className="text-center">
                    <div className="text-lg font-semibold text-red-600">
                      -{contributors.reduce((sum, c) => sum + Number(c.lines_deleted || 0), 0).toLocaleString()}
                    </div>
                    <div className="text-xs text-gray-600">总删除代码行</div>
                  </div>
                </div>
              </div>
            ) : (
              // 单个用户视图
              <div>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">{(currentContributor || topContributor).name}</h3>
                    <p className="text-sm text-gray-600">{(currentContributor || topContributor).email}</p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-blue-600">{(currentContributor || topContributor).commit_count}</div>
                    <div className="text-sm text-gray-600">次提交</div>
                  </div>
                </div>
                
                <div className="mt-4 grid grid-cols-2 gap-4">
                  <div className="text-center">
                    <div className="text-lg font-semibold text-green-600">
                      +{Number((currentContributor || topContributor).lines_added || 0).toLocaleString()}
                    </div>
                    <div className="text-xs text-gray-600">新增代码行</div>
                  </div>
                  <div className="text-center">
                    <div className="text-lg font-semibold text-red-600">
                      -{Number((currentContributor || topContributor).lines_deleted || 0).toLocaleString()}
                    </div>
                    <div className="text-xs text-gray-600">删除代码行</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 工作习惯分析 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 时间偏好 */}
        <div className="bg-white shadow rounded-lg p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center">
            <Clock className="h-5 w-5 mr-2" />
            {selectedUserId === 'all' ? '团队工作时间偏好' : '工作时间偏好'}
          </h3>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <div className="flex items-center">
                {workingHours.timeInfo.icon}
                <span className={`ml-2 font-medium ${workingHours.timeInfo.color}`}>
                  {workingHours.timeInfo.category}
                </span>
              </div>
              <div className="text-right">
                <div className="font-semibold">{workingHours.peakHour}:00</div>
                <div className="text-sm text-gray-600">{selectedUserId === 'all' ? '团队高峰时段' : '高峰时段'}</div>
              </div>
            </div>
            
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <div className="flex items-center">
                <Calendar className="h-4 w-4" />
                <span className="ml-2 font-medium">{workingDays.peakDay}</span>
              </div>
              <div className="text-right">
                <div className="font-semibold">{workingDays.maxCommits}</div>
                <div className="text-sm text-gray-600">{selectedUserId === 'all' ? '团队最多提交' : '最多提交'}</div>
              </div>
            </div>
          </div>
        </div>

        {/* 效率指标 */}
        <div className="bg-white shadow rounded-lg p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center">
            <Activity className="h-5 w-5 mr-2" />
            {selectedUserId === 'all' ? '团队效率指标' : '效率指标'}
          </h3>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">
                {selectedUserId === 'all' ? '团队日均提交' : '日均提交'}
              </span>
              <span className="font-semibold">{efficiency.avgCommitsPerDay.toFixed(1)} 次</span>
            </div>
            
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">单次提交代码量</span>
              <span className="font-semibold">{Math.round(efficiency.avgLinesPerCommit)} 行</span>
            </div>
            
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">
                {selectedUserId === 'all' ? '团队效率' : '工作效率'}
              </span>
              <span className={`font-semibold ${
                efficiency.productivity === 'high' ? 'text-green-600' :
                efficiency.productivity === 'medium' ? 'text-yellow-600' : 'text-red-600'
              }`}>
                {efficiency.productivity === 'high' ? '高效' :
                 efficiency.productivity === 'medium' ? '中等' : '待提升'}
              </span>
            </div>
            
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">
                {selectedUserId === 'all' ? '团队周末工作比例' : '周末工作比例'}
              </span>
              <span className="font-semibold">{(workingDays.weekendRatio * 100).toFixed(1)}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* 个性化建议 */}
      <div className="bg-white shadow rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center">
          <Lightbulb className="h-5 w-5 mr-2" />
          {selectedUserId === 'all' ? '团队改进建议' : '个性化建议'}
        </h3>
        
        <div className="space-y-4">
          {personalizedTips.map((tip, index) => (
            <div key={index} className="flex items-start p-4 bg-gray-50 rounded-lg">
              <div className="flex-shrink-0">
                {tip.icon}
              </div>
              <div className="ml-3">
                <h4 className="text-sm font-medium text-gray-900">{tip.title}</h4>
                <p className="mt-1 text-sm text-gray-600">{tip.content}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default PersonalWorkSummary;