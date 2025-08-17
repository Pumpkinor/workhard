/**
 * 测试Git克隆功能的脚本
 */
import { simpleGit } from 'simple-git';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function testGitClone() {
  const testRepos = [
    'https://github.com/RapidAI/RapidOCR.git',
    'https://gitee.com/binary/weixin-java-tools.git'
  ];

  for (const repoUrl of testRepos) {
    console.log(`\n测试克隆仓库: ${repoUrl}`);
    
    const tempDir = path.join(__dirname, 'temp-test', Date.now().toString());
    
    try {
      // 创建临时目录
      fs.mkdirSync(tempDir, { recursive: true });
      
      const git = simpleGit();
      
      // 使用与修复后代码相同的选项
      const cloneOptions = [
        '--depth', '1000',
        '-c', 'credential.helper=',
        '-c', 'http.sslVerify=false'
      ];
      
      console.log('开始克隆...');
      await git.clone(repoUrl, tempDir, cloneOptions);
      
      // 验证克隆是否成功
      const gitDir = path.join(tempDir, '.git');
      if (fs.existsSync(gitDir)) {
        console.log('✅ 克隆成功!');
      } else {
        console.log('❌ 克隆失败: 未找到.git目录');
      }
      
    } catch (error) {
      console.error('❌ 克隆失败:', error.message);
      console.error('详细错误:', error);
    } finally {
      // 清理临时文件
      try {
        if (fs.existsSync(tempDir)) {
          fs.rmSync(tempDir, { recursive: true, force: true });
        }
      } catch (cleanupError) {
        console.error('清理临时文件失败:', cleanupError);
      }
    }
  }
}

testGitClone().catch(console.error);