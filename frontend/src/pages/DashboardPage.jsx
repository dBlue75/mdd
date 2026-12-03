import React, { useState, useEffect } from 'react';
import { analyticsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { BRAND, SPACE } from '../constants/theme';
import PageContainer from '../components/ui/PageContainer';
import PageHeader from '../components/ui/PageHeader';
import StatCard from '../components/ui/StatCard';
import SectionHeading from '../components/ui/SectionHeading';

const GREEN = '#17703D';
const RED = '#A33D39';
const AMBER = '#C28A1E';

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
    <PageContainer style={{ paddingTop: 40, paddingBottom: 56 }}>
      <PageHeader title="Dashboard" subtitle={`Welcome back, ${user?.name || user?.email}`} />

      {loading ? (
        <div style={{ fontSize: 14, color: BRAND.muted }}>Loading stats…</div>
      ) : (
        <>
          <SectionHeading kind="group">Cases</SectionHeading>
          <div className="mdd-stat-grid">
            <StatCard label="Total cases" value={stats?.total}       dot={BRAND.blue} />
            <StatCard label="Completed"   value={stats?.completed}   dot={GREEN} />
            <StatCard label="In progress" value={stats?.in_progress} dot={BRAND.sky} />
            <StatCard label="Failed"      value={stats?.failed}      dot={RED} />
          </div>

          <SectionHeading kind="group" style={{ marginTop: SPACE.xl }}>Manager decisions</SectionHeading>
          <div className="mdd-stat-grid">
            <StatCard label="Approved"                 value={stats?.approved}                 dot={GREEN} />
            <StatCard label="Approved with conditions" value={stats?.approved_with_conditions} dot={BRAND.blue} />
            <StatCard label="Declined"                 value={stats?.declined}                 dot={RED} />
            <StatCard label="Escalated"                value={stats?.escalated}                dot={AMBER} />
          </div>

          <SectionHeading kind="group" style={{ marginTop: SPACE.xl }}>Activity</SectionHeading>
          <div className="mdd-stat-grid">
            <StatCard label="High or critical risk" value={stats?.high_risk}    dot={RED}        sub="Assessed as high or critical" />
            <StatCard label="Last 30 days"          value={stats?.last_30_days} dot={BRAND.blue} sub="Cases submitted" />
          </div>
        </>
      )}
    </PageContainer>
  );
}
