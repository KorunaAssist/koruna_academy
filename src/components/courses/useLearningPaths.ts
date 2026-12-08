import { useCallback, useEffect, useState } from 'react';
import { emptyPathData, learningPathService } from '../../services/learningPaths';

export function useLearningPaths(userId?: string, managerScope?: { role: string; organizationCode: 'KA' | 'KC' }) {
  const [data,setData] = useState(emptyPathData);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const reload = useCallback(async () => {
    const next = managerScope
      ? await learningPathService.loadForManager({ id: userId, ...managerScope })
      : await learningPathService.load();
    setData(next);
    setError('');
    return next;
  },[userId,managerScope?.role,managerScope?.organizationCode]);
  useEffect(() => {
    let active = true;
    let refreshing = false;
    const refresh = async () => {
      if (refreshing || document.visibilityState === 'hidden') return;
      refreshing = true;
      try {
        const next = managerScope
          ? await learningPathService.loadForManager({ id: userId, ...managerScope })
          : await learningPathService.load();
        if (active) { setData(next); setError(''); }
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : 'Unable to refresh learning paths.');
      } finally { refreshing = false; }
    };
    setLoading(true);
    setData(emptyPathData);
    (managerScope
      ? learningPathService.loadForManager({ id: userId, ...managerScope })
      : learningPathService.load()).then(next => { if (active) { setData(next); setError(''); } })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Unable to load roadmaps.'); })
      .finally(() => { if (active) setLoading(false); });
    // Manager data is explicitly reloaded after edits and on returning to the
    // tab; polling the large progress view every 30 seconds causes avoidable
    // concurrent database work.
    const interval = managerScope ? undefined : window.setInterval(() => { void refresh(); }, 30000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      if (interval !== undefined) window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  },[userId,managerScope?.role,managerScope?.organizationCode]);
  return { data,loading,error,reload };
}
