import React, { useState, useEffect } from 'react';
import { analyticsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { THEME, TYPE, SPACE } from '../constants/theme';
import PageContainer from '../components/ui/PageContainer';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import Card from '../components/ui/Card';

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats,   setStats]   = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    analyticsAPI.dashboard()
      .then(res => setStats(res.data.stats))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <PageContainer style={{ paddingTop: SPACE.xxl, paddingBottom: 56 }}>
      <PageHeader title="Dashboard" subtitle={`Welcome back, ${user?.name || user?.email}`} />

      {loading ? (
        <div style={{ fontSize: TYPE.body, color: THEME.slateText }}>Loading stats…</div>
      ) : (
        <>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:14, marginBottom:SPACE.xl }}>
            <StatCard label="Total Cases"     value={stats?.total}       accent={THEME.teal}  />
            <StatCard label="Completed"       value={stats?.completed}   accent={THEME.green} />
            <StatCard label="In Progress"     value={stats?.in_progress} accent={THEME.amber} />
            <StatCard label="Failed"          value={stats?.failed}      accent={THEME.red}   />
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:14 }}>
            <StatCard label="High / Critical Risk" value={stats?.high_risk}   accent={THEME.red}   sub="Requires escalation" />
            <StatCard label="Approved"             value={stats?.approved}    accent={THEME.green} sub="Manager decisions" />
            <StatCard label="Declined"             value={stats?.declined}    accent={THEME.red}   sub="Manager decisions" />
          </div>
          <Card padding="14px 18px" style={{ marginTop: SPACE.lg, fontSize: TYPE.body, color: THEME.slateText }}>
            Cases submitted in the last 30 days: <strong style={{ color: THEME.tealText }}>{stats?.last_30_days ?? 0}</strong>
          </Card>
        </>
      )}
    </PageContainer>
  );
}
