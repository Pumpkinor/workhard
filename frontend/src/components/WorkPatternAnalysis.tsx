/**
 * 工作模式分析组件
 * 显示996检测结果、工作强度分析和健康建议
 */
import {
  AlertTriangle,
  Clock,
  Calendar,
  TrendingUp,
  Heart,
  CheckCircle,
  XCircle
} from 'lucide-react';
import { WorkPattern } from '@/types/analysis';

interface WorkPatternAnalysisProps {
  workPattern: WorkPattern;
  className?: string;
}

const WorkPatternAnalysis: React.FC<WorkPatternAnalysisProps> = ({
  workPattern,
  className = ''
}) => {
  // 计算健康评分
  const calculateHealthScore = () => {
    let score = 100;
    
    // 晚间工作扣分
    if (workPattern.eveningCommitRatio > 0.4) {
      score -= 30;
    } else if (workPattern.eveningCommitRatio > 0.2) {
      score -= 15;
    }
    
    // 周末工作扣分
    if (workPattern.weekendCommitRatio > 0.3) {
      score -= 25;
    } else if (workPattern.weekendCommitRatio > 0.15) {
      score -= 10;
    }
    
    // 深夜工作扣分
    if (workPattern.lateNightCommitRatio > 0.2) {
      score -= 20;
    } else if (workPattern.lateNightCommitRatio > 0.1) {
      score -= 10;
    }
    
    return Math.max(0, score);
  };

  const healthScore = calculateHealthScore();
  
  // 获取健康等级
  const getHealthLevel = (score: number) => {
    if (score >= 80) return { level: '优秀', color: 'text-green-600', bgColor: 'bg-green-50' };
    if (score >= 60) return { level: '良好', color: 'text-yellow-600', bgColor: 'bg-yellow-50' };
    if (score >= 40) return { level: '一般', color: 'text-orange-600', bgColor: 'bg-orange-50' };
    return { level: '需要改善', color: 'text-red-600', bgColor: 'bg-red-50' };
  };

  const healthLevel = getHealthLevel(healthScore);

  // 获取工作强度信息
  const getIntensityInfo = (intensity: string) => {
    switch (intensity) {
      case 'high':
        return {
          text: '高强度',
          color: 'text-red-600',
          bgColor: 'bg-red-50',
          icon: <TrendingUp className="h-5 w-5 text-red-500" />
        };
      case 'medium':
        return {
          text: '中等强度',
          color: 'text-yellow-600',
          bgColor: 'bg-yellow-50',
          icon: <TrendingUp className="h-5 w-5 text-yellow-500" />
        };
      default:
        return {
          text: '正常强度',
          color: 'text-green-600',
          bgColor: 'bg-green-50',
          icon: <TrendingUp className="h-5 w-5 text-green-500" />
        };
    }
  };

  const intensityInfo = getIntensityInfo(workPattern.workIntensity);

  // 生成建议
  const generateRecommendations = () => {
    const recommendations: any[] = [];
    
    if (workPattern.is996) {
      recommendations.push({
        type: 'warning',
        icon: <AlertTriangle className="h-5 w-5 text-red-500" />,
        title: '工作时间过长',
        content: '检测到996工作模式，建议合理安排工作时间，注意劳逸结合。'
      });
    }
    
    if (workPattern.eveningCommitRatio > 0.3) {
      recommendations.push({
        type: 'warning',
        icon: <Clock className="h-5 w-5 text-orange-500" />,
        title: '晚间工作频繁',
        content: '晚间提交比例较高，建议调整作息时间，避免过度加班。'
      });
    }
    
    if (workPattern.weekendCommitRatio > 0.2) {
      recommendations.push({
        type: 'info',
        icon: <Calendar className="h-5 w-5 text-blue-500" />,
        title: '周末工作较多',
        content: '周末工作比例偏高，建议保证充分的休息时间。'
      });
    }
    
    if (workPattern.lateNightCommitRatio > 0.15) {
      recommendations.push({
        type: 'danger',
        icon: <Heart className="h-5 w-5 text-red-500" />,
        title: '深夜工作风险',
        content: '深夜工作可能影响健康，建议避免凌晨时段的工作。'
      });
    }
    
    if (recommendations.length === 0) {
      recommendations.push({
        type: 'success',
        icon: <CheckCircle className="h-5 w-5 text-green-500" />,
        title: '工作模式健康',
        content: '当前工作模式较为健康，请继续保持良好的工作习惯。'
      });
    }
    
    return recommendations;
  };

  const recommendations = generateRecommendations();

  return (
    <div className={`space-y-6 ${className}`}>
      {/* 996检测结果 */}
      <div className="bg-white shadow rounded-lg p-6">
        <h2 className="text-lg font-medium text-gray-900 mb-4 flex items-center">
          <AlertTriangle className="h-5 w-5 mr-2" />
          996工作模式检测
        </h2>
        
        <div className={`p-4 rounded-md ${workPattern.is996 ? 'bg-red-50' : 'bg-green-50'}`}>
          <div className="flex items-start">
            <div className="flex-shrink-0">
              {workPattern.is996 ? (
                <XCircle className="h-6 w-6 text-red-500" />
              ) : (
                <CheckCircle className="h-6 w-6 text-green-500" />
              )}
            </div>
            <div className="ml-3">
              <h3 className={`text-sm font-medium ${
                workPattern.is996 ? 'text-red-800' : 'text-green-800'
              }`}>
                {workPattern.is996 ? '检测到996工作模式' : '工作模式健康'}
              </h3>
              <div className="mt-2 text-sm text-gray-600">
                <p>晚间提交比例: {(workPattern.eveningCommitRatio * 100).toFixed(1)}%</p>
                <p>周末提交比例: {(workPattern.weekendCommitRatio * 100).toFixed(1)}%</p>
                <p>深夜提交比例: {(workPattern.lateNightCommitRatio * 100).toFixed(1)}%</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 工作强度和健康评分 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 工作强度 */}
        <div className="bg-white shadow rounded-lg p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center">
            {intensityInfo.icon}
            <span className="ml-2">工作强度</span>
          </h3>
          <div className={`p-4 rounded-md ${intensityInfo.bgColor}`}>
            <div className={`text-2xl font-bold ${intensityInfo.color} mb-2`}>
              {intensityInfo.text}
            </div>
            <p className="text-sm text-gray-600">
              基于 {workPattern.totalCommits} 次提交的分析结果
            </p>
          </div>
        </div>

        {/* 健康评分 */}
        <div className="bg-white shadow rounded-lg p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center">
            <Heart className="h-5 w-5 mr-2" />
            健康评分
          </h3>
          <div className={`p-4 rounded-md ${healthLevel.bgColor}`}>
            <div className="flex items-center justify-between mb-2">
              <span className={`text-2xl font-bold ${healthLevel.color}`}>
                {healthScore}
              </span>
              <span className={`text-sm font-medium ${healthLevel.color}`}>
                {healthLevel.level}
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className={`h-2 rounded-full ${
                  healthScore >= 80 ? 'bg-green-500' :
                  healthScore >= 60 ? 'bg-yellow-500' :
                  healthScore >= 40 ? 'bg-orange-500' : 'bg-red-500'
                }`}
                style={{ width: `${healthScore}%` }}
              ></div>
            </div>
          </div>
        </div>
      </div>

      {/* 建议和改善措施 */}
      <div className="bg-white shadow rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center">
          <Shield className="h-5 w-5 mr-2" />
          健康建议
        </h3>
        <div className="space-y-4">
          {recommendations.map((rec, index) => {
            const bgColor = {
              success: 'bg-green-50 border-green-200',
              info: 'bg-blue-50 border-blue-200',
              warning: 'bg-yellow-50 border-yellow-200',
              danger: 'bg-red-50 border-red-200'
            }[rec.type];
            
            return (
              <div key={index} className={`border rounded-lg p-4 ${bgColor}`}>
                <div className="flex items-start">
                  <div className="flex-shrink-0">
                    {rec.icon}
                  </div>
                  <div className="ml-3">
                    <h4 className="text-sm font-medium text-gray-900">
                      {rec.title}
                    </h4>
                    <p className="mt-1 text-sm text-gray-600">
                      {rec.content}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default WorkPatternAnalysis;