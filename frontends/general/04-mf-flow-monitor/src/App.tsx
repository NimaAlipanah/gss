import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import FlowMonitorLayout from './layouts/FlowMonitorLayout';
import Dashboard from './pages/Dashboard';
import Instances from './pages/Instances';
import Jobs from './pages/Jobs';

export default function App() {
  const location = useLocation();

  const page = useMemo<'dashboard' | 'instances' | 'jobs'>(() => {
    if (location.pathname.includes('/flow-monitor/jobs')) return 'jobs';
    if (location.pathname.includes('/flow-monitor/instances')) return 'instances';
    if (location.pathname === '/flow-monitor' || location.pathname === '/flow-monitor/') return 'dashboard';
    return 'instances';
  }, [location.pathname]);

  return (
    <FlowMonitorLayout>
      {page === 'dashboard' ? <Dashboard /> : page === 'jobs' ? <Jobs /> : <Instances />}
    </FlowMonitorLayout>
  );
}
