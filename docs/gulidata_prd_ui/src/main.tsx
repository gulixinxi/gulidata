import React from 'react';
import { createRoot } from 'react-dom/client';
import { motion } from 'framer-motion';
import {
  Archive,
  Bell,
  Bot,
  Brain,
  CheckCircle2,
  Clock3,
  Database,
  FileArchive,
  FileImage,
  FileText,
  Folder,
  HardDrive,
  Home,
  Image,
  Inbox,
  LayoutDashboard,
  MessageSquareText,
  MoreHorizontal,
  Search,
  Settings,
  Sparkles,
  Tag,
  Trash2,
  UploadCloud,
  Wand2,
  Zap
} from 'lucide-react';
import './styles.css';

type FileRow = {
  name: string;
  type: 'word' | 'ppt' | 'pdf' | 'zip' | 'audio' | 'md';
  tag: string;
  path: string;
  time: string;
  size: string;
};

const files: FileRow[] = [
  { name: '产品需求文档 PRD.docx', type: 'word', tag: '工作资料', path: 'D:\\工作\\产品设计', time: '今天 10:30', size: '2.3 MB' },
  { name: '项目进度汇报 2024.05.pptx', type: 'ppt', tag: '项目管理', path: 'D:\\工作\\项目管理', time: '今天 09:15', size: '5.7 MB' },
  { name: '用户调研报告.pdf', type: 'pdf', tag: '用户研究', path: 'D:\\工作\\用户研究', time: '昨天 16:42', size: '8.6 MB' },
  { name: '设计参考素材集.zip', type: 'zip', tag: '设计素材', path: 'D:\\素材\\设计参考', time: '昨天 14:20', size: '325 MB' },
  { name: '会议录音 2024-05-20.mp3', type: 'audio', tag: '会议记录', path: 'D:\\生活\\会议记录', time: '05-20 11:28', size: '45.6 MB' },
  { name: '读书笔记《思考快与慢》.md', type: 'md', tag: '学习资料', path: 'D:\\学习\\读书笔记', time: '05-19 20:15', size: '1.2 MB' }
];

const categories = [
  ['工作资料', '3,428 个文件', 'blue'],
  ['学习资料', '2,256 个文件', 'green'],
  ['项目资料', '1,987 个文件', 'purple'],
  ['生活记录', '1,234 个文件', 'orange'],
  ['设计素材', '1,876 个文件', 'pink'],
  ['其他资料', '2,066 个文件', 'slate']
];

const suggestions = [
  ['发现 32 个重复文件', '占用空间 1.2 GB', '立即处理'],
  ['下载文件夹可整理', '发现 68 个文件可分类', '去整理'],
  ['OCR 识别建议', '发现 15 个图片/PDF 未识别', '去识别']
];

const fileIcon = (type: FileRow['type']) => {
  const common = { size: 18 };
  if (type === 'zip') return <FileArchive {...common} />;
  if (type === 'audio') return <MessageSquareText {...common} />;
  if (type === 'md') return <FileText {...common} />;
  return <FileText {...common} />;
};

function Sidebar() {
  const nav = [
    [Home, '首页', true],
    [Database, '资料库'],
    [Tag, '标签管理'],
    [Brain, '智能分类'],
    [Clock3, '最近使用'],
    [Trash2, '回收站']
  ] as const;
  const tools = [
    [LayoutDashboard, '自动整理'],
    [Archive, '重复文件'],
    [HardDrive, '大文件'],
    [FileImage, '相似图片'],
    [Image, 'OCR 识别']
  ] as const;
  const ai = [[Search, 'AI 搜索'], [Bot, 'AI 问答'], [Sparkles, 'AI 总结']] as const;

  return <aside className="sidebar">
    <div className="brand"><div className="logo"><Sparkles size={18}/></div><strong>谷粒资料宝</strong><span>Pro</span></div>
    <Section items={nav}/>
    <Section title="智能整理" items={tools}/>
    <Section title="AI 助手" items={ai}/>
    <div className="space-card"><b>资料宝空间</b><div className="bar"><i /></div><p>128.6 GB / 512 GB</p><a>升级空间 ›</a></div>
    <div className="setting"><Settings size={17}/> 设置</div>
  </aside>;
}

