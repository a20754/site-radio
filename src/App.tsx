import { useState } from 'react';
import { AdminLayout } from './components/admin/AdminLayout';
import { OfflineBanner } from './components/PWAInstallButton';
import { PublicPortal } from './components/PublicPortal';
import { useCmsStore } from './hooks/useCmsStore';

export default function App() {
  const { state, setState, syncRssFeeds, syncingRss, resetToDefaults } = useCmsStore();
  const [mode, setMode] = useState<'portal' | 'admin'>('portal');

  const handleAdClick = (adId: string) => {
    setState((prev) => ({
      ...prev,
      ads: prev.ads.map((a) => (a.id === adId ? { ...a, clicks: a.clicks + 1 } : a)),
    }));
  };

  const handleSongRequest = (req: {
    listenerName: string;
    songTitle: string;
    message: string;
  }) => {
    const now = new Date();
    const createdAt = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(
      2,
      '0'
    )}:${String(now.getMinutes()).padStart(2, '0')}`;
    setState((prev) => ({
      ...prev,
      songRequests: [
        {
          id: `req-${Date.now()}`,
          listenerName: req.listenerName,
          songTitle: req.songTitle,
          message: req.message,
          createdAt,
          handled: false,
        },
        ...prev.songRequests,
      ],
    }));
  };

  const handleUpdateArticleContent = (articleId: string, content: string) => {
    setState((prev) => ({
      ...prev,
      news: prev.news.map((n) => (n.id === articleId ? { ...n, content } : n)),
    }));
  };

  const handleContactMessage = (msg: {
    name: string;
    email: string;
    subject: string;
    message: string;
    recipientEmail: string;
  }) => {
    const now = new Date();
    const createdAt = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(
      2,
      '0'
    )}:${String(now.getMinutes()).padStart(2, '0')}`;
    setState((prev) => ({
      ...prev,
      contactMessages: [
        {
          id: `msg-${Date.now()}`,
          name: msg.name,
          email: msg.email,
          subject: msg.subject,
          message: msg.message,
          recipientEmail: msg.recipientEmail,
          createdAt,
          read: false,
        },
        ...prev.contactMessages,
      ],
    }));
  };

  return (
    <>
      {mode === 'admin' ? (
        <AdminLayout
          state={state}
          setState={setState}
          syncRssFeeds={syncRssFeeds}
          syncingRss={syncingRss}
          onExitAdmin={() => setMode('portal')}
          onResetDefaults={resetToDefaults}
        />
      ) : (
        <PublicPortal
          state={state}
          onOpenAdmin={() => setMode('admin')}
          onAdClick={handleAdClick}
          onSubmitSongRequest={handleSongRequest}
          onUpdateArticleContent={handleUpdateArticleContent}
          onSubmitContactMessage={handleContactMessage}
        />
      )}
      <OfflineBanner message={state.pwa.offlineMessage} />
    </>
  );
}
