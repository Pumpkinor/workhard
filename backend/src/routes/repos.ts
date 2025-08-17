/**
 * Git仓库分析API路由
 * 处理仓库上传、克隆、分析和结果获取
 */
import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { promisify } from 'util';
import archiver from 'archiver';
import simpleGit, { SimpleGit } from 'simple-git';
import { supabaseAdmin } from '../config/supabase.js';
import { verifyToken } from './auth.js';
import { generateShareToken } from '../utils/shareUtils.js';
import AdmZip from 'adm-zip';
import { v4 as uuidv4 } from 'uuid';

const router = Router();
const mkdir = promisify(fs.mkdir);
const rmdir = promisify(fs.rmdir);
const readdir = promisify(fs.readdir);
const stat = promisify(fs.stat);
const writeFile = promisify(fs.writeFile);
const exists = promisify(fs.exists);

/**
 * 安全清理临时目录，包含重试机制以解决Windows系统中的EBUSY错误
 */
async function cleanupTempDirectory(tempDir: string, maxRetries: number = 3): Promise<void> {
  if (!fs.existsSync(tempDir)) {
    return;
  }

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      // 使用异步方式删除目录
      await fs.promises.rm(tempDir, { recursive: true, force: true });
      console.log(`临时文件清理成功: ${tempDir}`);
      return;
    } catch (error: any) {
      console.error(`清理临时文件失败 (尝试 ${attempt}/${maxRetries}):`, error.message);
      
      // 如果是EBUSY错误且还有重试机会，等待后重试
      if (error.code === 'EBUSY' && attempt < maxRetries) {
        const waitTime = attempt * 1000; // 递增等待时间：1s, 2s, 3s
        console.log(`等待 ${waitTime}ms 后重试清理...`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
        continue;
      }
      
      // 如果是最后一次尝试或非EBUSY错误，记录错误但不抛出异常
      console.error(`最终清理失败: ${tempDir}`, error.message);
      
      // 尝试使用同步方式作为最后手段
      if (attempt === maxRetries) {
        try {
          fs.rmSync(tempDir, { recursive: true, force: true });
          console.log(`使用同步方式清理成功: ${tempDir}`);
        } catch (syncError: any) {
          console.error(`同步清理也失败: ${tempDir}`, syncError.message);
          // 不抛出异常，避免影响主要功能
        }
      }
      break;
    }
  }
}

// 配置multer用于文件上传
const storage = multer.memoryStorage();
const upload = multer({ 
  storage,
  limits: {
    fileSize: 100 * 1024 * 1024 // 100MB限制
  }
});

/**
 * 上传并分析Git仓库
 * POST /api/repos/upload
 */
