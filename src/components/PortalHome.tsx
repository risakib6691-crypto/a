import React, { useState } from 'react';
import {
  ArrowUpRight,
  Clock,
  Database,
  Folder,
  Globe,
  Search,
  Sparkles,
  StickyNote,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { formatMoney } from '../lib/taskWalletService';
import { PortalArticle, WorkspaceDatabaseState } from '../types';
import { GoogleSignInButton } from './GoogleSignInButton';

interface PortalHomeProps {
  isAuthenticated: boolean;
  userName: string;
  workspaceDb: WorkspaceDatabaseState | null;
  walletBalance: number;
  activeTasksCount: number;
  onOpenTasks: () => void;
  onOpenWallet: () => void;
  onOpenWorkspace: (tab?: 'notes' | 'contacts') => void;
  onSignIn: () => void;
  onOpenLegal: (page: 'privacy' | 'terms') => void;
}

const PORTAL_ARTICLES: PortalArticle[] = [
  {
    id: 'art-1',
    category: 'Tech',
    title: 'Next-generation enterprise cloud campuses shift toward modular low-carbon architecture',
    summary:
      'Major technology hubs across North America and Asia are redesigning glass workspaces with integrated solar louvers and adaptive daylighting, cutting cooling demand by 38% across peak summer quarters.',
    source: 'Box Review Tech',
    publishedAt: '28m ago',
    readTime: '4 min read',
    imageUrl: '/src/assets/images/yahoo_hero_tech_1797185281225.jpg',
    accentLabel: 'Lead Story',
  },
  {
    id: 'art-2',
    category: 'Finance',
    title: 'Global equity indices steady as institutional desks rebalance Q4 industrial allocations',
    summary:
      'Banking and infrastructure shares led early morning turnover across London and New York trading floors while treasury yields held within a tight six-basis-point band.',
    source: 'Box Review Finance',
    publishedAt: '1h ago',
    readTime: '3 min read',
    imageUrl: '/src/assets/images/yahoo_news_finance_1797185281064.jpg',
  },
  {
    id: 'art-3',
    category: 'Science',
    title: 'Clean propulsion lab unveils compact high-efficiency turbine stage for regional aviation',
    summary:
      'Bench tests demonstrated a 19% reduction in specific fuel burn using precision ceramic-matrix shrouds and closed-loop thermal recovery sensors.',
    source: 'Box Review Science',
    publishedAt: '2h ago',
    readTime: '5 min read',
    imageUrl: '/src/assets/images/yahoo_news_science_1797185281358.jpg',
  },
  {
    id: 'art-4',
    category: 'Lifestyle',
    title: 'Why structured daily notes and calm morning desk rituals boost deep work output',
    summary:
      'Productivity researchers found that batching reviews into two focused windows and keeping a single daily task log reduces context switching by nearly half.',
    source: 'Box Review Life',
    publishedAt: '3h ago',
    readTime: '3 min read',
    imageUrl: '/src/assets/images/yahoo_news_lifestyle_1797185281020.jpg',
  },
  {
    id: 'art-5',
    category: 'Finance',
    title: 'Small business software adoption accelerates around cloud-backed operations',
    summary:
      'Teams increasingly prefer transparent cloud workspace databases paired with organized contacts and notes so operators can track every client interaction.',
    source: 'Box Review Finance',
    publishedAt: '4h ago',
    readTime: '4 min read',
  },
  {
    id: 'art-6',
    category: 'Tech',
    title: 'Zero-redirect authentication streamlines multi-device workspace workflows',
    summary:
      'Modern browser sign-in prompts allow users to authenticate seamlessly without jumping across multiple tabs, preserving context and lowering friction.',
    source: 'Box Review Tech',
    publishedAt: '5h ago',
    readTime: '3 min read',
  },
];

const MARKET_TICKERS = [
  { symbol: 'S&P 500', price: '5,984.20', change: '+0.64%', up: true },
  { symbol: 'NASDAQ', price: '19,240.15', change: '+0.91%', up: true },
  { symbol: 'DOW', price: '43,812.40', change: '-0.12%', up: false },
  { symbol: 'BTC-USD', price: '97,420.00', change: '+2.18%', up: true },
  { symbol: 'EUR/USD', price: '1.0842', change: '+0.08%', up: true },
];

const TRENDING_TOPICS = [
  'Global Markets Rally',
  'Clean Aviation Turbine',
  '2026 Tech Earnings',
  'Cloud Workspace Workflows',
  'Winter Weather Outlook',
];

const ArticleImage: React.FC<{ src?: string; alt: string; className?: string }> = ({
  src,
  alt,
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#6001D2]/10 via-slate-100 to-slate-200 dark:from-[#6001D2]/25 dark:via-slate-800 dark:to-slate-900 p-4 text-center ${className}`}
      >
        <Sparkles className="h-6 w-6 text-[#6001D2] dark:text-purple-300 mb-1.5" />
        <span className="text-xs font-medium text-slate-600 dark:text-slate-300 line-clamp-2">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
};

export const PortalHome: React.FC<PortalHomeProps> = ({
  isAuthenticated,
  userName,
  workspaceDb,
  walletBalance,
  activeTasksCount,
  onOpenTasks,
  onOpenWallet,
  onOpenWorkspace,
  onSignIn,
  onOpenLegal,
}) => {
  const [searchInput, setSearchInput] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeArticle, setActiveArticle] = useState<PortalArticle | null>(null);
  const [selectedTicker, setSelectedTicker] = useState(MARKET_TICKERS[0].symbol);

  const categories = ['All', 'Tech', 'Finance', 'Science', 'Lifestyle'];

  const filteredArticles = PORTAL_ARTICLES.filter((a) => {
    const matchesCat = selectedCategory === 'All' || a.category === selectedCategory;
    const q = searchInput.trim().toLowerCase();
    const matchesQuery =
      !q || a.title.toLowerCase().includes(q) || a.summary.toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  const heroArticle = filteredArticles[0] || PORTAL_ARTICLES[0];
  const secondaryArticles = filteredArticles.slice(1);

  return (
    <div className="min-h-[calc(100vh-64px)] bg-[#F6F8FA] dark:bg-slate-950">
      {/* Box Review Search & Markets Band */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-6 py-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
          <div className="flex-1 max-w-2xl flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Filter Box Review News & Finance headlines..."
                className="w-full h-11 pl-10 pr-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-[#6001D2] focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition-colors"
              />
            </div>
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                className="h-11 px-4 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                Clear
              </button>
            )}
          </div>

          {/* Compact Market Strip */}
          <div className="flex items-center gap-3 overflow-x-auto pb-1 lg:pb-0">
            {MARKET_TICKERS.map((t) => (
              <button
                key={t.symbol}
                type="button"
                onClick={() => setSelectedTicker(t.symbol)}
                className={`px-3 py-1.5 rounded-lg border text-left transition-colors whitespace-nowrap shrink-0 ${
                  selectedTicker === t.symbol
                    ? 'border-[#6001D2] bg-[#6001D2]/5 dark:bg-purple-950/40'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 hover:border-slate-300'
                }`}
              >
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  {t.symbol}
                </div>
                <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {t.price}
                  </span>
                  <span className={t.up ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
                    {t.change}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Box Review Portal Grid */}
      <div className="mx-auto max-w-[1360px] px-4 sm:px-6 py-6">
        {/* Category Filter Bar */}
        <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === cat
                    ? 'bg-white dark:bg-slate-900 text-[#6001D2] dark:text-purple-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Today&apos;s Briefing · San Francisco 62°F Clear
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 8 Columns: Hero + Editorial News Grid */}
          <div className="lg:col-span-8 space-y-6">
            {/* Hero Story */}
            <article
              onClick={() => setActiveArticle(heroArticle)}
              className="group cursor-pointer rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden grid grid-cols-1 md:grid-cols-12 hover:border-[#6001D2]/40 transition-colors"
            >
              <div className="md:col-span-7 relative min-h-[240px] md:min-h-[300px] overflow-hidden">
                <ArticleImage
                  src={heroArticle.imageUrl}
                  alt={heroArticle.title}
                  className="w-full h-full group-hover:scale-[1.02] transition-transform duration-300"
                />
              </div>
              <div className="md:col-span-5 p-6 flex flex-col justify-between">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                    <span className="font-semibold text-[#6001D2] dark:text-purple-300">
                      {heroArticle.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{heroArticle.publishedAt}</span>
                    <span aria-hidden="true">·</span>
                    <span>{heroArticle.readTime}</span>
                  </div>
                  <h2 className="mt-2.5 text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 leading-snug text-balance group-hover:text-[#6001D2] dark:group-hover:text-purple-300 transition-colors">
                    {heroArticle.title}
                  </h2>
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-4">
                    {heroArticle.summary}
                  </p>
                </div>
                <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-[#6001D2] dark:text-purple-300">
                  <span>{heroArticle.source}</span>
                  <span className="inline-flex items-center gap-1">
                    Read story <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            </article>

            {/* Secondary Editorial Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {secondaryArticles.map((article) => (
                <article
                  key={article.id}
                  onClick={() => setActiveArticle(article)}
                  className="group cursor-pointer rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col hover:border-[#6001D2]/40 transition-colors"
                >
                  {article.imageUrl && (
                    <div className="aspect-[4/3] overflow-hidden bg-slate-100 dark:bg-slate-800">
                      <ArticleImage
                        src={article.imageUrl}
                        alt={article.title}
                        className="w-full h-full group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                  )}
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <span className="font-semibold text-[#6001D2] dark:text-purple-300">
                          {article.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{article.publishedAt}</span>
                      </div>
                      <h3 className="mt-1.5 text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug group-hover:text-[#6001D2] dark:group-hover:text-purple-300 transition-colors line-clamp-3">
                        {article.title}
                      </h3>
                      {!article.imageUrl && (
                        <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
                          {article.summary}
                        </p>
                      )}
                    </div>
                    <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>{article.source}</span>
                      <span>{article.readTime}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* Right 4 Columns: Box Review Workspace Widget & Trending */}
          <aside className="lg:col-span-4 space-y-6">
            {/* Workspace Preview Widget */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="bg-[#6001D2] px-5 py-3.5 flex items-center justify-between text-white">
                <div className="flex items-center gap-2">
                  <Database className="h-4 w-4" />
                  <span className="text-sm font-bold">Box Review Workspace</span>
                </div>
                {isAuthenticated && workspaceDb && (
                  <span className="text-xs font-mono tabular-nums bg-white/15 px-2 py-0.5 rounded">
                    {workspaceDb.notes.filter((n) => n.status === 'Active').length} active
                  </span>
                )}
              </div>

              {isAuthenticated ? (
                <div className="p-4 space-y-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Signed in as{' '}
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {userName}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <button
                      type="button"
                      onClick={() => onOpenWorkspace('notes')}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 hover:border-[#6001D2]/50 transition-colors"
                    >
                      <StickyNote className="h-4 w-4 mx-auto text-[#6001D2] dark:text-purple-300" />
                      <div className="mt-1 text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {workspaceDb?.notes.length ?? 0}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Notes</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenWorkspace('contacts')}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 hover:border-[#6001D2]/50 transition-colors"
                    >
                      <Users className="h-4 w-4 mx-auto text-emerald-600 dark:text-emerald-400" />
                      <div className="mt-1 text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {workspaceDb?.contacts.length ?? 0}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Contacts</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenWorkspace('notes')}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 hover:border-[#6001D2]/50 transition-colors"
                    >
                      <Folder className="h-4 w-4 mx-auto text-amber-600 dark:text-amber-400" />
                      <div className="mt-1 text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {workspaceDb?.customFolders.length ?? 0}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Folders</div>
                    </button>
                  </div>

                  {workspaceDb && workspaceDb.notes.length > 0 && (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {workspaceDb.notes.slice(0, 3).map((note) => (
                        <button
                          key={note.id}
                          type="button"
                          onClick={() => onOpenWorkspace('notes')}
                          className="w-full text-left py-2 hover:bg-slate-50 dark:hover:bg-slate-800/60 px-2 -mx-2 rounded-lg transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                              {note.title}
                            </span>
                            <span className="text-[10px] font-medium text-slate-400 shrink-0">
                              {note.status}
                            </span>
                          </div>
                          {note.content && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {note.content}
                            </div>
                          )}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={onOpenWallet}
                      className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/30 p-2.5 text-left hover:border-emerald-400 transition-colors"
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                        <Wallet className="h-3.5 w-3.5" />
                        <span>Wallet</span>
                      </div>
                      <div className="mt-1 text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                        {formatMoney(walletBalance)}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenTasks}
                      className="rounded-lg border border-purple-200 dark:border-purple-900 bg-purple-50/60 dark:bg-purple-950/30 p-2.5 text-left hover:border-[#6001D2] transition-colors"
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6001D2] dark:text-purple-300">
                        <Globe className="h-3.5 w-3.5" />
                        <span>Website Tasks</span>
                      </div>
                      <div className="mt-1 text-base font-bold font-mono tabular-nums text-[#6001D2] dark:text-purple-300">
                        {activeTasksCount} active
                      </div>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenWorkspace('notes')}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#6001D2] hover:bg-[#4E01AA] text-white py-2.5 px-4 text-xs font-semibold transition-colors"
                  >
                    <Database className="h-4 w-4" />
                    Open Workspace Database
                  </button>
                </div>
              ) : (
                <div className="p-5">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Sync your Box Review Workspace
                  </p>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Sign in with Google One Tap or the button below. Your notes, contacts, folders,
                    and workspace preferences sync automatically.
                  </p>
                  <div className="mt-4">
                    <GoogleSignInButton onClick={onSignIn} className="!w-full" />
                  </div>
                </div>
              )}
            </div>

            {/* Trending Now Widget */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100 mb-3.5">
                <TrendingUp className="h-4 w-4 text-[#6001D2] dark:text-purple-300" />
                <span>Trending Now</span>
              </div>
              <ol className="space-y-2.5">
                {TRENDING_TOPICS.map((topic, index) => (
                  <li key={topic}>
                    <button
                      type="button"
                      onClick={() => setSearchInput(topic.split(' ')[0])}
                      className="w-full text-left flex items-center gap-3 text-sm hover:text-[#6001D2] dark:hover:text-purple-300 transition-colors"
                    >
                      <span className="w-5 text-xs font-mono tabular-nums font-bold text-[#6001D2] dark:text-purple-300">
                        0{index + 1}
                      </span>
                      <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                        {topic}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          </aside>
        </div>
      </div>

      {/* Article Reader Modal */}
      {activeArticle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden shadow-2xl max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <span className="font-semibold text-[#6001D2] dark:text-purple-300">
                  {activeArticle.source}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" /> {activeArticle.publishedAt}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveArticle(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close article"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-y-auto p-6 space-y-4">
              {activeArticle.imageUrl && (
                <div className="aspect-video rounded-lg overflow-hidden">
                  <ArticleImage
                    src={activeArticle.imageUrl}
                    alt={activeArticle.title}
                    className="w-full h-full"
                  />
                </div>
              )}
              <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 leading-snug">
                {activeArticle.title}
              </h2>
              <p className="text-base text-slate-700 dark:text-slate-300 leading-relaxed">
                {activeArticle.summary}
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Reporting across Box Review editorial desks tracks how teams and households adopt
                clear organization, financial visibility, and structured cloud workspaces without
                adding operational complexity.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Portal Footer with Public Legal Links */}
      <footer className="mt-10 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="mx-auto max-w-[1360px] px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div>
            Box Review · <span className="font-medium text-slate-700 dark:text-slate-300">asmedia.cyou</span>
          </div>
          <div className="flex items-center gap-3">
            <a
              href="/privacy.html"
              onClick={(e) => {
                e.preventDefault();
                onOpenLegal('privacy');
              }}
              className="font-medium text-[#6001D2] dark:text-purple-300 hover:underline"
            >
              Privacy Policy
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="/terms.html"
              onClick={(e) => {
                e.preventDefault();
                onOpenLegal('terms');
              }}
              className="font-medium text-[#6001D2] dark:text-purple-300 hover:underline"
            >
              Terms of Service
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
