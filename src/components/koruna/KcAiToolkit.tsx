import { useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, ExternalLink, FileText, FolderOpen, Lightbulb, MessageSquare, Palette, Search, Sparkles, WandSparkles } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import './kcTrainingDashboard.css';
import './kcAiToolkit.css';

type Tool = { name: string; description: string; url: string; icon: LucideIcon; logo?: string };
type Resource = { title: string; description: string; icon: LucideIcon };
const quickTools: Tool[] = [
  { name: 'ChatGPT', description: 'Brainstorm ideas and draft content.', url: 'https://chatgpt.com/', icon: MessageSquare, logo: '/AI%20Logo/chatgpt-logo.jpg' },
  { name: 'Canva', description: 'Create designs and presentations.', url: 'https://www.canva.com/', icon: Palette, logo: '/AI%20Logo/canva.png' },
  { name: 'Google Drive', description: 'Organise and share your work.', url: 'https://drive.google.com/', icon: FolderOpen, logo: '/AI%20Logo/google-drive-logo.jpg' },
  { name: 'Notion', description: 'Keep notes, projects and tasks together.', url: 'https://www.notion.so/', icon: BookOpen, logo: '/AI%20Logo/notion.png' },
];
const recommendedTools: Tool[] = [
  { name: 'Claude', description: 'Draft, analyse and explore ideas with an AI assistant.', url: 'https://claude.ai/', icon: MessageSquare, logo: '/AI%20Logo/claude-logo.png' },
  { name: 'Perplexity', description: 'Explore questions and research topics.', url: 'https://www.perplexity.ai/', icon: Search },
  { name: 'Google Gemini', description: 'Explore ideas with an AI assistant.', url: 'https://gemini.google.com/', icon: Sparkles, logo: '/AI%20Logo/gemini.jpg' },
  { name: 'Scribe', description: 'Turn workflows into step-by-step guides.', url: 'https://scribehow.com/', icon: FileText },
];
const guides: Resource[] = [
  { title: 'ChatGPT for Daily Work', description: 'Example guide: use ChatGPT to brainstorm, outline, and improve routine workplace writing.', icon: MessageSquare },
  { title: 'Canva for Reports & Content', description: 'Example guide: organise a report or presentation using a consistent layout and reusable designs.', icon: Palette },
  { title: 'Google Drive Best Practices', description: 'Example guide: organise files in shared folders and check access before sharing.', icon: FolderOpen },
  { title: 'AI Prompting Tips', description: 'Example guide: give the tool a clear task, useful context, and the format you want in the response.', icon: Lightbulb },
];
const templates: Resource[] = [
  { title: 'Email Prompts for Client Communications', description: 'Example prompt: Draft a clear, professional email about [topic] for [audience]. Include [key points] and a helpful next step.', icon: FileText },
  { title: 'Meeting Summary Template', description: 'Example template: Meeting purpose; key discussion points; decisions; action items, owners, and due dates.', icon: FileText },
  { title: 'Task Automation Ideas', description: 'Example template: Task; current steps; repetitive work; proposed improvement; expected outcome.', icon: FileText },
  { title: 'AI Prompt Library', description: 'Example template: Prompt title; purpose; context; instructions; expected output; notes.', icon: FileText },
];

