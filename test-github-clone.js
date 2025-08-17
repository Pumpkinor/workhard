/**
 * 简单测试GitHub仓库克隆
 */
import { simpleGit } from 'simple-git';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function testGitHubClone() {
  const repoUrl = 'https://github.com/RapidAI/RapidOCR.git';
  const tempDir = path.join(__dirname, 'temp-github-test');
  
  console.log(`测试克隆GitHub仓库: ${repoUrl}`);
  
  try {
    // 清理之前的测试目录
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
    
    const git = simpleGit();
    
    // 使用与修复后代码相同的选项
    const cloneOptions = [
      '--depth', '10',  // 减少深度以加快测试
      '-c', 'credential.helper=',
      '-c', 'http.sslVerify=false'
    ];
    
    console.log('开始克隆...');
    console.log('克隆选项:', cloneOptions);
    
    await git.clone(repoUrl, tempDir, cloneOptions);
    
    // 验证克隆是否成功
    const gitDir = path.join(tempDir, '.git');
    if (fs.existsSync(gitDir)) {
      console.log('✅ GitHub仓库克隆成功!');
      
      // 检查一些基本文件
      const files = fs.readdirSync(tempDir);
      console.log('克隆的文件数量:', files.length);
      console.log('前5个文件:', files.slice(0, 5));
    } else {
      console.log('❌ 克隆失败: 未找到.git目录');
    }
    
  } catch (error) {
    console.error('❌ GitHub仓库克隆失败:', error.message);
    if (error.message.includes('token')) {
      console.error('🔍 发现token相关错误!');
    }
    console.error('详细错误:', error);
  } finally {
    // 清理临时文件
    try {
      if (fs.existsSync(tempDir)) {
        fs.rmSync(tempDir, { recursive: true, force: true });
        console.log('✅ 清理完成');
      }
    } catch (cleanupError) {
      console.error('清理临时文件失败:', cleanupError);
    }
  }
}

testGitHubClone().catch(console.error);