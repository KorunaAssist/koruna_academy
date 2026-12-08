import { useCallback, useEffect, useState } from 'react';
import { emptyPathData, learningPathService } from '../../services/learningPaths';

export function useLearningPaths(userId?: string, managerScope?: { role: string; organizationCode: 'KA' | 'KC' }, learnerScope = false) {
  const [data,setData] = useState(emptyPathData);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const reload = useCallback(async () => {
    const next = managerScope
      ? await learningPathService.loadForManager({ id: userId, ...managerScope })
      : learnerScope ? await learningPathService.loadForLearner(userId) : await learningPathService.load();
    setData(next);
    setError('');
    return next;
  },[userId,managerScope?.role,managerScope?.organizationCode,learnerScope]);
  useEffect(() => {
    let active = true;
    let refreshing = false;
    const refresh = async () => {
      if (refreshing || document.visibilityState === 'hidden') return;
      refreshing = true;
      try {
        const next = managerScope
          ? await learningPathService.loadForManager({ id: userId, ...managerScope })
          : learnerScope ? await learningPathService.loadForLearner(userId) : await learningPathService.load();
        if (active) { setData(next); setError(''); }
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : 'Unable to refresh learning paths.');
      } finally { refreshing = false; }
    };
    setLoading(true);
    setData(emptyPathData);
    (managerScope
      ? learningPathService.loadForManager({ id: userId, ...managerScope })
      : learnerScope ? learningPathService.loadForLearner(userId) : learningPathService.load()).then(next => { if (active) { setData(next); setError(''); } })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Unable to load roadmaps.'); })
      .finally(() => { if (active) setLoading(false); });
    // Manager data is explicitly reloaded after edits and on returning to the
    // tab; polling the large progress view every 30 seconds causes avoidable
    // concurrent database work.
    const interval = managerScope || learnerScope ? undefined : window.setInterval(() => { void refresh(); }, 30000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      if (interval !== undefined) window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  },[userId,managerScope?.role,managerScope?.organizationCode,learnerScope]);
  return { data,loading,error,reload };
}