function SectionHeading({ title, action, target, onAction }: { title: string; action?: string; target?: string; onAction?: () => void }) {
  return <div className="kc-section-heading"><h2>{title}</h2>{action && (target || onAction) && <button type="button" className="kc-text-action" onClick={onAction || (() => document.getElementById(target!)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))}>{action} <ArrowRight size={14}/></button>}</div>;
}
function ToolCard({ tool, compact = false }: { tool: Tool; compact?: boolean }) {
  const Icon = tool.icon;
  return <article className={`kc-tool-card${compact ? ' is-compact' : ''}`}><span className="kc-tool-icon">{tool.logo ? <img src={tool.logo} alt=""/> : <Icon size={21}/>}</span><div className="kc-tool-copy"><h3>{tool.name}</h3><p>{tool.description}</p></div><a href={tool.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${tool.name} in a new tab`}>Open <ExternalLink size={14}/></a></article>;
}
function ResourceList({ title, items, id }: { title: string; items: Resource[]; id: string }) {
  return <section className="kc-dash-card kc-toolkit-section" id={id}><SectionHeading title={title} action={`View All ${title}`} target={`${id}-list`}/><div className="kc-resource-list" id={`${id}-list`}>{items.map(item => { const Icon = item.icon; return <details className="kc-resource" key={item.title}><summary><Icon size={18}/><span>{item.title}</span><ArrowRight size={16}/></summary><p>{item.description}</p></details>; })}{!items.length && <p className="kc-muted">No matching {title.toLowerCase()}.</p>}</div></section>;
}

export function KcAiToolkit({ view, searchQuery, setSearchQuery, onTabChange }: { view: 'home' | 'tools'; searchQuery: string; setSearchQuery: (value: string) => void; onTabChange: (tab: string) => void }) {
  const [sort, setSort] = useState<'az' | 'za'>('az');
  const query = searchQuery.trim().toLowerCase();
  const matches = (item: { name?: string; title?: string; description: string }) => `${item.name || item.title} ${item.description}`.toLowerCase().includes(query);
  const quick = quickTools.filter(matches), recommended = recommendedTools.filter(matches);
  const allTools = [...quickTools, ...recommendedTools].filter(matches).sort((a, b) => sort === 'az' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name));
  const showTools = () => { setSearchQuery(''); onTabChange('ai_tools'); };
  const explore = () => { setSearchQuery(''); document.getElementById('kc-toolkit-tools')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  if (view === 'tools') return <div className="kc-training-dashboard kc-toolkit"><div className="kc-dashboard-greeting"><h1>AI Tools</h1><span>Browse tools to support your daily work.</span></div><div className="kc-tools-toolbar"><button type="button" className="kc-text-action" onClick={() => { setSearchQuery(''); onTabChange('ai_toolkit'); }}><ArrowLeft size={16}/> Back to AI Toolkit</button><label>Sort by <select value={sort} onChange={event => setSort(event.target.value as 'az' | 'za')}><option value="az">Name: A–Z</option><option value="za">Name: Z–A</option></select></label></div><section className="kc-dash-card kc-toolkit-section"><SectionHeading title={`All Tools (${allTools.length})`}/><div className="kc-tools-catalogue">{allTools.map(tool => <ToolCard key={tool.name} tool={tool}/>)}{!allTools.length && <p className="kc-muted">No tools match your search.</p>}</div></section><p className="kc-muted">Tools shown here are examples.</p></div>;
  return <div className="kc-training-dashboard kc-toolkit">
    <div className="kc-dashboard-greeting"><h1>AI Toolkit</h1><span>Explore tools, guides, and templates to support your daily work.</span></div>
    <div className="kc-toolkit-grid"><div className="kc-toolkit-main">
      <section className="kc-dash-card kc-toolkit-hero"><span className="kc-toolkit-hero-icon"><WandSparkles size={24}/></span><div><h2>Work Smarter with AI</h2><p>Explore AI tools, templates, and guides to help you work more efficiently.</p><button type="button" className="btn-koruna-outline" onClick={explore}>Explore Tools <ArrowRight size={16}/></button></div></section>
      <section className="kc-dash-card kc-toolkit-section" id="kc-toolkit-tools"><SectionHeading title="Quick Access Tools" action="View All Tools" onAction={showTools}/><div className="kc-quick-tools">{quick.map(tool => <ToolCard key={tool.name} tool={tool}/>)}{!quick.length && <p className="kc-muted">No matching quick access tools.</p>}</div></section>
      <section className="kc-dash-card kc-toolkit-section" id="kc-toolkit-recommended"><SectionHeading title="Recommended Tools"/><div className="kc-recommended-tools">{recommended.map(tool => <ToolCard key={tool.name} tool={tool} compact/>)}{!recommended.length && <p className="kc-muted">No matching recommended tools.</p>}</div></section>
    </div><aside className="kc-toolkit-support"><ResourceList title="Tool Guides" id="kc-toolkit-guides" items={guides.filter(matches)}/><ResourceList title="Templates" id="kc-toolkit-templates" items={templates.filter(matches)}/><p className="kc-muted">Tools and resources shown here are examples. Guides and templates are sample content.</p></aside></div>
  </div>;
}