router.post('/upload', verifyToken, upload.single('repoFile'), async (req: Request, res: Response): Promise<Response | void> => {
  try {
    const { repoName } = req.body;
    const userId = req.user?.userId;
    if (!userId) {
      return res.status(401).json({ error: '用户未认证' });
    }
    const file = req.file;

    if (!file || !repoName) {
      res.status(400).json({ success: false, message: '请提供仓库文件和名称' });
      return;
    }

    // 创建仓库记录
    const { data: repo, error: repoError } = await supabaseAdmin
      .from('repositories')
      .insert({
        user_id: userId,
        name: repoName,
        status: 'uploaded'
      })
      .select('id')
      .single();

    if (repoError) {
      console.error('创建仓库记录失败:', repoError);
      res.status(500).json({ success: false, message: '创建仓库记录失败' });
      return;
    }

    // 异步处理Git分析
    analyzeRepository(repo.id, file.buffer, repoName)
      .catch(error => console.error('Git分析失败:', error));

    res.json({
      success: true,
      repoId: repo.id,
      status: 'analyzing',
      message: '仓库上传成功，正在分析中...'
    });
  } catch (error) {
    console.error('上传错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

/**
 * 克隆并分析Git仓库
 * POST /api/repos/clone
 */
router.post('/clone', verifyToken, async (req: Request, res: Response): Promise<Response | void> => {
  try {
    const { repoUrl, repoName, isPrivate, username, password } = req.body;
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({ error: '用户未认证' });
    }

    if (!repoUrl || !repoName) {
      return res.status(400).json({ success: false, message: '请提供Git仓库URL和名称' });
    }

    // 验证私有仓库的认证信息
    if (isPrivate && (!username || !password)) {
      return res.status(400).json({ success: false, message: '私有仓库需要提供用户名和密码/访问令牌' });
    }

    // 创建仓库记录
    const { data: repo, error: repoError } = await supabaseAdmin
      .from('repositories')
      .insert({
        user_id: userId,
        name: repoName,
        status: 'cloning',
        source_url: repoUrl,
        is_private: isPrivate
      })
      .select('id')
      .single();

    if (repoError) {
      console.error('创建仓库记录失败:', repoError);
      return res.status(500).json({ success: false, message: '创建仓库记录失败' });
    }

    console.log(`开始异步处理Git克隆 - 仓库ID: ${repo.id}, URL: ${repoUrl}, 名称: ${repoName}, 私有: ${isPrivate}`);
    
    // 异步处理Git克隆和分析
    cloneAndAnalyzeRepository(repo.id, repoUrl, repoName, isPrivate, username, password)
      .catch(error => {
        console.error('Git克隆分析失败:', error);
        console.error(`仓库 ${repoName} (ID: ${repo.id}) 克隆失败`);
        // 更新仓库状态为失败，包含详细错误信息
        let detailedError = 'Git克隆失败';
        if (error instanceof Error) {
          detailedError = error.message;
          // 记录完整的错误堆栈以便调试
          console.error('完整错误堆栈:', error.stack);
        }
        console.log(`更新仓库状态为失败 - ID: ${repo.id}, 错误: ${detailedError}`);
        updateRepositoryStatus(repo.id, 'failed', detailedError);
      });

    console.log(`Git克隆请求已接受 - 仓库ID: ${repo.id}, 返回给前端`);
  
    res.json({
      success: true,
      repoId: repo.id,
      status: 'cloning',
      message: 'Git仓库克隆中，请稍候...'
    });
  } catch (error) {
    console.error('克隆错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

/**
 * 获取仓库分析结果
 * GET /api/repos/:repoId/analysis
 */
router.get('/:repoId/analysis', verifyToken, async (req: Request, res: Response): Promise<Response | void> => {
  try {
    const { repoId } = req.params;
    const userId = req.user?.userId;

    // 验证仓库所有权
    const { data: repo, error: repoError } = await supabaseAdmin
      .from('repositories')
      .select('id, name, status, analyzed_at')
      .eq('id', repoId)
      .eq('user_id', userId)
      .single();

    if (repoError || !repo) {
      res.status(404).json({ success: false, message: '仓库不存在' });
      return;
    }

    if (repo.status !== 'completed') {
      res.json({
        success: true,
        status: repo.status,
        message: repo.status === 'analyzing' ? '分析进行中...' : '分析失败'
      });
      return;
    }

    // 获取分析结果
    const { data: analysis, error: analysisError } = await supabaseAdmin
      .from('analysis_results')
      .select('*')
      .eq('repo_id', repoId)
      .single();

    if (analysisError) {
      res.status(500).json({ success: false, message: '获取分析结果失败' });
      return;
    }

    // 获取贡献者信息
    const { data: contributors, error: contributorsError } = await supabaseAdmin
      .from('contributors')
      .select('*')
      .eq('repo_id', repoId);

    if (contributorsError) {
      res.status(500).json({ success: false, message: '获取贡献者信息失败' });
      return;
    }

    // 获取工作总结
    const { data: summaries, error: summariesError } = await supabaseAdmin
      .from('weekly_summaries')
      .select('*')
      .in('contributor_id', contributors.map(c => c.id));

    res.json({
      success: true,
      repository: repo,
      codeStats: analysis.code_stats,
      contributors,
      timeDistribution: analysis.time_distribution,
      workPattern: analysis.work_pattern,
      weeklySummary: summaries || []
    });
  } catch (error) {
    console.error('获取分析结果错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

/**
 * 获取用户的所有仓库
 * GET /api/repos
 */
router.get('/', verifyToken, async (req: Request, res: Response): Promise<Response | void> => {
  try {
    const userId = req.user?.userId;

    const { data: repos, error } = await supabaseAdmin
      .from('repositories')
      .select('id, name, status, uploaded_at, analyzed_at, error_message')
      .eq('user_id', userId)
      .order('uploaded_at', { ascending: false });

    if (error) {
      res.status(500).json({ success: false, message: '获取仓库列表失败' });
      return;
    }

    res.json({ success: true, repositories: repos });
  } catch (error) {
    console.error('获取仓库列表错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

// 辅助函数声明（实际实现会很复杂，这里只是声明）
async function analyzeRepository(repoId: string, fileBuffer: Buffer, repoName: string): Promise<void> {
  // 实现Git仓库分析逻辑
  console.log(`分析仓库: ${repoName}`);
}

async function cloneAndAnalyzeRepository(
  repoId: string, 
  repoUrl: string, 
  repoName: string, 
  isPrivate: boolean, 
  username?: string, 
  password?: string
): Promise<void> {
  // 实现Git仓库克隆和分析逻辑
  console.log(`克隆并分析仓库: ${repoName}`);
}

async function updateRepositoryStatus(repoId: string, status: string, errorMessage?: string): Promise<void> {
  await supabaseAdmin
    .from('repositories')
    .update({ 
      status, 
      error_message: errorMessage,
      analyzed_at: status === 'completed' ? new Date().toISOString() : null
    })
    .eq('id', repoId);
}

export default router;