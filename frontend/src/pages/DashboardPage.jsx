import React, { useState, useEffect } from 'react';
import { analyticsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { THEME, TYPE, SPACE } from '../constants/theme';
import PageContainer from '../components/ui/PageContainer';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import SectionHeading from '../components/ui/SectionHeading';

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
          <SectionHeading color={THEME.slateText}>Cases</SectionHeading>
          <div className="mdd-stat-grid">
            <StatCard label="Total Cases" value={stats?.total}       accent={THEME.teal}  />
            <StatCard label="Completed"   value={stats?.completed}   accent={THEME.green} />
            <StatCard label="In Progress" value={stats?.in_progress} accent={THEME.amber} />
            <StatCard label="Failed"      value={stats?.failed}      accent={THEME.red}   />
          </div>

          <SectionHeading color={THEME.slateText} style={{ marginTop: SPACE.xl }}>Manager decisions</SectionHeading>
          <div className="mdd-stat-grid">
            <StatCard label="Approved"                 value={stats?.approved}                 accent={THEME.green} />
            <StatCard label="Approved with conditions" value={stats?.approved_with_conditions} accent={THEME.teal}  />
            <StatCard label="Declined"                 value={stats?.declined}                 accent={THEME.red}   />
            <StatCard label="Escalated"                value={stats?.escalated}                accent={THEME.amber} />
          </div>

          <SectionHeading color={THEME.slateText} style={{ marginTop: SPACE.xl }}>Activity</SectionHeading>
          <div className="mdd-stat-grid">
            <StatCard label="High / Critical risk" value={stats?.high_risk}   accent={THEME.red}  sub="Assessed as high or critical" />
            <StatCard label="Last 30 days"         value={stats?.last_30_days} accent={THEME.teal} sub="Cases submitted" />
          </div>
        </>
      )}
    </PageContainer>
  );
}
