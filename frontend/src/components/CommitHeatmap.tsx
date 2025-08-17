import { format, startOfYear, endOfYear, eachDayOfInterval, getDay, addDays } from 'date-fns';

interface CommitData {
  date: string;
  count: number;
}

interface CommitHeatmapProps {
  data: CommitData[];
  year?: number;
}

const CommitHeatmap: React.FC<CommitHeatmapProps> = ({ data, year = new Date().getFullYear() }) => {
  // 生成一年的所有日期
  const yearStart = startOfYear(new Date(year, 0, 1));
  const yearEnd = endOfYear(new Date(year, 0, 1));
  const allDays = eachDayOfInterval({ start: yearStart, end: yearEnd });

  // 创建数据映射
  const dataMap = new Map<string, number>();
  data.forEach((item: CommitData) => {
    dataMap.set(item.date, item.count);
  });

  // 获取最大提交数用于颜色计算
  const maxCommits = Math.max(...data.map(d => d.count), 1);

  // 获取颜色强度
  const getIntensity = (count: number): string => {
    if (count === 0) return 'bg-gray-100';
    const intensity = count / maxCommits;
    if (intensity <= 0.25) return 'bg-green-200';
    if (intensity <= 0.5) return 'bg-green-300';
    if (intensity <= 0.75) return 'bg-green-400';
    return 'bg-green-500';
  };

  // 按周组织数据
  const weeks: Date[][] = [];
  let currentWeek: Date[] = [];
  
  // 找到第一周的开始（周日）
  const firstDay = allDays[0];
  const firstDayOfWeek = getDay(firstDay); // 0 = Sunday, 1 = Monday, ...
  
  // 如果第一天不是周日，添加空白天数
  for (let i = 0; i < firstDayOfWeek; i++) {
    currentWeek.push(addDays(firstDay, i - firstDayOfWeek));
  }

  allDays.forEach((day: Date, index: number) => {
    currentWeek.push(day);
    
    // 如果是周六或者是最后一天，结束当前周
    if (getDay(day) === 6 || index === allDays.length - 1) {
      // 如果不足7天，用空白填充
      while (currentWeek.length < 7) {
        currentWeek.push(addDays(day, currentWeek.length - 6));
      }
      weeks.push([...currentWeek]);
      currentWeek = [];
    }
  });

  const monthLabels = [
    '1月', '2月', '3月', '4月', '5月', '6月',
    '7月', '8月', '9月', '10月', '11月', '12月'
  ];

  // 计算每个月的位置和宽度
  const getMonthPositions = () => {
    const positions: { month: string; left: number; width: number }[] = [];
    const cellWidth = 16; // 16px width (h-4 w-4) with no gap
    
    for (let month = 0; month < 12; month++) {
      const monthStart = new Date(year, month, 1);
      const monthEnd = new Date(year, month + 1, 0);
      
      let startWeek = -1;
      let endWeek = -1;
      
      weeks.forEach((week, weekIndex) => {
        week.forEach(day => {
          if (day >= monthStart && day <= monthEnd) {
            if (startWeek === -1) startWeek = weekIndex;
            endWeek = weekIndex;
          }
        });
      });
      
      if (startWeek !== -1 && endWeek !== -1) {
        positions.push({
          month: monthLabels[month],
          left: startWeek * cellWidth,
          width: (endWeek - startWeek + 1) * cellWidth
        });
      }
    }
    
    return positions;
  };

  const monthPositions = getMonthPositions();

  const dayLabels = ['日', '一', '二', '三', '四', '五', '六'];

  return (
    <div className="bg-white p-6 rounded-lg shadow-sm border">
      <div className="mb-4">
        <h3 className="text-lg font-semibold text-gray-900 mb-2">
          {year}年提交活动热力图
        </h3>
        <p className="text-sm text-gray-600">
          共 {data.reduce((sum, d) => sum + d.count, 0)} 次提交
        </p>
      </div>

      <div className="overflow-x-auto">
        <div className="inline-block min-w-full">
          {/* 月份标签 */}
          <div className="relative mb-2">
            <div className="w-8 inline-block"></div>
            <div className="inline-block relative">
              {monthPositions.map((position, index) => (
                <div
                  key={position.month}
                  className="absolute text-xs text-gray-600 text-center"
                  style={{
                    left: `${position.left}px`,
                    width: `${position.width}px`
                  }}
                >
                  {position.month}
                </div>
              ))}
            </div>
          </div>

          {/* 热力图网格 */}
          <div className="flex">
            {/* 星期标签 */}
            <div className="flex flex-col mr-2">
              {dayLabels.map((day, index) => (
                <div
                  key={day}
                  className="h-4 w-8 text-xs text-gray-600 flex items-center justify-end pr-1"
                >
                  {day}
                </div>
              ))}
            </div>

            {/* 热力图方块 */}
            <div className="flex">
              {weeks.map((week, weekIndex) => (
                <div key={weekIndex} className="flex flex-col">
                  {week.map((day, dayIndex) => {
                    const dateStr = format(day, 'yyyy-MM-dd');
                    const count = dataMap.get(dateStr) || 0;
                    const isInYear = day >= yearStart && day <= yearEnd;
                    
                    return (
                      <div
                        key={`${weekIndex}-${dayIndex}`}
                        className={`h-4 w-4 rounded-sm border border-gray-200 ${
                          isInYear ? getIntensity(count) : 'bg-transparent border-transparent'
                        }`}
                        title={isInYear ? `${dateStr}: ${count} 次提交` : ''}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* 图例 */}
          <div className="flex items-center justify-between mt-4">
            <div className="text-xs text-gray-600">
              提交活动较少
            </div>
            <div className="flex items-center gap-1">
              <div className="h-4 w-4 bg-gray-100 rounded-sm border border-gray-200"></div>
              <div className="h-4 w-4 bg-green-200 rounded-sm border border-gray-200"></div>
              <div className="h-4 w-4 bg-green-300 rounded-sm border border-gray-200"></div>
              <div className="h-4 w-4 bg-green-400 rounded-sm border border-gray-200"></div>
              <div className="h-4 w-4 bg-green-500 rounded-sm border border-gray-200"></div>
            </div>
            <div className="text-xs text-gray-600">
              提交活动较多
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CommitHeatmap;