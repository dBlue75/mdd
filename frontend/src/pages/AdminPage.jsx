import React, { useState, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { adminAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { BRAND, CHECK_STATUS } from '../constants/theme';
import PageContainer from '../components/ui/PageContainer';
import PageHeader from '../components/ui/PageHeader';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Notice from '../components/ui/Notice';
import SectionHeading from '../components/ui/SectionHeading';
import { fieldStyle, labelStyle } from '../components/ui/fieldStyle';

const head = { padding: '10px 16px', fontSize: 12, fontWeight: 600, color: BRAND.muted, letterSpacing: '.12em', textTransform: 'uppercase' };
const cell = { padding: '12px 16px', fontSize: 13, color: BRAND.muted };
const USER_COLS = 'minmax(120px,1fr) minmax(160px,1.3fr) 110px 110px 200px 150px';
const AUDIT_COLS = '170px 1fr 1fr 1fr 130px';

export default function AdminPage() {
  const { isAdmin } = useAuth();

  const [tab,           setTab]          = useState('users');
  const [users,         setUsers]        = useState([]);
  const [usersLoading,  setUsersLoading] = useState(true);
  const [deactivatingId,setDeactivatingId] = useState(null);

  const [form,          setForm]         = useState({ name:'', email:'', password:'', role:'analyst' });
  const [creating,      setCreating]     = useState(false);
  const [createError,   setCreateError]  = useState('');
  const [createSuccess, setCreateSuccess]= useState('');

  const [auditItems,    setAuditItems]   = useState([]);
  const [auditOffset,   setAuditOffset]  = useState(0);
  const [auditTotal,    setAuditTotal]   = useState(0);
  const [auditLoading,  setAuditLoading] = useState(false);
  const AUDIT_LIMIT = 50;

  if (!isAdmin) return <Navigate to="/" replace />;

  async function fetchUsers() {
    setUsersLoading(true);
    try {
      const res = await adminAPI.users();
      setUsers(res.data.users || []);
    } catch { /* silently ignore — error handled by 401 interceptor */ }
    finally { setUsersLoading(false); }
  }

  async function fetchAudit(offset = 0) {
    setAuditLoading(true);
    try {
      const res = await adminAPI.auditLog({ limit: AUDIT_LIMIT, offset });
      setAuditItems(res.data.items || []);
      setAuditTotal(res.data.total || 0);
    } catch { /* silently ignore */ }
    finally { setAuditLoading(false); }
  }

  useEffect(() => { fetchUsers(); }, []);
  useEffect(() => { if (tab === 'audit') fetchAudit(auditOffset); }, [tab, auditOffset]);

  async function handleCreate(e) {
    e.preventDefault();
    if (!form.name || !form.email || !form.password) {
      setCreateError('Name, email and password are required.');
      return;
    }
    setCreating(true); setCreateError(''); setCreateSuccess('');
    try {
      await adminAPI.createUser(form);
      setCreateSuccess(`User "${form.name}" created successfully.`);
      setForm({ name:'', email:'', password:'', role:'analyst' });
      fetchUsers();
    } catch (err) {
      setCreateError(err.response?.data?.error || 'Failed to create user.');
    } finally { setCreating(false); }
  }

  async function handleDeactivate(id) {
    if (deactivatingId === id) {
      // Second click — confirm
      try {
        await adminAPI.deleteUser(id);
        setDeactivatingId(null);
        fetchUsers();
      } catch (err) {
        alert(err.response?.data?.error || 'Failed to deactivate user.');
        setDeactivatingId(null);
      }
    } else {
      setDeactivatingId(id);
    }
  }

  return (
    <PageContainer style={{ paddingTop: 40, paddingBottom: 56 }}>
      <style>{`
        .admin-tab { padding: 12px 4px; margin-right: 24px; background: none; border: none; border-bottom: 2px solid transparent;
          font-size: 14px; font-weight: 500; color: ${BRAND.muted}; cursor: pointer; }
        .admin-tab:hover { color: ${BRAND.ink}; }
        .admin-tab[aria-selected="true"] { color: ${BRAND.blue}; border-bottom-color: ${BRAND.blue}; font-weight: 600; }
      `}</style>

      <PageHeader title="Admin" />

      <div role="tablist" aria-label="Admin sections" style={{ borderBottom: `1px solid ${BRAND.line}`, marginBottom: 24 }}>
        <button role="tab" aria-selected={tab === 'users'} className="admin-tab" onClick={() => setTab('users')}>Users</button>
        <button role="tab" aria-selected={tab === 'audit'} className="admin-tab" onClick={() => setTab('audit')}>Audit log</button>
      </div>

      {tab === 'users' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <Card>
            <SectionHeading>Create new user</SectionHeading>
            <form className="mdd-form-grid" onSubmit={handleCreate} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 150px auto', gap: 12, alignItems: 'end' }}>
              <div>
                <label htmlFor="admin-name" style={labelStyle}>Name</label>
                <input id="admin-name" className="mdd-field" style={fieldStyle} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Full name" />
              </div>
              <div>
                <label htmlFor="admin-email" style={labelStyle}>Email</label>
                <input id="admin-email" className="mdd-field" style={fieldStyle} type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="user@yourbank.com" />
              </div>
              <div>
                <label htmlFor="admin-password" style={labelStyle}>Temporary password</label>
                <input id="admin-password" className="mdd-field" style={fieldStyle} type="password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} placeholder="12+ characters" />
              </div>
              <div>
                <label htmlFor="admin-role" style={labelStyle}>Role</label>
                <select id="admin-role" className="mdd-field" style={fieldStyle} value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}>
                  <option value="analyst">Analyst</option>
                  <option value="manager">Manager</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <Button type="submit" disabled={creating}>{creating ? 'Creating…' : 'Create user'}</Button>
            </form>
            {createSuccess && (
              <div role="status" style={{ marginTop: 12, padding: '10px 14px', background: CHECK_STATUS.PASS.bg, border: `1px solid ${CHECK_STATUS.PASS.border}`, borderRadius: 8, fontSize: 13, color: CHECK_STATUS.PASS.text }}>{createSuccess}</div>
            )}
            {createError && <Notice tone="fail" style={{ marginTop: 12, fontSize: 13 }}>{createError}</Notice>}
          </Card>

          <Card padding={0} style={{ overflow: 'hidden' }}>
            <div className="mdd-scroll" style={{ overflowX: 'auto' }}>
              <div>
                <div style={{ display: 'grid', gridTemplateColumns: USER_COLS, background: BRAND.paper, borderBottom: `1px solid ${BRAND.lineSoft}` }}>
                  {['Name', 'Email', 'Role', 'Status', 'Last login', 'Action'].map(h => <div key={h} style={head}>{h}</div>)}
                </div>
                {usersLoading ? (
                  <div style={{ padding: 32, textAlign: 'center', color: BRAND.muted, fontSize: 14 }}>Loading users…</div>
                ) : users.length === 0 ? (
                  <div style={{ padding: 32, textAlign: 'center', color: BRAND.muted, fontSize: 14 }}>No users found.</div>
                ) : users.map((u, idx) => {
                  const isDeactivating = deactivatingId === u.id;
                  return (
                    <div key={u.id} style={{ display: 'grid', gridTemplateColumns: USER_COLS, alignItems: 'center', borderBottom: idx < users.length - 1 ? `1px solid ${BRAND.lineSoft}` : 'none' }}>
                      <div style={{ ...cell, fontSize: 14, fontWeight: 600, color: BRAND.ink }}>{u.name}</div>
                      <div style={{ ...cell, overflowWrap: 'anywhere' }}>{u.email}</div>
                      <div style={cell}>
                        <span style={{ background: BRAND.tint, color: BRAND.ink, fontSize: 12, padding: '3px 10px', borderRadius: 6, textTransform: 'capitalize' }}>{u.role}</span>
                      </div>
                      <div style={{ ...cell, display: 'flex', alignItems: 'center', gap: 8, color: u.is_active ? CHECK_STATUS.PASS.text : CHECK_STATUS.FAIL.text, fontWeight: 500 }}>
                        <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: u.is_active ? CHECK_STATUS.PASS.text : CHECK_STATUS.FAIL.text }} />
                        {u.is_active ? 'Active' : 'Inactive'}
                      </div>
                      <div style={cell}>
                        {u.last_login_at ? new Date(u.last_login_at).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}
                      </div>
                      <div style={cell}>
                        {u.is_active && (
                          <Button variant="destructive" onClick={() => handleDeactivate(u.id)}
                            style={isDeactivating ? { minHeight: 36, background: CHECK_STATUS.CRITICAL.bg, color: CHECK_STATUS.CRITICAL.text } : { minHeight: 36 }}>
                            {isDeactivating ? 'Confirm' : 'Deactivate'}
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </Card>
        </div>
      )}

      {tab === 'audit' && (
        <div>
          <Card padding={0} style={{ overflow: 'hidden' }}>
            <div className="mdd-scroll" style={{ overflowX: 'auto' }}>
              <div>
                <div style={{ display: 'grid', gridTemplateColumns: AUDIT_COLS, background: BRAND.paper, borderBottom: `1px solid ${BRAND.lineSoft}` }}>
                  {['Timestamp', 'User', 'Action', 'Resource', 'IP'].map(h => <div key={h} style={head}>{h}</div>)}
                </div>
                {auditLoading ? (
                  <div style={{ padding: 32, textAlign: 'center', color: BRAND.muted, fontSize: 14 }}>Loading audit log…</div>
                ) : auditItems.length === 0 ? (
                  <div style={{ padding: 32, textAlign: 'center', color: BRAND.muted, fontSize: 14 }}>No audit entries found.</div>
                ) : auditItems.map((a, idx) => (
                  <div key={a.id || idx} style={{ display: 'grid', gridTemplateColumns: AUDIT_COLS, alignItems: 'center', borderBottom: idx < auditItems.length - 1 ? `1px solid ${BRAND.lineSoft}` : 'none' }}>
                    <div style={cell}>{new Date(a.created_at || a.timestamp).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</div>
                    <div style={{ ...cell, color: BRAND.body, overflowWrap: 'anywhere' }}>{a.user_email || a.user_id}</div>
                    <div style={{ ...cell, color: BRAND.ink, fontWeight: 600 }}>{a.action}</div>
                    <div style={cell}>{a.resource_type}{a.resource_id ? ` / ${String(a.resource_id).slice(0, 8)}…` : ''}</div>
                    <div style={cell}>{a.ip_address || '—'}</div>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          {auditTotal > AUDIT_LIMIT && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 16 }}>
              <Button variant="secondary" disabled={auditOffset === 0} onClick={() => setAuditOffset(o => Math.max(0, o - AUDIT_LIMIT))}>Previous</Button>
              <span style={{ fontSize: 13, color: BRAND.muted }}>{auditOffset + 1}–{Math.min(auditOffset + AUDIT_LIMIT, auditTotal)} of {auditTotal}</span>
              <Button variant="secondary" disabled={auditOffset + AUDIT_LIMIT >= auditTotal} onClick={() => setAuditOffset(o => o + AUDIT_LIMIT)}>Next</Button>
            </div>
          )}
        </div>
      )}
    </PageContainer>
  );
}
