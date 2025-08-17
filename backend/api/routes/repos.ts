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
import { supabaseAdmin } from '../../../supabase/config';
import { verifyToken } from './auth';
import { generateShareToken } from '../utils/shareUtils';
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

/**
 * 生成分享链接
 * POST /api/repos/:repoId/share
 */
router.post('/:repoId/share', verifyToken, async (req: Request, res: Response): Promise<Response | void> => {
  try {
    const { repoId } = req.params;
    const userId = req.user?.userId;

    // 验证仓库所有权和状态
    const { data: repo, error: repoError } = await supabaseAdmin
      .from('repositories')
      .select('id, name, status, user_id')
      .eq('id', repoId)
      .eq('user_id', userId)
      .single();

    if (repoError || !repo) {
      res.status(404).json({ success: false, message: '仓库不存在' });
      return;
    }

    if (repo.status !== 'completed') {
      res.status(400).json({ success: false, message: '仓库分析未完成，无法分享' });
      return;
    }

    // 生成唯一的分享token
    const shareToken = generateShareToken();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30); // 30天后过期

    // 保存分享记录
    const { data: shareRecord, error: shareError } = await supabaseAdmin
      .from('shared_analyses')
      .insert({
        repo_id: repoId,
        share_token: shareToken,
        expires_at: expiresAt.toISOString(),
        created_by: repo.user_id
      })
      .select('share_token')
      .single();

    if (shareError) {
      console.error('创建分享记录失败:', shareError);
      res.status(500).json({ success: false, message: '生成分享链接失败' });
      return;
    }

    const shareUrl = `http://localhost:5173/shared/${shareToken}`;
    
    res.json({
      success: true,
      shareUrl,
      expiresAt: expiresAt.toISOString()
    });
  } catch (error) {
    console.error('生成分享链接错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

/**
 * 获取公开分享的分析结果
 * GET /api/repos/shared/:shareToken
 */
router.get('/shared/:shareToken', async (req: Request, res: Response): Promise<Response | void> => {
  try {
    const { shareToken } = req.params;

    // 验证分享token
    const { data: shareRecord, error: shareError } = await supabaseAdmin
      .from('shared_analyses')
      .select('repo_id, expires_at')
      .eq('share_token', shareToken)
      .single();

    if (shareError || !shareRecord) {
      res.status(404).json({ success: false, message: '分享链接不存在或已失效' });
      return;
    }

    // 检查是否过期
    if (new Date(shareRecord.expires_at) < new Date()) {
      res.status(410).json({ success: false, message: '分享链接已过期' });
      return;
    }

    const repoId = shareRecord.repo_id;

    // 获取仓库信息
    const { data: repo, error: repoError } = await supabaseAdmin
      .from('repositories')
      .select('id, name, status, analyzed_at')
      .eq('id', repoId)
      .single();

    if (repoError || !repo || repo.status !== 'completed') {
      res.status(404).json({ success: false, message: '分析结果不存在' });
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
      repository: {
        id: repo.id,
        name: repo.name,
        analyzed_at: repo.analyzed_at
      },
      codeStats: analysis.code_stats,
      contributors,
      timeDistribution: analysis.time_distribution,
      workPattern: analysis.work_pattern,
      weeklySummary: summaries || [],
      isShared: true
    });
  } catch (error) {
    console.error('获取公开分析结果错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

/**
 * 重新分析仓库以更新贡献者日期字段
 * POST /api/repos/:repoId/reanalyze
 */
router.post('/:repoId/reanalyze', verifyToken, async (req: Request, res: Response): Promise<Response | void> => {
  try {
    const { repoId } = req.params;
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({ error: '用户未认证' });
    }

    // 验证仓库所有权和状态
    const { data: repo, error: repoError } = await supabaseAdmin
      .from('repositories')
      .select('id, name, status, source_url, is_private')
      .eq('id', repoId)
      .eq('user_id', userId)
      .single();

    if (repoError || !repo) {
      return res.status(404).json({ success: false, message: '仓库不存在' });
    }

    // 支持重新分析已完成或失败的仓库
    if (repo.status !== 'completed' && repo.status !== 'failed') {
      return res.status(400).json({ 
        success: false, 
        message: '只能重新分析已完成或分析失败的仓库' 
      });
    }

    // 检查是否有源URL（克隆的仓库才能重新分析）
    if (!repo.source_url) {
      return res.status(400).json({ 
        success: false, 
        message: '该仓库没有源URL，无法重新分析。只有通过Git克隆的仓库才支持重新分析功能。' 
      });
    }

    console.log(`开始重新分析仓库 - ID: ${repoId}, 名称: ${repo.name}, 当前状态: ${repo.status}`);

    // 重置仓库状态为分析中
    const { error: statusUpdateError } = await supabaseAdmin
      .from('repositories')
      .update({ 
        status: 'analyzing',
        error_message: null,
        analyzed_at: null
      })
      .eq('id', repoId);

    if (statusUpdateError) {
      console.error('更新仓库状态失败:', statusUpdateError);
      return res.status(500).json({ success: false, message: '重置仓库状态失败' });
    }

    // 异步处理重新分析
    (async () => {
      try {
        if (repo.status === 'failed') {
          // 失败状态的仓库需要完整重新分析
          if (!repo.source_url) {
            throw new Error('失败状态的仓库缺少source_url，无法重新分析');
          }
          await performFullReanalysis(repoId, repo.name, repo.source_url, repo.is_private);
        } else {
          // 完成状态的仓库只需要轻量级重新分析
          await reanalyzeContributors(repoId, repo.name, repo.source_url);
        }
      } catch (error) {
        console.error('重新分析失败:', error);
        await updateRepositoryStatus(repoId, 'failed', error instanceof Error ? error.message : '重新分析失败');
      }
    })();

    res.json({
      success: true,
      message: '重新分析已开始，正在重新处理仓库数据...'
    });
  } catch (error) {
    console.error('重新分析错误:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

/**
 * 分析Git仓库的异步函数
 */
async function analyzeRepository(repoId: string, fileBuffer: Buffer, repoName: string) {
  const tempDir = path.join(process.cwd(), 'temp', repoId);
  
  try {
    // 更新状态为分析中
    await supabaseAdmin
      .from('repositories')
      .update({ status: 'analyzing' })
      .eq('id', repoId);

    // 创建临时目录
    await mkdir(tempDir, { recursive: true });
    
    // 解压文件到临时目录
    const zipPath = path.join(tempDir, 'repo.zip');
    fs.writeFileSync(zipPath, fileBuffer);
    
    // 解压zip文件
    const repoPath = path.join(tempDir, 'extracted');
    await mkdir(repoPath, { recursive: true });
    
    const zip = new AdmZip(fileBuffer);
    zip.extractAllTo(repoPath, true);
    
    // 检查解压后的目录结构，可能需要进入子目录
    let actualRepoPath = repoPath;
    const extractedItems = await readdir(repoPath);
    
    // 如果只有一个目录，可能需要进入该目录
    if (extractedItems.length === 1) {
      const singleItem = path.join(repoPath, extractedItems[0]);
      const itemStat = await stat(singleItem);
      if (itemStat.isDirectory()) {
        actualRepoPath = singleItem;
      }
    }
    
    // 验证是否为有效的git仓库
    const gitDir = path.join(actualRepoPath, '.git');
    if (!fs.existsSync(gitDir)) {
      throw new Error('上传的文件不是有效的Git仓库，请确保包含.git目录');
    }
    
    // 使用simple-git分析仓库
    const git = simpleGit(actualRepoPath);
    
    // 获取提交历史
    const log = await git.log();
    const commits = log.all;
    
    // 分析代码统计
    const codeStats = await analyzeCodeStats(actualRepoPath);
    
    // 分析提交者分布
    const contributorStats = await analyzeContributors([...commits], git);
    
    // 分析时间分布
    const timeDistribution = analyzeTimeDistribution([...commits]);
    
    // 分析996工作模式
    const workPattern = analyze996Pattern([...commits]);
    
    // 保存分析结果
    await supabaseAdmin
      .from('analysis_results')
      .insert({
        repo_id: repoId,
        code_stats: codeStats,
        time_distribution: timeDistribution,
        work_pattern: workPattern
      });
    
    // 保存贡献者信息
    for (const contributor of contributorStats) {
      const { data: contributorRecord } = await supabaseAdmin
        .from('contributors')
        .insert({
          repo_id: repoId,
          name: contributor.name,
          email: contributor.email,
          commit_count: contributor.commitCount,
          lines_added: contributor.linesAdded,
          lines_deleted: contributor.linesDeleted,
          first_commit_date: contributor.firstCommitDate.toISOString(),
          last_commit_date: contributor.lastCommitDate.toISOString()
        })
        .select('id')
        .single();
      
      // 生成工作总结
      if (contributorRecord) {
        const weeklySummary = generateWeeklySummary(contributor, [...commits]);
        await supabaseAdmin
          .from('weekly_summaries')
          .insert({
            contributor_id: contributorRecord.id,
            week_start: new Date().toISOString().split('T')[0],
            summary_content: weeklySummary.content,
            work_stats: weeklySummary.stats
          });
      }
    }
    
    // 更新仓库状态为完成
    await supabaseAdmin
      .from('repositories')
      .update({ 
        status: 'completed',
        analyzed_at: new Date().toISOString()
      })
      .eq('id', repoId);
    
  } catch (error) {
    console.error('分析仓库失败:', error);
    
    let errorMessage = '分析失败';
    if (error instanceof Error) {
      if (error.message.includes('不是有效的Git仓库')) {
        errorMessage = '上传的文件不是有效的Git仓库';
      } else if (error.message.includes('not a git repository')) {
        errorMessage = '文件中未找到Git仓库';
      } else if (error.message.includes('Invalid or corrupt jarfile')) {
        errorMessage = '文件格式错误或已损坏';
      } else {
        errorMessage = `分析失败: ${error.message}`;
      }
    }
    
    // 更新状态为失败，并保存错误信息
    await supabaseAdmin
      .from('repositories')
      .update({ 
        status: 'failed',
        error_message: errorMessage
      })
      .eq('id', repoId);
  } finally {
    // 清理临时文件
    await cleanupTempDirectory(tempDir);
  }
}

/**
 * 分析代码统计
 */
async function analyzeCodeStats(repoPath: string) {
  // 简化的代码统计实现
  const stats = {
    totalFiles: 0,
    totalLines: 0,
    languages: {} as Record<string, number>
  };
  
  // 递归遍历文件
  async function walkDir(dir: string) {
    const files = await readdir(dir);
    
    for (const file of files) {
      const filePath = path.join(dir, file);
      const fileStat = await stat(filePath);
      
      if (fileStat.isDirectory() && !file.startsWith('.')) {
        await walkDir(filePath);
      } else if (fileStat.isFile()) {
        const ext = path.extname(file);
        if (ext && !file.startsWith('.')) {
          stats.totalFiles++;
          
          // 简单的行数统计
          try {
            const content = fs.readFileSync(filePath, 'utf-8');
            const lines = content.split('\n').length;
            stats.totalLines += lines;
            
            // 语言统计
            const language = getLanguageByExtension(ext);
            stats.languages[language] = (stats.languages[language] || 0) + lines;
          } catch (e) {
            // 忽略二进制文件等
          }
        }
      }
    }
  }
  
  await walkDir(repoPath);
  return stats;
}

/**
 * 分析贡献者
 */
async function analyzeContributors(commits: any[], git: SimpleGit) {
  const contributors = new Map();
  
  for (const commit of commits) {
    const author = commit.author_name;
    const email = commit.author_email;
    const commitDate = new Date(commit.date);
    
    if (!contributors.has(email)) {
      contributors.set(email, {
        name: author,
        email: email,
        commitCount: 0,
        linesAdded: 0,
        linesDeleted: 0,
        firstCommitDate: commitDate,
        lastCommitDate: commitDate
      });
    }
    
    const contributor = contributors.get(email);
    contributor.commitCount++;
    
    // 更新第一次和最后一次提交日期
    if (commitDate < contributor.firstCommitDate) {
      contributor.firstCommitDate = commitDate;
    }
    if (commitDate > contributor.lastCommitDate) {
      contributor.lastCommitDate = commitDate;
    }
    
    try {
      // 使用git.show()获取精确的数字统计信息
      const showResult = await git.show(['--numstat', commit.hash]);
      
      // 解析numstat输出，格式为："新增行数\t删除行数\t文件名"
      const lines = showResult.split('\n').filter(line => line.trim());
      let linesAdded = 0;
      let linesDeleted = 0;
      
      console.log(`分析提交 ${commit.hash} 的diff统计:`);
      
      for (const line of lines) {
        // 跳过空行和非统计行
        if (!line.includes('\t')) continue;
        
        const parts = line.split('\t');
        if (parts.length >= 2) {
          const added = parts[0] === '-' ? 0 : parseInt(parts[0]) || 0;
          const deleted = parts[1] === '-' ? 0 : parseInt(parts[1]) || 0;
          
          linesAdded += added;
          linesDeleted += deleted;
          
          console.log(`  文件: ${parts[2] || 'unknown'}, 新增: ${added}, 删除: ${deleted}`);
        }
      }
      
      console.log(`  提交总计 - 新增: ${linesAdded}, 删除: ${linesDeleted}`);
      
      contributor.linesAdded += linesAdded;
      contributor.linesDeleted += linesDeleted;
    } catch (error) {
      console.warn(`无法获取提交 ${commit.hash} 的diff统计信息:`, error);
      // 如果获取diff失败，不添加任何值，保持准确性
      console.log(`  跳过提交 ${commit.hash} 的统计`);
    }
  }
  
  return Array.from(contributors.values());
}

/**
 * 分析时间分布
 */
function analyzeTimeDistribution(commits: any[]) {
  const hourDistribution = new Array(24).fill(0);
  const dayDistribution = new Array(7).fill(0);
  
  commits.forEach(commit => {
    const date = new Date(commit.date);
    const hour = date.getHours();
    const day = date.getDay();
    
    hourDistribution[hour]++;
    dayDistribution[day]++;
  });
  
  return {
    hourly: hourDistribution,
    daily: dayDistribution
  };
}

/**
 * 分析996工作模式
 */
function analyze996Pattern(commits: any[]) {
  let totalCommits = commits.length;
  let eveningCommits = 0; // 18:00-23:59
  let weekendCommits = 0; // 周六周日
  let lateNightCommits = 0; // 00:00-06:00
  
  commits.forEach(commit => {
    const date = new Date(commit.date);
    const hour = date.getHours();
    const day = date.getDay();
    
    if (hour >= 18 || hour <= 6) {
      eveningCommits++;
    }
    
    if (hour >= 0 && hour <= 6) {
      lateNightCommits++;
    }
    
    if (day === 0 || day === 6) {
      weekendCommits++;
    }
  });
  
  const eveningRatio = eveningCommits / totalCommits;
  const weekendRatio = weekendCommits / totalCommits;
  const lateNightRatio = lateNightCommits / totalCommits;
  
  // 996检测逻辑
  let is996 = false;
  let workIntensity = 'normal';
  
  if (eveningRatio > 0.4 && weekendRatio > 0.2) {
    is996 = true;
    workIntensity = 'high';
  } else if (eveningRatio > 0.3 || weekendRatio > 0.15) {
    workIntensity = 'medium';
  }
  
  return {
    is996,
    workIntensity,
    eveningCommitRatio: eveningRatio,
    weekendCommitRatio: weekendRatio,
    lateNightCommitRatio: lateNightRatio,
    totalCommits
  };
}

/**
 * 生成工作总结
 */
function generateWeeklySummary(contributor: any, commits: any[]) {
  const userCommits = commits.filter(c => c.author_email === contributor.email);
  
  const activeDays = new Set(userCommits.map(c => new Date(c.date).toDateString())).size;
  
  const summary = {
    content: `本周${contributor.name}共提交了${userCommits.length}次代码，主要工作内容包括代码开发和功能实现。`,
    stats: {
      commits: userCommits.length,
      activeDays: activeDays,
      avgCommitsPerDay: activeDays > 0 ? userCommits.length / activeDays : 0
    }
  };
  
  return summary;
}

/**
 * 根据文件扩展名获取编程语言
 */
function getLanguageByExtension(ext: string): string {
  const languageMap: Record<string, string> = {
    '.js': 'JavaScript',
    '.ts': 'TypeScript',
    '.jsx': 'JavaScript',
    '.tsx': 'TypeScript',
    '.py': 'Python',
    '.java': 'Java',
    '.cpp': 'C++',
    '.c': 'C',
    '.cs': 'C#',
    '.php': 'PHP',
    '.rb': 'Ruby',
    '.go': 'Go',
    '.rs': 'Rust',
    '.swift': 'Swift',
    '.kt': 'Kotlin',
    '.html': 'HTML',
    '.css': 'CSS',
    '.scss': 'SCSS',
    '.less': 'LESS',
    '.vue': 'Vue',
    '.md': 'Markdown'
  };
  
  return languageMap[ext.toLowerCase()] || 'Other';
}

/**
 * 克隆并分析Git仓库的异步函数
 */
async function cloneAndAnalyzeRepository(
  repoId: string, 
  repoUrl: string, 
  repoName: string, 
  isPrivate: boolean, 
  username?: string, 
  password?: string
) {
  const tempDir = path.join(process.cwd(), 'temp', repoId);
  
  try {
    // 更新状态为克隆中
    await updateRepositoryStatus(repoId, 'cloning');

    // 创建临时目录
    await mkdir(tempDir, { recursive: true });
    
    // 构建Git克隆选项
    const git: SimpleGit = simpleGit();
    let cloneUrl = repoUrl;
    let cloneOptions = ['--depth', '1000'];
    
    // 为公开仓库添加配置选项，禁用凭据助手
    if (isPrivate !== true) {
      cloneOptions.push('-c', 'credential.helper=');
      cloneOptions.push('-c', 'http.sslVerify=false');
    }
    
    // 只有私有仓库且提供了认证信息时才处理认证
    if (isPrivate === true && username && password) {
      // 对于HTTPS URL，插入认证信息
      if (repoUrl.startsWith('https://')) {
        const urlParts = repoUrl.replace('https://', '').split('/');
        const domain = urlParts[0];
        const repoPath = urlParts.slice(1).join('/');
        cloneUrl = `https://${encodeURIComponent(username)}:${encodeURIComponent(password)}@${domain}/${repoPath}`;
      }
    }
    // 公开仓库直接使用原始URL，不添加任何认证信息
    
    // 克隆仓库
    console.log(`开始克隆仓库: ${repoUrl}`);
    console.log(`克隆URL: ${cloneUrl}`);
    console.log(`是否私有仓库: ${isPrivate}`);
    console.log(`是否提供认证信息: ${!!(username && password)}`);
    
    try {
      await git.clone(cloneUrl, tempDir, cloneOptions); // 使用配置的克隆选项
    } catch (cloneError) {
      console.error('Git克隆详细错误:', cloneError);
      throw cloneError;
    }
    
    // 验证克隆是否成功
    const gitDir = path.join(tempDir, '.git');
    if (!fs.existsSync(gitDir)) {
      throw new Error('Git仓库克隆失败，未找到.git目录');
    }
    
    console.log(`仓库克隆成功，开始分析: ${repoName}`);
    
    // 更新状态为分析中
    await updateRepositoryStatus(repoId, 'analyzing');
    
    // 使用simple-git分析仓库
    const repoGit = simpleGit(tempDir);
    
    // 获取提交历史
    const log = await repoGit.log();
    const commits = log.all;
    
    if (commits.length === 0) {
      throw new Error('仓库中没有找到任何提交记录');
    }
    
    // 分析代码统计
    const codeStats = await analyzeCodeStats(tempDir);
    
    // 分析提交者分布
    const contributorStats = await analyzeContributors([...commits], repoGit);
    
    // 分析时间分布
    const timeDistribution = analyzeTimeDistribution([...commits]);
    
    // 分析996工作模式
    const workPattern = analyze996Pattern([...commits]);
    
    // 保存分析结果
    await supabaseAdmin
      .from('analysis_results')
      .insert({
        repo_id: repoId,
        code_stats: codeStats,
        time_distribution: timeDistribution,
        work_pattern: workPattern
      });
    
    // 保存贡献者信息
    for (const contributor of contributorStats) {
      const { data: contributorRecord } = await supabaseAdmin
        .from('contributors')
        .insert({
          repo_id: repoId,
          name: contributor.name,
          email: contributor.email,
          commit_count: contributor.commitCount,
          lines_added: contributor.linesAdded,
          lines_deleted: contributor.linesDeleted,
          first_commit_date: contributor.firstCommitDate?.toISOString(),
          last_commit_date: contributor.lastCommitDate?.toISOString()
        })
        .select('id')
        .single();
      
      // 生成工作总结
      if (contributorRecord) {
        const weeklySummary = generateWeeklySummary(contributor, [...commits]);
        await supabaseAdmin
          .from('weekly_summaries')
          .insert({
            contributor_id: contributorRecord.id,
            week_start: new Date().toISOString().split('T')[0],
            summary_content: weeklySummary.content,
            work_stats: weeklySummary.stats
          });
      }
    }
    
    // 更新仓库状态为完成
    await updateRepositoryStatus(repoId, 'completed');
    
    console.log(`仓库分析完成: ${repoName}`);
    
  } catch (error) {
    console.error('克隆或分析仓库失败:', error);
    console.error('错误详情:', {
      repoUrl,
      repoName,
      isPrivate,
      hasUsername: !!username,
      hasPassword: !!password,
      errorType: error instanceof Error ? error.constructor.name : typeof error,
      errorMessage: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined
    });
    
    let errorMessage = '克隆或分析失败';
    if (error instanceof Error) {
      const errorMsg = error.message.toLowerCase();
      
      if (errorMsg.includes('authentication failed') || errorMsg.includes('token无效') || errorMsg.includes('invalid credentials')) {
        if (isPrivate) {
          errorMessage = '私有仓库认证失败，请检查用户名和密码/访问令牌';
        } else {
          errorMessage = '公开仓库访问失败，可能是网络问题或仓库不存在';
        }
      } else if (errorMsg.includes('repository not found') || errorMsg.includes('not found') || errorMsg.includes('404')) {
        errorMessage = '仓库不存在或无访问权限，请检查仓库URL是否正确';
      } else if (errorMsg.includes('network') || errorMsg.includes('connection') || errorMsg.includes('timeout')) {
        errorMessage = '网络连接失败，请检查网络连接和仓库URL';
      } else if (errorMsg.includes('permission denied') || errorMsg.includes('access denied') || errorMsg.includes('forbidden')) {
        errorMessage = isPrivate ? '权限被拒绝，请检查认证信息' : '仓库访问被拒绝，可能是私有仓库';
      } else if (errorMsg.includes('ssl') || errorMsg.includes('certificate')) {
        errorMessage = 'SSL证书验证失败，请检查网络设置';
      } else {
        errorMessage = `克隆失败: ${error.message}`;
      }
    }
    
    console.error('最终错误信息:', errorMessage);
    
    // 更新状态为失败
    await updateRepositoryStatus(repoId, 'failed', errorMessage);
    
    throw error;
  } finally {
    // 清理临时文件
    await cleanupTempDirectory(tempDir);
  }
}

/**
 * 执行完整的重新分析（清理旧数据并重新生成所有分析结果）
 */
async function performFullReanalysis(repoId: string, repoName: string, sourceUrl: string, isPrivate: boolean) {
  const tempDir = path.join(process.cwd(), 'temp', `reanalyze_${repoId}_${Date.now()}`);
  
  try {
    console.log(`开始完整重新分析 - 仓库: ${repoName} (ID: ${repoId})`);
    
    // 1. 清理现有数据
    await cleanupExistingData(repoId);
    
    // 2. 重新克隆和分析仓库
    await mkdir(tempDir, { recursive: true });
    
    // 克隆仓库
    const git: SimpleGit = simpleGit();
    const cloneOptions = ['--depth', '1000'];
    
    console.log(`重新克隆仓库: ${sourceUrl}`);
    await git.clone(sourceUrl, tempDir, cloneOptions);
    
    // 验证克隆是否成功
    const gitDir = path.join(tempDir, '.git');
    if (!fs.existsSync(gitDir)) {
      throw new Error('重新克隆失败，未找到.git目录');
    }
    
    // 使用simple-git分析仓库
    const repoGit = simpleGit(tempDir);
    
    // 获取提交历史
    const log = await repoGit.log();
    const commits = log.all;
    
    if (commits.length === 0) {
      throw new Error('仓库中没有找到任何提交记录');
    }
    
    // 分析代码统计
    const codeStats = await analyzeCodeStats(tempDir);
    
    // 分析提交者分布
    const contributorStats = await analyzeContributors([...commits], repoGit);
    
    // 分析时间分布
    const timeDistribution = analyzeTimeDistribution([...commits]);
    
    // 分析996工作模式
    const workPattern = analyze996Pattern([...commits]);
    
    // 保存新的分析结果
    await supabaseAdmin
      .from('analysis_results')
      .insert({
        repo_id: repoId,
        code_stats: codeStats,
        time_distribution: timeDistribution,
        work_pattern: workPattern
      });
    
    // 保存贡献者信息
    for (const contributor of contributorStats) {
      const { data: contributorRecord } = await supabaseAdmin
        .from('contributors')
        .insert({
          repo_id: repoId,
          name: contributor.name,
          email: contributor.email,
          commit_count: contributor.commitCount,
          lines_added: contributor.linesAdded,
          lines_deleted: contributor.linesDeleted,
          first_commit_date: contributor.firstCommitDate?.toISOString(),
          last_commit_date: contributor.lastCommitDate?.toISOString()
        })
        .select('id')
        .single();
      
      // 生成工作总结
      if (contributorRecord) {
        const weeklySummary = generateWeeklySummary(contributor, [...commits]);
        await supabaseAdmin
          .from('weekly_summaries')
          .insert({
            contributor_id: contributorRecord.id,
            week_start: new Date().toISOString().split('T')[0],
            summary_content: weeklySummary.content,
            work_stats: weeklySummary.stats
          });
      }
    }
    
    // 更新仓库状态为完成
    await updateRepositoryStatus(repoId, 'completed');
    
    console.log(`完整重新分析完成 - 仓库: ${repoName}`);
    
  } catch (error) {
    console.error('完整重新分析失败:', error);
    // 更新仓库状态为失败
    await updateRepositoryStatus(repoId, 'failed', error instanceof Error ? error.message : '完整重新分析失败');
    throw error;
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

/**
 * 清理现有的分析数据
 */
async function cleanupExistingData(repoId: string) {
  console.log(`清理仓库 ${repoId} 的现有数据`);
  
  // 获取所有相关的贡献者ID
  const { data: contributors } = await supabaseAdmin
    .from('contributors')
    .select('id')
    .eq('repo_id', repoId);

  const contributorIds = contributors?.map(c => c.id) || [];

  // 按顺序删除相关数据
  if (contributorIds.length > 0) {
    await supabaseAdmin
      .from('weekly_summaries')
      .delete()
      .in('contributor_id', contributorIds);
  }

  await supabaseAdmin
    .from('contributors')
    .delete()
    .eq('repo_id', repoId);

  await supabaseAdmin
    .from('analysis_results')
    .delete()
    .eq('repo_id', repoId);
    
  console.log(`仓库 ${repoId} 的现有数据清理完成`);
}

/**
 * 重新分析贡献者信息以更新日期字段
 */
async function reanalyzeContributors(repoId: string, repoName: string, sourceUrl?: string) {
  const tempDir = path.join(process.cwd(), 'temp', `reanalyze_${repoId}`);
  
  try {
    console.log(`开始重新分析贡献者 - 仓库ID: ${repoId}, 名称: ${repoName}`);
    
    if (!sourceUrl) {
      throw new Error('仓库源URL不存在，无法重新分析');
    }
    
    // 创建临时目录
    await mkdir(tempDir, { recursive: true });
    
    // 克隆仓库（浅克隆以提高速度）
    const git: SimpleGit = simpleGit();
    const cloneOptions = ['--depth', '1000'];
    
    console.log(`重新克隆仓库: ${sourceUrl}`);
    await git.clone(sourceUrl, tempDir, cloneOptions);
    
    // 验证克隆是否成功
    const gitDir = path.join(tempDir, '.git');
    if (!fs.existsSync(gitDir)) {
      throw new Error('重新克隆失败，未找到.git目录');
    }
    
    // 使用simple-git分析仓库
    const repoGit = simpleGit(tempDir);
    
    // 获取提交历史
    const log = await repoGit.log();
    const commits = log.all;
    
    if (commits.length === 0) {
      throw new Error('仓库中没有找到任何提交记录');
    }
    
    // 重新分析贡献者信息
    const contributorStats = await analyzeContributors([...commits], repoGit);
    
    console.log(`找到 ${contributorStats.length} 个贡献者，开始更新数据库`);
    
    // 更新现有贡献者的日期字段
    for (const contributor of contributorStats) {
      const { error: updateError } = await supabaseAdmin
        .from('contributors')
        .update({
          first_commit_date: contributor.firstCommitDate?.toISOString(),
          last_commit_date: contributor.lastCommitDate?.toISOString(),
          // 同时更新其他可能变化的字段
          commit_count: contributor.commitCount,
          lines_added: contributor.linesAdded,
          lines_deleted: contributor.linesDeleted
        })
        .eq('repo_id', repoId)
        .eq('email', contributor.email);
      
      if (updateError) {
        console.error(`更新贡献者 ${contributor.email} 失败:`, updateError);
      } else {
        console.log(`成功更新贡献者: ${contributor.name} (${contributor.email})`);
      }
    }
    
    // 更新仓库状态为完成
    await updateRepositoryStatus(repoId, 'completed');
    
    console.log(`重新分析完成 - 仓库: ${repoName}`);
    
  } catch (error) {
    console.error('重新分析贡献者失败:', error);
    // 更新仓库状态为失败
    await updateRepositoryStatus(repoId, 'failed', error instanceof Error ? error.message : '重新分析失败');
    throw error;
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

/**
 * 更新仓库状态的辅助函数
 */
async function updateRepositoryStatus(repoId: string, status: string, errorMessage?: string) {
  console.log(`更新仓库状态 - ID: ${repoId}, 状态: ${status}, 错误信息: ${errorMessage || '无'}`);
  
  const updateData: any = { 
    status,
    ...(status === 'completed' && { analyzed_at: new Date().toISOString() }),
    ...(errorMessage && { error_message: errorMessage })
  };
  
  try {
    const { error } = await supabaseAdmin
      .from('repositories')
      .update(updateData)
      .eq('id', repoId);
    
    if (error) {
      console.error(`更新仓库状态失败 - ID: ${repoId}:`, error);
    } else {
      console.log(`仓库状态更新成功 - ID: ${repoId}, 新状态: ${status}`);
    }
  } catch (error) {
    console.error(`更新仓库状态异常 - ID: ${repoId}:`, error);
  }
}

/**
 * 删除仓库记录和相关数据
 * DELETE /api/repos/:repoId
 */
router.delete('/:repoId', verifyToken, async (req: Request, res: Response): Promise<Response | void> => {
  try {
    const { repoId } = req.params;
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({ error: '用户未认证' });
    }

    // 验证仓库所有权
    const { data: repo, error: repoError } = await supabaseAdmin
      .from('repositories')
      .select('id, name, status, user_id')
      .eq('id', repoId)
      .eq('user_id', userId)
      .single();

    if (repoError || !repo) {
      return res.status(404).json({ success: false, message: '仓库不存在或无权限删除' });
    }

    // 只允许删除已完成或失败的仓库
    if (repo.status !== 'completed' && repo.status !== 'failed') {
      return res.status(400).json({ 
        success: false, 
        message: '只能删除已完成分析或分析失败的仓库' 
      });
    }

    console.log(`开始删除仓库 - ID: ${repoId}, 名称: ${repo.name}`);

    // 获取所有相关的贡献者ID，用于删除weekly_summaries
    const { data: contributors } = await supabaseAdmin
      .from('contributors')
      .select('id')
      .eq('repo_id', repoId);

    const contributorIds = contributors?.map(c => c.id) || [];

    // 按顺序删除相关数据（由于外键约束）
    // 1. 删除weekly_summaries
    if (contributorIds.length > 0) {
      const { error: summariesError } = await supabaseAdmin
        .from('weekly_summaries')
        .delete()
        .in('contributor_id', contributorIds);
      
      if (summariesError) {
        console.error('删除工作总结失败:', summariesError);
        return res.status(500).json({ success: false, message: '删除工作总结失败' });
      }
    }

    // 2. 删除contributors
    const { error: contributorsError } = await supabaseAdmin
      .from('contributors')
      .delete()
      .eq('repo_id', repoId);
    
    if (contributorsError) {
      console.error('删除贡献者信息失败:', contributorsError);
      return res.status(500).json({ success: false, message: '删除贡献者信息失败' });
    }

    // 3. 删除shared_analyses
    const { error: sharedError } = await supabaseAdmin
      .from('shared_analyses')
      .delete()
      .eq('repo_id', repoId);
    
    if (sharedError) {
      console.error('删除分享记录失败:', sharedError);
      return res.status(500).json({ success: false, message: '删除分享记录失败' });
    }

    // 4. 删除analysis_results
    const { error: analysisError } = await supabaseAdmin
      .from('analysis_results')
      .delete()
      .eq('repo_id', repoId);
    
    if (analysisError) {
      console.error('删除分析结果失败:', analysisError);
      return res.status(500).json({ success: false, message: '删除分析结果失败' });
    }

    // 5. 最后删除repositories记录
    const { error: repoDeleteError } = await supabaseAdmin
      .from('repositories')
      .delete()
      .eq('id', repoId);
    
    if (repoDeleteError) {
      console.error('删除仓库记录失败:', repoDeleteError);
      return res.status(500).json({ success: false, message: '删除仓库记录失败' });
    }

    // 清理临时文件目录
    const tempDir = path.join(process.cwd(), 'temp', repoId);
    await cleanupTempDirectory(tempDir);

    console.log(`仓库删除成功 - ID: ${repoId}, 名称: ${repo.name}`);
    
    res.json({
      success: true,
      message: `仓库 "${repo.name}" 及其所有相关数据已成功删除`
    });
  } catch (error) {
    console.error('删除仓库错误:', error);
    res.status(500).json({ 
      success: false, 
      message: '服务器错误', 
      error: error instanceof Error ? error.message : String(error) 
    });
  }
});

/**
 * 调试API端点：检查contributors表的数据状态
 * GET /api/repos/:repoId/debug-contributors
 */
router.get('/:repoId/debug-contributors', verifyToken, async (req: Request, res: Response): Promise<Response | void> => {
  try {
    const { repoId } = req.params;
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({ error: '用户未认证' });
    }

    // 验证仓库所有权
    const { data: repo, error: repoError } = await supabaseAdmin
      .from('repositories')
      .select('id, name, status')
      .eq('id', repoId)
      .eq('user_id', userId)
      .single();

    if (repoError || !repo) {
      return res.status(404).json({ success: false, message: '仓库不存在' });
    }

    // 查询所有贡献者数据
    const { data: contributors, error: contributorsError } = await supabaseAdmin
      .from('contributors')
      .select('*')
      .eq('repo_id', repoId)
      .order('commit_count', { ascending: false });

    if (contributorsError) {
      console.error('查询贡献者数据失败:', contributorsError);
      return res.status(500).json({ success: false, message: '查询贡献者数据失败' });
    }

    // 统计数据
    const totalContributors = contributors?.length || 0;
    let contributorsWithFirstDate = 0;
    let contributorsWithLastDate = 0;
    let contributorsWithBothDates = 0;
    let contributorsWithNoDates = 0;

    const detailedData = contributors?.map(contributor => {
      const hasFirstDate = contributor.first_commit_date !== null && contributor.first_commit_date !== undefined;
      const hasLastDate = contributor.last_commit_date !== null && contributor.last_commit_date !== undefined;
      
      if (hasFirstDate) contributorsWithFirstDate++;
      if (hasLastDate) contributorsWithLastDate++;
      if (hasFirstDate && hasLastDate) contributorsWithBothDates++;
      if (!hasFirstDate && !hasLastDate) contributorsWithNoDates++;

      return {
        id: contributor.id,
        name: contributor.name,
        email: contributor.email,
        commit_count: contributor.commit_count,
        lines_added: contributor.lines_added,
        lines_deleted: contributor.lines_deleted,
        first_commit_date: contributor.first_commit_date,
        last_commit_date: contributor.last_commit_date,
        has_first_date: hasFirstDate,
        has_last_date: hasLastDate,
        has_both_dates: hasFirstDate && hasLastDate,
        created_at: contributor.created_at
      };
    }) || [];

    // 返回调试信息
    res.json({
      success: true,
      repository: {
        id: repo.id,
        name: repo.name,
        status: repo.status
      },
      statistics: {
        total_contributors: totalContributors,
        contributors_with_first_date: contributorsWithFirstDate,
        contributors_with_last_date: contributorsWithLastDate,
        contributors_with_both_dates: contributorsWithBothDates,
        contributors_with_no_dates: contributorsWithNoDates,
        percentage_with_both_dates: totalContributors > 0 ? Math.round((contributorsWithBothDates / totalContributors) * 100) : 0
      },
      contributors: detailedData,
      debug_info: {
        query_time: new Date().toISOString(),
        note: '此端点用于调试contributors表中first_commit_date和last_commit_date字段的数据状态'
      }
    });
  } catch (error) {
    console.error('调试API错误:', error);
    res.status(500).json({ success: false, message: '服务器错误', error: error instanceof Error ? error.message : String(error) });
  }
});

export default router;