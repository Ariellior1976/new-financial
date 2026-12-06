import React, { useCallback, useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { Activity, TrendingUp, Zap, Server, Globe, MessageSquare, Send, X, BarChart2, Activity as ActivityIcon, LineChart as LineChartIcon, Sun, Moon, Play, Pause, Info, UserRound, BookOpen, CloudOff, Wallet, GraduationCap, Bell, Landmark } from 'lucide-react';
import './index.css';
import Onboarding from './onboarding/Onboarding';
import GlossaryProvider from './glossary/GlossaryProvider';
import { useGlossary } from './glossary/context';
import Term from './glossary/Term';
import AutoTerms from './glossary/AutoTerms';
import { loadProfile, profileText, SKIP_KEY, type StoredProfile } from './onboarding/questions';
import DataStamp from './data/DataStamp';
import './data/data.css';
import PriceChartModal from './data/PriceChartModal';
import SecurityCard from './data/SecurityCard';
import SecuritySearch from './data/SecuritySearch';
import { useEscapeClose } from './data/useEscapeClose';
import PortfolioView from './portfolio/PortfolioView';
import TradeDialog, { type TradeRequest } from './portfolio/TradeDialog';
import './portfolio/portfolio.css';
import LearningPath from './learn/LearningPath';
import { lessons, type TryAction } from './learn/lessons';
import { doneCount, isDone, useProgress } from './learn/progress';
import './learn/learn.css';
import RealMoneyGuide from './guide/RealMoneyGuide';
import AlertsPanel, { type AlertPrefill } from './alerts/AlertsPanel';
import AlertToast from './alerts/AlertToast';
import { useAlerts } from './alerts/store';
import { useAlertChecker } from './alerts/useAlertChecker';
import { useTelegramSync } from './alerts/telegram';
import { useAccountSync } from './account/sync';
import './alerts/alerts.css';
import { fmtNum, fmtPct, fmtPrice, noData, tone, trendLabels, vixLabels } from './data/format';
import { hasItems, isObj, type CompanyProfile, type MarketOverview, type ScreenerResponse, type ScreenerItem, type WatchlistResponse } from './data/types';

interface SectorStock {
  symbol: string;
  name: string;
  change: string;
  as_of?: string;
}

interface DeepDiveSector {
  sector: string;
  analysis: string | null;
  stocks: SectorStock[];
}

interface PodcastEdition {
  id: string;
  date: string;
  timestamp: number;
  title: string;
  script: string;
  mp3_url: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'ai';
  content: string;
}

const translations = {
  he: {
    title: "חמ״ל אלפא",
    tracking: "עוקב אחרי",
    targets: "מניות",
    analyzing: "טוען נתונים...",
    noBreakouts: "לא הצלחנו לקבל נתונים מ-Yahoo Finance כרגע.",
    marketWeak: "אפשר לנסות שוב בעוד כמה דקות. אנחנו לא מציגים מספרים שלא הגיעו ממקור אמיתי.",
    epsGrowth: "צמיחת רווח (Q)",
    roe: "ROE",
    rps: "RPS",
    aiSummary: "ניתוח AI",
    langToggle: "EN",
    askAi: "שאלה, מושג או סימול מניה...",
    chatTitle: "עוזר AI",
    overview: "מבט שוק",
    sentiment: "סנטימנט סוחרים",
    sectors: "סקטורים בארה״ב היום",
    ta100: "מניות מתל אביב במעקב",
    viewChart: "היסטוריית מניה",
    close: "סגור",
    price: "מחיר",
    event: "אירוע מרכזי",
    podcastTitle: "הדופק של השוק",
    nextBroadcast: "השידור הבא בעוד:",
    archive: "ארכיון מהדורות (48 שעות)"
  },
  en: {
    title: "ALPHA TERMINAL",
    tracking: "Tracking",
    targets: "stocks",
    analyzing: "Loading data...",
    noBreakouts: "Could not get data from Yahoo Finance right now.",
    marketWeak: "Try again in a few minutes. We do not show numbers that did not come from a real source.",
    epsGrowth: "EPS (Qtr)",
    roe: "ROE",
    rps: "RPS",
    aiSummary: "AI Analysis",
    langToggle: "HE",
    askAi: "A question, a term or a ticker...",
    chatTitle: "AI helper",
    overview: "Market Overview",
    sentiment: "Trader Sentiment",
    sectors: "US sectors today",
    ta100: "Tel Aviv watchlist",
    viewChart: "Stock History",
    close: "Close",
    price: "Price",
    event: "Key Event",
    podcastTitle: "The Pulse of the Market",
    nextBroadcast: "Next broadcast in:",
    archive: "Edition Archive (48 Hours)"
  }
};

const BackgroundSlideshow = () => {
  const [currentBg, setCurrentBg] = useState(0);
  const backgrounds = ['/bg1.png', '/bg2.png', '/bg3.png'];

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentBg(prev => (prev + 1) % backgrounds.length);
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="bg-slideshow">
      {backgrounds.map((bg, idx) => (
        <div 
          key={bg} 
          className={`bg-image ${idx === currentBg ? 'active' : ''}`}
          style={{ backgroundImage: `url(${bg})` }}
        />
      ))}
      <div className="terminal-overlay" />
    </div>
  );
};

