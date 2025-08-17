export const getApiUrl = (): string => {
  // 检查是否在Vercel生产环境
  const isVercelProduction = import.meta.env.PROD && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1';
  
  // 如果Vercel环境变量设置了生产环境地址，使用它
  if (isVercelProduction) {
    return import.meta.env.VITE_API_URL_PRODUCTION || 'https://your-backend-domain.vercel.app';
  }
  
  // 本地开发环境使用127.0.0.1
  return 'http://127.0.0.1:3001';
};

// 后端端口配置
export const API_CONFIG = {
  baseUrl: getApiUrl(),
  timeout: 30000,
};