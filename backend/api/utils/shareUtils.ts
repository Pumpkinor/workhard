/**
 * 分享功能工具函数
 */

/**
 * 生成唯一的分享token
 * @returns 随机生成的分享token
 */
export function generateShareToken(): string {
  // 生成一个随机的16字符的token
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let token = '';
  for (let i = 0; i < 16; i++) {
    token += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return token;
}