function Dashboard({ lang, setLang }: { lang: 'he' | 'en'; setLang: React.Dispatch<React.SetStateAction<'he' | 'en'>> }) {
  const glossary = useGlossary();
  const [screener, setScreener] = useState<ScreenerResponse | null>(null);
  const [overview, setOverview] = useState<MarketOverview | null>(null);
  const [watchlist, setWatchlist] = useState<WatchlistResponse | null>(null);
  const [sectorsLoaded, setSectorsLoaded] = useState(false);
  const results = screener?.items ?? [];
  const [deepDiveSectors, setDeepDiveSectors] = useState<DeepDiveSector[]>([]);
  const [podcasts, setPodcasts] = useState<PodcastEdition[]>([]);
  const [activePodcast, setActivePodcast] = useState<PodcastEdition | null>(null);
  const [countdown, setCountdown] = useState("");
  const [loading, setLoading] = useState(true);
  const [universeCount, setUniverseCount] = useState(0);

  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Price history modal
  const [chartTicker, setChartTicker] = useState<string | null>(null);

  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  // Investor onboarding questionnaire: shown on first visit, reopenable from the top bar
  const [investorProfile, setInvestorProfile] = useState<StoredProfile | null>(() => loadProfile());
  const [onboardingOpen, setOnboardingOpen] = useState<boolean>(
    () => !loadProfile() && !localStorage.getItem(SKIP_KEY)
  );
  // Security card (stock or fund page)
  const [cardTicker, setCardTicker] = useState<string | null>(null);
  // Virtual portfolio and its trade dialog
  const [portfolioOpen, setPortfolioOpen] = useState(false);
  const [tradeReq, setTradeReq] = useState<TradeRequest | null>(null);
  // Alerts: checked every few minutes while the page is open
  const [alertsOpen, setAlertsOpen] = useState<false | { prefill: AlertPrefill | null }>(false);
  const alertsState = useAlerts();
  const unreadAlerts = alertsState.inbox.filter(f => !f.read).length;
  const alertChecker = useAlertChecker(lang);
  useTelegramSync(lang);
  useAccountSync(lang);
  // Learning path
  const [learnOpen, setLearnOpen] = useState<false | { lesson: string | null }>(false);
  // Real-money guide: costs calculator, account types, tax
  const [guideOpen, setGuideOpen] = useState(false);
  const learning = useProgress();
  const learnDone = doneCount(learning);
  const learnNext = lessons.find(l => !isDone(learning, l.id));

  // Audio Player State
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const savedTheme = localStorage.getItem('alpha-theme') as 'dark' | 'light' | null;
    const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const initialTheme = savedTheme || (systemPrefersDark ? 'dark' : 'light');
    setTheme(initialTheme);
    document.documentElement.setAttribute('data-theme', initialTheme);
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    localStorage.setItem('alpha-theme', nextTheme);
    document.documentElement.setAttribute('data-theme', nextTheme);
  };

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play().catch(err => console.error("Audio play error:", err));
    }
    setIsPlaying(!isPlaying);
  };

  const handleSpeedToggle = () => {
    if (!audioRef.current) return;
    const rates = [1, 1.5, 2];
    const nextIndex = (rates.indexOf(playbackRate) + 1) % rates.length;
    const nextRate = rates[nextIndex];
    setPlaybackRate(nextRate);
    audioRef.current.playbackRate = nextRate;
  };

  const formatTime = (time: number) => {
    if (isNaN(time)) return "00:00";
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration);
      audioRef.current.playbackRate = playbackRate;
    }
  };

  const handleAudioEnded = () => {
    setIsPlaying(false);
  };

  const loadPodcast = (podcast: PodcastEdition) => {
    setActivePodcast(podcast);
    setIsPlaying(false);
    if (audioRef.current) {
      audioRef.current.src = podcast.mp3_url;
      audioRef.current.load();
      setTimeout(() => {
        audioRef.current?.play()
          .then(() => setIsPlaying(true))
          .catch(err => console.error("Audio play error:", err));
      }, 100);
    }
  };

  const handleProgressBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!audioRef.current || duration === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const width = rect.width;
    const percentage = clickX / width;
    const newTime = percentage * duration;
    audioRef.current.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const getBearCase = (ticker: string) => {
    const bearCases: Record<string, string> = {
      "PLTR": lang === 'he' 
        ? "הערכת שווי גבוהה במיוחד ביחס למכירות (High P/S multiple), תלות רבה בחוזים ממשלתיים שעשויים להצטמצם, וקושי בחדירה לשוק הארגוני האזרחי מול ענקיות הענן הוותיקות." 
        : "Extremely high valuation multiple (P/S), heavy reliance on government contracts which may face budgetary headwinds, and friction in commercial scaling against legacy SaaS players.",
      "NVDA": lang === 'he' 
        ? "תחרות גוברת מצד מעבדי AI עצמאיים של גוגל (TPU) ואמזון (Trainium), מחזוריות של שוק השבבים, ורמת ציפיות היסטורית שאינה משאירה מקום לטעויות בדוחות הבאים." 
        : "Growing internal silicon threats from cloud hyperscalers (Google TPU, Amazon Trainium), cyclical nature of semiconductors, and priced-for-perfection valuation with no margin for error.",
      "ESLT.TA": lang === 'he' 
        ? "שחיקת רווחיות תפעולית עקב עליית עלויות שכר חריגה בישראל, פגיעה במוניטין בשווקים אירופאיים מסוימים עקב רגישות פוליטית, ותלות תקציבית במשרד הביטחון." 
        : "Operational margin contraction due to high domestic wage inflation, potential geopolitical pushback in European markets, and heavy dependency on Israeli Defense Ministry budgets.",
      "RTX": lang === 'he' 
        ? "עלויות קרקוע מנועי GTF של חטיבת פראט אנד ויטני שמובילות להפרשות כבדות, וקצב צמיחה מתון בהשוואה לסקטור הטכנולוגי." 
        : "Long-term liability overhang from Pratt & Whitney GTF engine recalls leading to heavy cash outflows, and structural lag in commercial aviation relative to tech growth.",
      "NXSN.TA": lang === 'he' 
        ? "סיכון ריכוזיות לקוחות גבוה (תלות במספר קטן של אינטגרטורים), תחרות גוברת מצד רכיבי הרכבה זולים מסין, ורגולציה מחמירה על ייצוא טכנולוגיות כטב\"מים." 
        : "Significant customer concentration risk (dependency on key defense aggregators), rising cheap component competition from Chinese manufacturers, and tight regulatory export controls."
    };
    return bearCases[ticker] ?? null;
  };

  const t = translations[lang];

  useEffect(() => {
    // Each request is independent: one failing endpoint must not blank the whole screen,
    // and a non-JSON answer (e.g. the dev server's index.html) is treated as "no data".
    const fetchData = async () => {
      const [uni, scr, ov, ta, sec, pod] = await Promise.allSettled([
        axios.get('/api/universe'),
        axios.get('/api/screener-results'),
        axios.get('/api/market-overview'),
        axios.get('/api/ta100'),
        axios.get('/api/sectors/deep-dive'),
        axios.get('/api/podcasts'),
      ]);
      const data = (r: PromiseSettledResult<{ data: unknown }>) => (r.status === 'fulfilled' ? r.value.data : null);

      const u = data(uni);
      if (isObj(u) && typeof u.count === 'number') setUniverseCount(u.count);
      const sr = data(scr);
      if (hasItems<ScreenerItem>(sr)) setScreener(sr as ScreenerResponse);
      const o = data(ov);
      if (hasItems(o) && isObj(o) && Array.isArray(o.sectors)) setOverview(o as unknown as MarketOverview);
      const w = data(ta);
      if (hasItems(w)) setWatchlist(w as WatchlistResponse);
      const sd = data(sec);
      if (Array.isArray(sd)) setDeepDiveSectors(sd as DeepDiveSector[]);
      setSectorsLoaded(true);
      const pd = data(pod);
      if (Array.isArray(pd)) {
        setPodcasts(pd as PodcastEdition[]);
        if (pd.length > 0) setActivePodcast(pd[0] as PodcastEdition);
      }
      setLoading(false);
    };
    fetchData();

    // Countdown Timer Logic
    const timer = setInterval(() => {
      const now = new Date();
      let target = new Date();
      if (now.getHours() < 12) {
        target.setHours(12, 0, 0, 0);
      } else if (now.getHours() < 22) {
        target.setHours(22, 0, 0, 0);
      } else {
        target.setDate(target.getDate() + 1);
        target.setHours(12, 0, 0, 0);
      }
      
      const diff = target.getTime() - now.getTime();
      const h = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const s = Math.floor((diff % (1000 * 60)) / 1000);
      setCountdown(`${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`);
    }, 1000);
    return () => clearInterval(timer);
  }, [lang]);

  useEffect(() => {
    if (isChatOpen && chatMessages.length === 0) {
      const initialMsg = lang === 'he'
        ? "אפשר לכתוב סימול מניה (למשל NVDA או ESLT.TA), מושג שלא ברור, או כל שאלה על השקעות.\nאני מסביר במילים פשוטות, ולא ממליץ מה לקנות או למכור."
        : "Type a stock ticker (e.g. NVDA or ESLT.TA), a term you do not understand, or any investing question.\nI explain in plain words; I do not recommend what to buy or sell.";
      setChatMessages([{ id: 'init', role: 'ai', content: initialMsg }]);
    }
  }, [isChatOpen, lang, chatMessages.length]);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, isTyping]);

  const toggleLang = () => setLang(prev => prev === 'he' ? 'en' : 'he');

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;

    const newUserMsg: ChatMessage = { id: Date.now().toString(), role: 'user', content: inputValue };
    const updatedMessages = [...chatMessages, newUserMsg];
    setChatMessages(updatedMessages);
    setInputValue('');
    setIsTyping(true);

    // Map messages to the history format expected by the API
    const historyPayload = chatMessages.map(msg => ({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [msg.content]
    }));

    try {
      const res = await axios.post('/api/chat', { 
        message: newUserMsg.content, 
        history: historyPayload, 
        language: lang 
      });
      setTimeout(() => {
        setIsTyping(false);
        setChatMessages(prev => [...prev, { id: (Date.now() + 1).toString(), role: 'ai', content: res.data.reply }]);
      }, 500);
    } catch (err) {
      setIsTyping(false);
      setChatMessages(prev => [...prev, { id: (Date.now() + 1).toString(), role: 'ai', content: 'Network Error.' }]);
    }
  };

  const [selectedProfile, setSelectedProfile] = useState<CompanyProfile | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const profileOverlayRef = useRef<HTMLDivElement>(null);
  const closeProfile = useCallback(() => setProfileModalOpen(false), []);
  useEscapeClose(profileOverlayRef, closeProfile, profileModalOpen);

  const openChartModal = (ticker: string) => setChartTicker(ticker);
  const closeCard = useCallback(() => setCardTicker(null), []);
  const closePortfolio = useCallback(() => setPortfolioOpen(false), []);
  const closeTrade = useCallback(() => setTradeReq(null), []);
  const closeLearn = useCallback(() => setLearnOpen(false), []);
  const closeAlerts = useCallback(() => setAlertsOpen(false), []);
  const onLearnTry = (a: TryAction) => {
    if (a.kind === 'card') setCardTicker(a.symbol);
    else if (a.kind === 'portfolio') setPortfolioOpen(true);
    else if (a.kind === 'glossary') glossary.openPanel(a.termId);
    else if (a.kind === 'guide') setGuideOpen(true);
    else {
      // The questionnaire is a full-screen flow of its own.
      setLearnOpen(false);
      setOnboardingOpen(true);
    }
  };

  const openProfileModal = async (ticker: string) => {
    setSelectedProfile(null);
    setProfileModalOpen(true);
    setProfileLoading(true);
    try {
      const res = await axios.get(`/api/thesis/${encodeURIComponent(ticker)}`);
      setSelectedProfile(isObj(res.data) ? (res.data as unknown as CompanyProfile) : { Ticker: ticker, unavailable: true });
    } catch {
      setSelectedProfile({ Ticker: ticker, unavailable: true });
    } finally {
      setProfileLoading(false);
    }
  };

  const overviewItems = overview?.items ?? [];
  const termFor: Record<string, string> = { sp500: 'sp500', nasdaq: 'nasdaq', ta35: 'tase-indices', ta125: 'tase-indices', vix: 'vix' };

  return (
    <div className={`app-container ${lang === 'he' ? 'rtl' : 'ltr'}`} dir={lang === 'he' ? 'rtl' : 'ltr'}>
      <BackgroundSlideshow />
      
      {/* Premium Top Action Bar */}
      <div className="top-actions">
        <button className="theme-toggle-btn" onClick={toggleTheme} title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}>
          {theme === 'dark' ? <Sun size={16} className="sun-icon" /> : <Moon size={16} className="moon-icon" />}
        </button>
        <button className="lang-btn-modern" onClick={toggleLang}>
          <Globe size={16} /> <span>{t.langToggle}</span>
        </button>
        <button className="glossary-btn-modern" onClick={() => glossary.openPanel()} aria-label={lang === 'he' ? 'מילון מושגים' : 'Glossary'}>
          <BookOpen size={16} />
          <span className="top-btn-label">{lang === 'he' ? 'מילון מושגים' : 'Glossary'}</span>
        </button>
        <button className="alerts-btn-modern" onClick={() => setAlertsOpen({ prefill: null })}
          aria-label={lang === 'he' ? `התראות${unreadAlerts ? `, ${unreadAlerts} חדשות` : ''}` : `Alerts${unreadAlerts ? `, ${unreadAlerts} new` : ''}`}>
          <Bell size={16} />
          <span className="top-btn-label">{lang === 'he' ? 'התראות' : 'Alerts'}</span>
          {unreadAlerts > 0 && <span className="alerts-badge" aria-hidden="true">{unreadAlerts}</span>}
        </button>
        <button className="learn-btn-modern" onClick={() => setLearnOpen({ lesson: null })} aria-label={lang === 'he' ? 'מסלול למידה' : 'Learning path'}>
          <GraduationCap size={16} />
          <span className="top-btn-label">{lang === 'he' ? 'מסלול למידה' : 'Learning path'}</span>
        </button>
        <button className="guide-btn-modern" onClick={() => setGuideOpen(true)} aria-label={lang === 'he' ? 'מעבר לכסף אמיתי' : 'Moving to real money'}>
          <Landmark size={16} />
          <span className="top-btn-label">{lang === 'he' ? 'כסף אמיתי' : 'Real money'}</span>
        </button>
        <button className="portfolio-btn-modern" onClick={() => setPortfolioOpen(true)} aria-label={lang === 'he' ? 'התיק הווירטואלי' : 'Virtual portfolio'}>
          <Wallet size={16} />
          <span className="top-btn-label">{lang === 'he' ? 'התיק הווירטואלי' : 'Virtual portfolio'}</span>
        </button>
        <button className="profile-btn-modern" onClick={() => setOnboardingOpen(true)}>
          <UserRound size={16} />
          <span className="top-btn-label">
            {investorProfile
              ? `${lang === 'he' ? 'הפרופיל שלי' : 'My profile'}: ${profileText[investorProfile.profile].name[lang]}`
              : lang === 'he' ? 'שאלון היכרות' : 'Get started'}
          </span>
        </button>
      </div>

      {onboardingOpen && (
        <Onboarding
          lang={lang}
          onToggleLang={toggleLang}
          existing={investorProfile}
          onDone={profile => {
            if (profile) setInvestorProfile(profile);
            setOnboardingOpen(false);
          }}
        />
      )}

      {/* Top Ticker Tape: real index data only; hidden when there is none */}
      {overviewItems.length > 0 && (
        <div className="ticker-tape-container" aria-hidden="true">
          <div className="ticker-content">
            {[...overviewItems, ...overviewItems, ...overviewItems].map((item, idx) => (
              <div key={idx} className={`ticker-item ${tone(item.change_pct)}`}>
                <span>{item[lang]}</span>
                <span>{fmtPct(item.change_pct, lang, 2)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="dashboard-grid">
        
        {/* Left Sidebar (Overview) */}
        <div className="glass-panel sidebar">
          <h1 className="title-3d">{t.title}</h1>
          <div style={{ color: 'var(--text-muted)', marginBottom: '2rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Server size={16} /> {t.tracking} {universeCount > 0 ? universeCount : '...'} {t.targets}
          </div>

          <h3 className="sidebar-title"><ActivityIcon size={16} style={{display:'inline', marginRight:'8px'}}/> {t.overview}</h3>
          <div className="sidebar-list">
            {overviewItems.length === 0 && !loading && (
              <div className="empty-note small"><CloudOff size={14} /> {lang === 'he' ? 'נתוני השוק לא זמינים כרגע' : 'Market data unavailable right now'}</div>
            )}
            {overviewItems.map(item => (
              <div key={item.id} className="sidebar-item">
                <span className="sidebar-item-label">
                  {termFor[item.id] ? <Term id={termFor[item.id]}>{item[lang]}</Term> : item[lang]}
                </span>
                <span className="sidebar-item-value-stack">
                  <span className="sidebar-item-num">
                    {item.kind === 'fx' ? fmtNum(item.last, lang, 3) : fmtNum(item.last, lang, item.kind === 'vix' ? 1 : 0)}
                  </span>
                  {item.kind === 'vix' && item.level ? (
                    <span className={`sidebar-item-value vix-${item.level}`}>{vixLabels[item.level][lang]}</span>
                  ) : (
                    <span className={`sidebar-item-value ${tone(item.change_pct)}`}>{fmtPct(item.change_pct, lang, 2)}</span>
                  )}
                </span>
              </div>
            ))}
          </div>
          <DataStamp lang={lang} source={overview?.source} fetchedAt={overview?.fetched_at} asOf={overviewItems[0]?.as_of} />

          <h3 className="sidebar-title" style={{marginTop: '2rem'}}><TrendingUp size={16} style={{display:'inline', marginRight:'8px'}}/> <AutoTerms text={t.ta100} /></h3>
          <div className="sidebar-list" style={{flex: 1, overflowY: 'auto'}}>
            {watchlist && watchlist.items.length === 0 && (
              <div className="empty-note small"><CloudOff size={14} /> {lang === 'he' ? 'אין נתונים כרגע' : 'No data right now'}</div>
            )}
            {watchlist?.items.map(stock => (
              <button key={stock.Ticker} type="button" className="watch-item" onClick={() => setCardTicker(stock.Ticker)}>
                <div className="watch-item-row">
                  <strong>{stock.Name}</strong>
                  <span className={`watch-change ${tone(stock.Change_1M)}`}>{fmtPct(stock.Change_1M, lang)}</span>
                </div>
                <div className="watch-item-row muted">
                  <span>{stock.Ticker}</span>
                  <span>{fmtPrice(stock.Price, stock.Currency, lang)}</span>
                </div>
                <div className="watch-item-note">{lang === 'he' ? 'שינוי בחודש האחרון' : 'Change over the last month'}</div>
              </button>
            ))}
          </div>
          <DataStamp lang={lang} source={watchlist?.source} fetchedAt={watchlist?.fetched_at} asOf={watchlist?.items[0]?.As_Of} />
        </div>

        {/* Main Center Feed */}
        <div className="glass-panel main-feed">
          {learnNext && (
            <button type="button" className="learn-banner" onClick={() => setLearnOpen({ lesson: learnDone > 0 ? learnNext.id : null })}>
              <GraduationCap size={22} aria-hidden="true" />
              <span className="learn-banner-text">
                <strong>
                  {learnDone === 0
                    ? lang === 'he' ? `חדשים בהשקעות? מסלול למידה של ${lessons.length} שיעורים קצרים` : `New to investing? A path of ${lessons.length} short lessons`
                    : lang === 'he' ? `להמשיך ללמוד: ${learnNext.title.he}` : `Continue: ${learnNext.title.en}`}
                </strong>
                <small>{lang === 'he' ? `${learnDone} מתוך ${lessons.length} הושלמו` : `${learnDone} of ${lessons.length} done`}</small>
              </span>
              <span className="learn-progress-bar" aria-hidden="true"><span style={{ width: `${(learnDone / lessons.length) * 100}%` }} /></span>
            </button>
          )}
          <SecuritySearch lang={lang} onSelect={setCardTicker} />

          {/* Collapsible Transcript & Podcast Card */}
          {podcasts.length > 0 && (
            <div className="podcast-transcript-card">
              <div className="podcast-card-header-flex">
                <div className="podcast-live-indicator">
                  <div className="pulsing-live"></div>
                  <span className="podcast-card-title">
                    <Globe size={14} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} /> 
                    {lang === 'he' ? 'הדופק של השוק - מהדורה קולית' : 'The Market Pulse - Audio Edition'}
                  </span>
                </div>
                <span className="countdown-small">{t.nextBroadcast} <strong>{countdown}</strong></span>
              </div>
              
              <div className="podcast-card-body">
                <div className="active-podcast-meta">
                  <span className="active-podcast-title">{activePodcast?.title || podcasts[0].title}</span>
                  <span className="active-podcast-date">{activePodcast?.date || podcasts[0].date}</span>
                </div>
                
                <details className="podcast-script-details" open>
                  <summary className="script-summary-btn">
                    <span>{lang === 'he' ? 'תמלול השידור הכלכלי' : 'View Broadcast Transcript'}</span>
                    <span className="arrow-down">▾</span>
                  </summary>
                  <div className="podcast-script-text">
                    <AutoTerms text={activePodcast?.script || podcasts[0].script} />
                  </div>
                </details>

                <details className="podcast-archive-details">
                  <summary className="archive-summary-btn">
                    <span>{t.archive}</span>
                    <span className="arrow-down">▾</span>
                  </summary>
                  <div className="archive-list-container">
                    {podcasts.map(p => (
                      <div key={p.id} className={`archive-podcast-item ${activePodcast?.id === p.id ? 'active' : ''}`} onClick={() => loadPodcast(p)}>
                        <div className="archive-item-info">
                          <span className="archive-item-title">{p.title}</span>
                          <span className="archive-item-date">{p.date}</span>
                        </div>
                        <button className="archive-play-btn" onClick={(e) => { e.stopPropagation(); loadPodcast(p); }}>
                          {activePodcast?.id === p.id && isPlaying ? <Pause size={14} /> : <Play size={14} />}
                        </button>
                      </div>
                    ))}
                  </div>
                </details>
              </div>
            </div>
          )}

          {loading ? (
            <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-muted)' }}>
              <Activity size={48} className="spinner" />
              <h2>{t.analyzing}</h2>
            </div>
          ) : (
            <>
              {results.length === 0 ? (
                <div className="empty-state">
                  <CloudOff size={36} aria-hidden="true" />
                  <h3>{t.noBreakouts}</h3>
                  <p>{t.marketWeak}</p>
                </div>
              ) : (
                results.map((stock) => (
                  <div
                    key={stock.Ticker}
                    className="stock-card clickable-card"
                    onClick={() => setCardTicker(stock.Ticker)}
                  >
                    <div className="stock-card-header">
                      <div className="stock-card-title">
                        <h2 className="stock-card-ticker">{stock.Ticker}</h2>
                        <span className="stock-card-name">{stock.Name} · {fmtPrice(stock.Price, stock.Currency, lang)}</span>
                      </div>
                      <div style={{display:'flex', gap:'1rem', alignItems:'center'}}>
                        <button className="chart-btn" onClick={(e) => { e.stopPropagation(); openChartModal(stock.Ticker); }}>
                          <LineChartIcon size={16} /> {t.viewChart}
                        </button>
                        <div className={`alert-badge trend-${stock.Trend_Code}`}>{trendLabels[stock.Trend_Code]?.[lang] ?? stock.Alert}</div>
                      </div>
                    </div>

                    <div className="metrics-grid">
                      <div className="metric-box">
                        <span className="metric-label"><Term id="rps">{lang === 'he' ? 'מול המדד (6 ח׳)' : 'vs. index (6 mo)'}</Term></span>
                        <span className={`metric-value ${tone(stock.Relative_6M)}`}>{fmtPct(stock.Relative_6M, lang)}</span>
                      </div>
                      <div className="metric-box">
                        <span className="metric-label"><Term id="eps-growth">{t.epsGrowth}</Term></span>
                        <span className={`metric-value ${tone(stock.EPS_Growth_Qtr)}`}>{fmtPct(stock.EPS_Growth_Qtr, lang, 0)}</span>
                      </div>
                      <div className="metric-box">
                        <span className="metric-label"><Term id="roe">{t.roe}</Term></span>
                        <span className="metric-value">{stock.ROE === null ? noData(lang) : `${stock.ROE.toFixed(1)}%`}</span>
                      </div>
                    </div>

                    <div className="ai-summaries-container">
                      {stock.Simple_Explanation && (
                        <div className="ai-summary simple">
                          <h4><Zap size={16} style={{display:'inline'}}/> {lang === 'he' ? 'בשפה פשוטה' : 'In plain words'}</h4>
                          <p><AutoTerms text={stock.Simple_Explanation} /></p>
                        </div>
                      )}
                      {stock.AI_Summary && (
                        <div className="ai-summary pro">
                          <h4><TrendingUp size={16} style={{display:'inline'}}/> {t.aiSummary}</h4>
                          <p><AutoTerms text={stock.AI_Summary} /></p>
                        </div>
                      )}
                    </div>

                    <div className="card-click-prompt">
                      <span>{lang === 'he' ? 'לחצו לכרטיס המלא: ביצוע מול המדד, תנודתיות, מכפיל, חוב ודיבידנד ➔' : 'Open the full card: vs. index, volatility, P/E, debt and dividend ➔'}</span>
                      <Info size={12} />
                    </div>
                  </div>
                ))
              )}
              {results.length > 0 && (
                <DataStamp
                  lang={lang}
                  source={screener?.source}
                  fetchedAt={screener?.fetched_at}
                  asOf={results[0]?.As_Of}
                  note={screener?.ai_available ? (lang === 'he' ? 'הטקסטים נכתבו על ידי AI על סמך המספרים בכרטיס' : 'Texts written by AI from the numbers on the card') : undefined}
                />
              )}
            </>
          )}
        </div>

        {/* Right Sidebar (Analytics) */}
        <div className="glass-panel sidebar">
          <h3 className="sidebar-title"><BarChart2 size={16} style={{display:'inline', marginRight:'8px'}}/> <AutoTerms text={t.sectors} /></h3>
          <div className="sidebar-list">
            {(overview?.sectors ?? []).length === 0 && !loading && (
              <div className="empty-note small"><CloudOff size={14} /> {lang === 'he' ? 'אין נתונים כרגע' : 'No data right now'}</div>
            )}
            {overview?.sectors.map(sec => (
              <div key={sec.symbol} className="sidebar-item">
                <span className="sidebar-item-label">{sec[lang]}</span>
                <span className={`sidebar-item-value ${tone(sec.change_pct)}`}>{fmtPct(sec.change_pct, lang, 2)}</span>
              </div>
            ))}
          </div>
          <DataStamp
            lang={lang}
            source={overview?.source}
            asOf={overview?.sectors[0]?.as_of}
            note={lang === 'he' ? 'לפי קרנות סל סקטוריאליות (XLK, XLV, ITA, XLE, XLF)' : 'Based on sector ETFs (XLK, XLV, ITA, XLE, XLF)'}
          />

          <h3 className="sidebar-title" style={{marginTop: '2rem'}}><BarChart2 size={16} style={{display:'inline', marginRight:'8px'}}/> {lang === 'he' ? 'סקטורים לעומק' : 'Sector deep dive'}</h3>
          <div className="sidebar-list">
            {deepDiveSectors.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                {sectorsLoaded ? (lang === 'he' ? 'אין נתונים כרגע' : 'No data right now') : (lang === 'he' ? 'טוען...' : 'Loading...')}
              </div>
            ) : (
              deepDiveSectors.map((s, i) => (
                <details key={i} className="deep-dive-item">
                  <summary className="deep-dive-summary">
                    <span className="sidebar-item-label" style={{fontWeight: 'bold', color: 'var(--accent)'}}>{s.sector}</span>
                    <span className="expand-icon">▾</span>
                  </summary>
                  <div className="deep-dive-content">
                    {s.analysis && <p style={{marginBottom: '0.8rem'}}><AutoTerms text={s.analysis} /></p>}
                    {s.stocks && s.stocks.length > 0 && (
                      <div className="deep-dive-stocks">
                        {s.stocks.map(st => (
                          <div 
                            key={st.symbol} 
                            className="deep-dive-stock-row clickable-row"
                            onClick={() => setCardTicker(st.symbol)}
                            title={lang === 'he' ? 'לחצו לכרטיס המניה' : 'Open the stock card'}
                          >
                            <span className="stock-sym">{st.symbol.replace('.TA', '')}</span>
                            <span className="stock-name">{st.name}</span>
                            <span className={`stock-change ${st.change.startsWith('-') ? 'down' : 'up'}`}>{st.change}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </details>
              ))
            )}
          </div>
        </div>

      </div>

      {/* Chat UI */}
      <div className={`chat-widget ${isChatOpen ? 'open' : ''}`}>
        {!isChatOpen ? (
          <button className="chat-toggle-btn" onClick={() => setIsChatOpen(true)}>
            <MessageSquare size={24} />
          </button>
        ) : (
          <div className="chat-window">
            <div className="chat-header">
              <h3><Activity size={18} /> {t.chatTitle}</h3>
              <button className="close-btn" onClick={() => setIsChatOpen(false)}><X size={20} /></button>
            </div>
            <div className="chat-messages">
              {chatMessages.length === 0 && (
                <div className="chat-empty">
                  <MessageSquare size={32} style={{marginBottom:'1rem'}}/>
                  <p>{t.askAi}</p>
                </div>
              )}
              {chatMessages.map(msg => (
                <div key={msg.id} className={`chat-message ${msg.role}`}>
                  <div className="message-content">{msg.role === 'ai' ? <AutoTerms text={msg.content} /> : msg.content}</div>
                </div>
              ))}
              {isTyping && (
                <div className="chat-message ai typing">
                  <div className="message-content">
                    <span className="dot"></span><span className="dot"></span><span className="dot"></span>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
            <form className="chat-input-area" onSubmit={handleSendMessage}>
              <input type="text" value={inputValue} onChange={e => setInputValue(e.target.value)} placeholder={t.askAi}/>
              <button type="submit" disabled={!inputValue.trim()}><Send size={18} /></button>
            </form>
          </div>
        )}
      </div>

      {/* Learning path (lowest, so cards and the portfolio opened from a lesson show on top) */}
      {learnOpen && <LearningPath lang={lang} onClose={closeLearn} onTry={onLearnTry} initialLesson={learnOpen.lesson} />}

      {/* Real-money guide (under the portfolio, so the portfolio opened from it shows on top) */}
      {guideOpen && <RealMoneyGuide lang={lang} onClose={() => setGuideOpen(false)} onOpenPortfolio={() => setPortfolioOpen(true)} />}

      {/* Virtual portfolio (under the card, so a card opened from it shows on top) */}
      {portfolioOpen && (
        <PortfolioView lang={lang} onClose={closePortfolio} onOpenCard={setCardTicker} onTrade={setTradeReq} />
      )}

      {/* Security card: opened from the feed, the watchlist, the sector rows and the search box */}
      {cardTicker && (
        <SecurityCard
          key={cardTicker}
          ticker={cardTicker}
          lang={lang}
          onClose={closeCard}
          onOpenChart={openChartModal}
          onOpenProfile={openProfileModal}
          extraRisk={getBearCase(cardTicker)}
          onTrade={setTradeReq}
          onAlert={p => setAlertsOpen({ prefill: p })}
        />
      )}

      {/* Price history modal (real data) */}
      {chartTicker && <PriceChartModal ticker={chartTicker} lang={lang} onClose={() => setChartTicker(null)} />}

      {/* Alerts panel, on top of a card it was opened from */}
      {alertsOpen && (
        <AlertsPanel
          lang={lang}
          prefill={alertsOpen.prefill}
          onClose={closeAlerts}
          onOpenCard={sym => { setAlertsOpen(false); setCardTicker(sym); }}
          onCheckNow={alertChecker.check}
          checking={alertChecker.checking}
        />
      )}
      <AlertToast items={alertChecker.latest} lang={lang} onOpen={() => { alertChecker.dismissLatest(); setAlertsOpen({ prefill: null }); }} onDismiss={alertChecker.dismissLatest} />

      {/* Virtual trade, on top of the card or the portfolio */}
      {tradeReq && <TradeDialog key={`${tradeReq.symbol}-${tradeReq.side}`} {...tradeReq} lang={lang} onClose={closeTrade} />}

      {/* Company profile modal (descriptive, AI-written) */}
      {profileModalOpen && (
        <div className="modal-overlay" ref={profileOverlayRef} onClick={closeProfile}>
          <div className="modal-content thesis-modal-content" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="modal-header">
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <h2 style={{ margin: 0, fontSize: '1.6rem', fontWeight: 900, color: 'var(--text-main)' }}>
                  {selectedProfile?.Name ? `${selectedProfile.Ticker} - ${selectedProfile.Name}` : selectedProfile?.Ticker ?? (lang === 'he' ? 'טוען...' : 'Loading...')}
                </h2>
                {selectedProfile?.Sector && (
                  <span style={{ fontSize: '0.85rem', color: 'var(--accent)', fontWeight: 'bold', marginTop: '0.2rem' }}>{selectedProfile.Sector}</span>
                )}
              </div>
              <button className="close-btn" onClick={() => setProfileModalOpen(false)} aria-label={t.close}><X size={24} /></button>
            </div>

            <div className="modal-body" style={{ padding: '1.5rem 2rem' }}>
              {profileLoading ? (
                <div className="chart-loading"><Activity size={48} className="spinner" /></div>
              ) : selectedProfile && !selectedProfile.unavailable ? (
                <div className="thesis-popup-body">
                  {([
                    ['WhatItDoes', lang === 'he' ? 'מה החברה עושה' : 'What the company does', <Server size={16} key="i" />],
                    ['Strengths', lang === 'he' ? 'יתרונות' : 'Strengths', <TrendingUp size={16} key="i" />],
                    ['Risks', lang === 'he' ? 'סיכונים' : 'Risks', <ActivityIcon size={16} key="i" />],
                  ] as const).map(([key, title, icon]) => (
                    <div key={key} className="thesis-popup-section">
                      <h4 className={`profile-section-title ${key === 'Risks' ? 'risk' : ''}`}>{icon} {title}</h4>
                      <p className="profile-section-text"><AutoTerms text={selectedProfile[key] ?? ''} /></p>
                    </div>
                  ))}
                  <p className="data-stamp">
                    {lang === 'he'
                      ? 'נכתב על ידי AI בלי נתונים עדכניים. זה תיאור כללי ולא המלצה, וכדאי לאמת מול הדוחות של החברה.'
                      : 'Written by AI without live data. A general description, not a recommendation; verify against the company\'s reports.'}
                  </p>
                </div>
              ) : (
                <p className="empty-note">
                  {lang === 'he' ? 'פרופיל החברה לא זמין כרגע. הוא נכתב על ידי AI, ושירות ה-AI לא מחובר או לא ענה.' : 'The company profile is not available right now. It is written by AI, and the AI service is not connected or did not respond.'}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Floating Custom Audio Player */}
      {podcasts.length > 0 && activePodcast && (
        <div className="floating-audio-player">
          <div className="player-container">
            <div className="player-left">
              <button className="player-play-btn" onClick={togglePlay} title={isPlaying ? 'Pause' : 'Play'}>
                {isPlaying ? <Pause size={18} /> : <Play size={18} fill="currentColor" />}
              </button>
              <div className="player-track-info">
                <span className="player-track-title">{activePodcast.title}</span>
                <span className="player-track-subtitle">{lang === 'he' ? 'הדופק של השוק' : 'The Market Pulse'}</span>
              </div>
            </div>

            {/* Waveform visualizer */}
            <div className="waveform-container" onClick={handleProgressBarClick} title={lang === 'he' ? 'לחץ לניווט בשמע' : 'Click to seek audio'}>
              <div className="progress-bar-overlay" style={{ width: `${(currentTime / duration) * 100}%` }}></div>
              <div className="wave-bars">
                {[12, 18, 10, 24, 16, 28, 20, 14, 26, 12, 8, 16, 22, 18, 14, 20, 24, 10, 16, 12, 28, 18].map((height, i) => {
                  const percentOfAudio = (i / 22) * 100;
                  const currentPercent = (currentTime / duration) * 100;
                  const isActive = currentPercent >= percentOfAudio;
                  return (
                    <div 
                      key={i} 
                      className={`wave-bar ${isActive ? 'wave-active' : ''} ${isPlaying ? 'wave-animated' : ''}`}
                      style={{ 
                        height: `${height}px`,
                        animationDelay: `${i * 50}ms`
                      }}
                    />
                  );
                })}
              </div>
            </div>

            <div className="player-right">
              <button className="speed-badge" onClick={handleSpeedToggle}>
                {playbackRate}x
              </button>
              <div className="time-indicator">
                <span>{formatTime(currentTime)}</span>
                <span className="time-divider">/</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>
          </div>
          {/* Audio element itself */}
          <audio 
            ref={audioRef}
            src={activePodcast.mp3_url}
            onTimeUpdate={handleTimeUpdate}
            onLoadedMetadata={handleLoadedMetadata}
            onEnded={handleAudioEnded}
          />
        </div>
      )}

    </div>
  );
}

function App() {
  const [lang, setLang] = useState<'he' | 'en'>('he');
  return (
    <GlossaryProvider lang={lang}>
      <Dashboard lang={lang} setLang={setLang} />
    </GlossaryProvider>
  );
}

export default App;