function Section({ title, items }: { title?: string; items: readonly (readonly [any, string, boolean?])[] }) {
  return <div className="nav-section">
    {title && <div className="section-title">{title}<span>⌄</span></div>}
    {items.map(([Icon, label, active]) => <div className={`nav-item ${active ? 'active' : ''}`} key={label}><Icon size={17}/><span>{label}</span></div>)}
  </div>;
}

function StatCard({ label, value, suffix, icon, accent }: { label: string; value: string; suffix?: string; icon: React.ReactNode; accent: string }) {
  return <motion.div className="stat-card" whileHover={{ y: -3 }}>
    <div><p>{label}</p><strong>{value}</strong>{suffix && <span className="suffix"> {suffix}</span>}</div>
    <div className={`stat-icon ${accent}`}>{icon}</div>
  </motion.div>;
}

function App() {
  return <div className="app-shell">
    <div className="traffic"><i/><i/><i/></div>
    <Sidebar />
    <main className="main">
      <header className="topbar">
        <div className="search"><Search size={18}/><span>搜索文件、内容、标签或提问...</span><kbd>⌘K</kbd></div>
        <Bell size={20}/><div className="avatar">谷</div>
      </header>
      <section className="content-grid">
        <div className="center-panel">
          <section className="hero card">
            <div><h1>上午好，谷粒君 👋</h1><p>让 AI 帮你整理资料，节省时间，专注重要的事</p></div>
            <button><Wand2 size={18}/> 智能整理</button>
          </section>
          <section className="stats-grid">
            <StatCard label="文件总数" value="12,847" icon={<FileText size={26}/>} accent="blue" />
            <StatCard label="占用空间" value="256.7" suffix="GB" icon={<HardDrive size={26}/>} accent="slate" />
            <StatCard label="智能标签" value="1,328" icon={<Tag size={26}/>} accent="purple" />
            <StatCard label="自动整理" value="已整理" suffix="1,682 项" icon={<CheckCircle2 size={26}/>} accent="green" />
          </section>
          <section className="card block">
            <div className="block-title"><h2>智能分类</h2><a>查看全部 ›</a></div>
            <div className="category-grid">{categories.map(([name, count, color]) => <motion.div className="category" whileHover={{ scale: 1.02 }} key={name}>
              <Folder className={color} size={34}/><b>{name}</b><span>{count}</span>
            </motion.div>)}</div>
          </section>
          <section className="card table-card">
            <div className="block-title tabs"><h2>最近文件</h2><nav><a className="selected">全部</a><a>文档</a><a>图片</a><a>视频</a><a>音频</a><a>其他</a></nav><a>查看全部 ›</a></div>
            <table><thead><tr><th>名称</th><th>所在位置</th><th>修改时间</th><th>大小</th><th>操作</th></tr></thead><tbody>
              {files.map((file) => <tr key={file.name}><td><span className={`doc ${file.type}`}>{fileIcon(file.type)}</span>{file.name}<em>{file.tag}</em></td><td>{file.path}</td><td>{file.time}</td><td>{file.size}</td><td><MoreHorizontal size={18}/></td></tr>)}
            </tbody></table>
          </section>
        </div>
        <aside className="right-panel">
          <section className="card ai-card"><h2><Sparkles size={20}/> AI 助手</h2><p>我可以帮你：</p>{['帮我找到上周的会议记录','总结这份文档的主要内容','查找与“产品设计”相关的文件','帮我整理下载文件夹','找出重复的文件并清理'].map(x => <button className="prompt" key={x}>{x}</button>)}<button className="ask">开始提问... <Zap size={16}/></button></section>
          <section className="card suggestions"><div className="block-title"><h2>💡 整理建议</h2><a>全部 12 条</a></div>{suggestions.map((s, i) => <div className="suggestion" key={s[0]}><UploadCloud size={18}/><div><b>{s[0]}</b><p>{s[1]}</p></div><button>{s[2]}</button></div>)}</section>
          <section className="card tags"><div className="block-title"><h2>标签云</h2><a>全部标签 ›</a></div>{['产品设计 128','项目管理 96','学习笔记 86','会议记录 68','用户研究 56','设计素材 48','读书笔记 42','生活记录 38','...'].map(tag => <span key={tag}>{tag}</span>)}</section>
        </aside>
      </section>
    </main>
  </div>;
}

export default App;

createRoot(document.getElementById('root')!).render(<App />);
