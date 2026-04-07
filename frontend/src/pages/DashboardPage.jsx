import React, { useState, useEffect } from 'react';
import { analyticsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';

const DS = {
  teal:'#028090', mint:'#00A896', cream:'#F5F5F5', white:'#FFFFFF',
  charcoal:'#36454F', slate:'#5C7A83', border:'#D5E4E7',
  red:'#D9534F', amber:'#F39C12', green:'#27AE60',
};

function StatCard({ label, value, color, subLabel }) {
  const col = color || DS.teal;
  return (
    <div style={{ background:DS.white, border:`1px solid ${DS.border}`, borderTop:`3px solid ${col}`, borderRadius:10, padding:'20px 22px' }}>
      <div style={{ fontSize:9, color:DS.slate, letterSpacing:'.16em', textTransform:'uppercase', fontFamily:"'Trebuchet MS',sans-serif", fontWeight:700, marginBottom:10 }}>{label}</div>
      <div style={{ fontSize:32, fontWeight:700, color:col, fontFamily:"'Trebuchet MS',sans-serif", lineHeight:1 }}>{value ?? '—'}</div>
      {subLabel && <div style={{ fontSize:11, color:DS.slate, marginTop:6 }}>{subLabel}</div>}
    </div>
  );
}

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
    <div style={{ padding:'32px 32px 56px', maxWidth:1100, margin:'0 auto' }}>
      <div style={{ marginBottom:28 }}>
        <h1 style={{ fontFamily:"'Trebuchet MS',sans-serif", fontSize:24, fontWeight:700, color:DS.teal, marginBottom:4 }}>
          Dashboard
        </h1>
        <div style={{ fontSize:13, color:DS.slate }}>
          Welcome back, {user?.name || user?.email}
        </div>
      </div>

      {loading ? (
        <div style={{ fontSize:13, color:DS.slate }}>Loading stats…</div>
      ) : (
        <>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:14, marginBottom:24 }}>
            <StatCard label="Total Cases"     value={stats?.total}       color={DS.teal}  />
            <StatCard label="Completed"       value={stats?.completed}   color={DS.green} />
            <StatCard label="In Progress"     value={stats?.in_progress} color={DS.amber} />
            <StatCard label="Failed"          value={stats?.failed}      color={DS.red}   />
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:14 }}>
            <StatCard label="High / Critical Risk" value={stats?.high_risk}   color={DS.red}   subLabel="Requires escalation" />
            <StatCard label="Approved"             value={stats?.approved}    color={DS.green} subLabel="APPROVE decisions" />
            <StatCard label="Declined"             value={stats?.declined}    color={DS.red}   subLabel="DECLINE decisions" />
          </div>
          <div style={{ marginTop:16, background:DS.white, border:`1px solid ${DS.border}`, borderRadius:8, padding:'14px 18px', fontSize:13, color:DS.slate }}>
            Cases submitted in the last 30 days: <strong style={{ color:DS.teal }}>{stats?.last_30_days ?? 0}</strong>
          </div>
        </>
      )}
    </div>
  );
}
