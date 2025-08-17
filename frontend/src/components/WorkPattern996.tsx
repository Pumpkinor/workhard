/**
 * 996工作模式检测组件
 * 显示仓库的工作模式分析结果，包括是否存在996工作模式、工作强度、深夜提交和周末工作情况
 */
import React from 'react';
import { AlertTriangle, Clock, Calendar, CheckCircle } from 'lucide-react';

interface WorkPattern996Props {
  workPattern: {
    is996: boolean;
    intensity: number;
    lateNightCommits: number;
    weekendCommits: number;
    totalCommits: number;
    healthAdvice?: string;
  };
}

const WorkPattern996: React.FC<WorkPattern996Props> = ({ workPattern }) => {
  const { is996, intensity, lateNightCommits, weekendCommits, totalCommits, healthAdvice } = workPattern;
  
  // 根据工作强度计算颜色
  const getIntensityColor = (intensity: number) => {
    if (intensity >= 8) return 'text-red-500';
    if (intensity >= 5) return 'text-yellow-500';
    return 'text-green-500';
  };
  
  // 根据百分比计算颜色
  const getPercentageColor = (percentage: number) => {
    if (percentage >= 30) return 'text-red-500';
    if (percentage >= 15) return 'text-yellow-500';
    return 'text-green-500';
  };

  return (
    <div className={`bg-white shadow rounded-lg p-6 mb-8 ${is996 ? 'border-l-4 border-red-500' : 'border-l-4 border-green-500'}`}>
      <div className="flex items-start">
        <div className="flex-shrink-0">
          {is996 ? (
            <AlertTriangle className="h-6 w-6 text-red-500" />
          ) : (
            <CheckCircle className="h-6 w-6 text-green-500" />
          )}
        </div>
        <div className="ml-3">
          <h3 className="text-lg font-medium text-gray-900">
            {is996 ? '检测到996工作模式' : '工作时间相对健康'}
          </h3>
          <div className="mt-2 text-sm text-gray-600">
            <p>
              {healthAdvice || (is996 
                ? '建议合理安排工作时间，注意劳逸结合。' 
                : '继续保持良好的工作习惯。')}
            </p>
          </div>
          
          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-gray-50 p-3 rounded-lg">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <AlertTriangle className={`h-5 w-5 ${getIntensityColor(intensity)}`} />
                </div>
                <div className="ml-2">
                  <h4 className="text-sm font-medium text-gray-900">工作强度</h4>
                  <div className="mt-1 flex items-center">
                    <div className="flex-1 bg-gray-200 rounded-full h-2 mr-2">
                      <div 
                        className={`${intensity >= 8 ? 'bg-red-500' : intensity >= 5 ? 'bg-yellow-500' : 'bg-green-500'} h-2 rounded-full`} 
                        style={{ width: `${(intensity / 10) * 100}%` }}
                      ></div>
                    </div>
                    <span className={`text-sm ${getIntensityColor(intensity)}`}>{intensity}/10</span>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="bg-gray-50 p-3 rounded-lg">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <Clock className={`h-5 w-5 ${getPercentageColor(lateNightCommits)}`} />
                </div>
                <div className="ml-2">
                  <h4 className="text-sm font-medium text-gray-900">深夜提交</h4>
                  <div className="mt-1 flex items-center">
                    <div className="flex-1 bg-gray-200 rounded-full h-2 mr-2">
                      <div 
                        className={`${lateNightCommits >= 30 ? 'bg-red-500' : lateNightCommits >= 15 ? 'bg-yellow-500' : 'bg-green-500'} h-2 rounded-full`} 
                        style={{ width: `${Math.min(lateNightCommits, 100)}%` }}
                      ></div>
                    </div>
                    <span className={`text-sm ${getPercentageColor(lateNightCommits)}`}>{lateNightCommits}%</span>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="bg-gray-50 p-3 rounded-lg">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <Calendar className={`h-5 w-5 ${getPercentageColor(weekendCommits)}`} />
                </div>
                <div className="ml-2">
                  <h4 className="text-sm font-medium text-gray-900">周末工作</h4>
                  <div className="mt-1 flex items-center">
                    <div className="flex-1 bg-gray-200 rounded-full h-2 mr-2">
                      <div 
                        className={`${weekendCommits >= 30 ? 'bg-red-500' : weekendCommits >= 15 ? 'bg-yellow-500' : 'bg-green-500'} h-2 rounded-full`} 
                        style={{ width: `${Math.min(weekendCommits, 100)}%` }}
                      ></div>
                    </div>
                    <span className={`text-sm ${getPercentageColor(weekendCommits)}`}>{weekendCommits}%</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          
          <div className="mt-4 text-sm text-gray-500">
            <p>基于 {totalCommits.toLocaleString()} 次提交数据分析</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WorkPattern996;