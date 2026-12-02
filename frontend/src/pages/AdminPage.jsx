import React, { useState, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { adminAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { THEME } from '../constants/checks';
import PageContainer from '../components/ui/PageContainer';

const ROLE_COLORS = {
  admin:    { color: THEME.tealText,  bg: '#E0F4F6', border: '#A8D8DD' },
  manager:  { color: THEME.mintText,  bg: '#E0F7F5', border: '#A8E6E0' },
  analyst:  { color: THEME.slateText, bg: THEME.cream,  border: THEME.border  },
};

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
    <PageContainer style={{paddingTop:32,paddingBottom:56}}>
      <style>{`
        .admin-tab{padding:6px 18px;border-radius:20px;font-size:12px;font-weight:700;cursor:pointer;border:1.5px solid ${THEME.border};transition:all .15s;background:${THEME.white};color:${THEME.slateText}}
        .admin-tab.active{background:${THEME.teal};border-color:${THEME.teal};color:#fff}
        .admin-tab:hover:not(.active){border-color:${THEME.teal};color:${THEME.tealText}}
        .deactivate-btn{padding:4px 10px;border-radius:4px;font-size:12px;font-weight:700;cursor:pointer;border:1.5px solid;transition:all .15s}
        input,select{border:1.5px solid ${THEME.border};border-radius:6px;padding:8px 12px;font-size:14px;color:${THEME.charcoal};outline:none;background:${THEME.white}}
        input:focus,select:focus{border-color:${THEME.teal}}
      `}</style>

      {/* Header */}
      <div style={{marginBottom:24}}>
        <div style={{fontSize:11,color:THEME.slateText,letterSpacing:'.16em',textTransform:'uppercase',marginBottom:4}}>Administration</div>
        <h1 style={{fontSize:26,fontWeight:700,color:THEME.tealText,margin:0}}>Admin Panel</h1>
      </div>

      {/* Tabs */}
      <div style={{display:'flex',gap:8,marginBottom:24}}>
        <button className={`admin-tab${tab==='users'?' active':''}`} onClick={()=>setTab('users')}>Users</button>
        <button className={`admin-tab${tab==='audit'?' active':''}`} onClick={()=>setTab('audit')}>Audit Log</button>
      </div>

      {/* ── Users Tab ───────────────────────────────────────────────────────── */}
      {tab === 'users' && (
        <div>
          {/* Create User form */}
          <div style={{background:THEME.white,border:`1px solid ${THEME.border}`,borderRadius:10,padding:'20px 24px',marginBottom:20}}>
            <div style={{fontSize:11,color:THEME.tealText,letterSpacing:'.16em',textTransform:'uppercase',fontWeight:700,marginBottom:14}}>Create New User</div>
            <form className="mdd-form-grid" onSubmit={handleCreate} style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr auto auto',gap:10,alignItems:'end'}}>
              <div style={{display:'flex',flexDirection:'column',gap:5}}>
                <label style={{fontSize:11,color:THEME.slateText,letterSpacing:'.1em',textTransform:'uppercase'}}>Name</label>
                <input value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} placeholder="Full name" style={{border:`1.5px solid ${THEME.border}`,borderRadius:6,padding:'8px 12px',fontSize:14,color:THEME.charcoal,outline:'none'}}/>
              </div>
              <div style={{display:'flex',flexDirection:'column',gap:5}}>
                <label style={{fontSize:11,color:THEME.slateText,letterSpacing:'.1em',textTransform:'uppercase'}}>Email</label>
                <input type="email" value={form.email} onChange={e=>setForm(f=>({...f,email:e.target.value}))} placeholder="user@bank.com" style={{border:`1.5px solid ${THEME.border}`,borderRadius:6,padding:'8px 12px',fontSize:14,color:THEME.charcoal,outline:'none'}}/>
              </div>
              <div style={{display:'flex',flexDirection:'column',gap:5}}>
                <label style={{fontSize:11,color:THEME.slateText,letterSpacing:'.1em',textTransform:'uppercase'}}>Temp Password</label>
                <input type="password" value={form.password} onChange={e=>setForm(f=>({...f,password:e.target.value}))} placeholder="12+ chars, letter and number" style={{border:`1.5px solid ${THEME.border}`,borderRadius:6,padding:'8px 12px',fontSize:14,color:THEME.charcoal,outline:'none'}}/>
              </div>
              <div style={{display:'flex',flexDirection:'column',gap:5}}>
                <label style={{fontSize:11,color:THEME.slateText,letterSpacing:'.1em',textTransform:'uppercase'}}>Role</label>
                <select value={form.role} onChange={e=>setForm(f=>({...f,role:e.target.value}))} style={{border:`1.5px solid ${THEME.border}`,borderRadius:6,padding:'8px 12px',fontSize:14,color:THEME.charcoal,outline:'none',background:THEME.white}}>
                  <option value="analyst">Analyst</option>
                  <option value="manager">Manager</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <button type="submit" disabled={creating} style={{padding:'9px 20px',background:creating?THEME.slate:THEME.teal,color:'#fff',border:'none',borderRadius:6,cursor:creating?'not-allowed':'pointer',fontSize:11,fontWeight:700,letterSpacing:'.1em',textTransform:'uppercase',whiteSpace:'nowrap'}}>
                {creating ? 'Creating…' : 'Create User'}
              </button>
            </form>
            {createSuccess && (
              <div style={{marginTop:12,padding:'8px 12px',background:THEME.greenBg,border:'1.5px solid #A8D5A2',borderRadius:6,fontSize:12,color:THEME.greenText}}>{createSuccess}</div>
            )}
            {createError && (
              <div style={{marginTop:12,padding:'8px 12px',background:THEME.redBg,border:'1.5px solid #EBA9A7',borderRadius:6,fontSize:12,color:THEME.redText}}>{createError}</div>
            )}
          </div>

          {/* Users table */}
          <div className="mdd-scroll" style={{background:THEME.white,border:`1px solid ${THEME.border}`,borderRadius:10,overflow:'hidden'}}>
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 100px 90px 160px 100px',background:THEME.teal}}>
              {['Name','Email','Role','Status','Last Login','Action'].map(h=>(
                <div key={h} style={{padding:'10px 14px',fontSize:11,color:'#fff',fontWeight:700,letterSpacing:'.14em',textTransform:'uppercase'}}>{h}</div>
              ))}
            </div>
            {usersLoading ? (
              <div style={{padding:'32px',textAlign:'center',color:THEME.slateText,fontSize:14}}>Loading users…</div>
            ) : users.length === 0 ? (
              <div style={{padding:'32px',textAlign:'center',color:THEME.slateText,fontSize:14}}>No users found.</div>
            ) : users.map((u, idx) => {
              const rc = ROLE_COLORS[u.role] || ROLE_COLORS.analyst;
              const isDeactivating = deactivatingId === u.id;
              return (
                <div key={u.id} style={{display:'grid',gridTemplateColumns:'1fr 1fr 100px 90px 160px 100px',borderBottom:`1px solid ${THEME.border}`,background:idx%2===0?THEME.white:THEME.cream,alignItems:'center'}}>
                  <div style={{padding:'11px 14px',fontSize:14,fontWeight:600,color:THEME.charcoal}}>{u.name}</div>
                  <div style={{padding:'11px 14px',fontSize:12,color:THEME.slateText}}>{u.email}</div>
                  <div style={{padding:'11px 14px'}}>
                    <span style={{display:'inline-block',padding:'2px 9px',borderRadius:4,background:rc.bg,color:rc.color,border:`1px solid ${rc.border}`,fontSize:11,fontWeight:700,textTransform:'uppercase'}}>{u.role}</span>
                  </div>
                  <div style={{padding:'11px 14px',display:'flex',alignItems:'center',gap:6}}>
                    <div style={{width:7,height:7,borderRadius:'50%',background:u.is_active?THEME.green:THEME.red}}/>
                    <span style={{fontSize:12,color:u.is_active?THEME.greenText:THEME.redText,fontWeight:700}}>{u.is_active?'Active':'Inactive'}</span>
                  </div>
                  <div style={{padding:'11px 14px',fontSize:12,color:THEME.slateText}}>
                    {u.last_login_at ? new Date(u.last_login_at).toLocaleString('en-IN',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}) : '—'}
                  </div>
                  <div style={{padding:'11px 14px'}}>
                    {u.is_active && (
                      <button className="deactivate-btn" onClick={()=>handleDeactivate(u.id)}
                        style={{background:isDeactivating?THEME.red:THEME.white,color:isDeactivating?'#fff':THEME.redText,borderColor:THEME.red}}>
                        {isDeactivating ? 'Confirm?' : 'Deactivate'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Audit Log Tab ──────────────────────────────────────────────────── */}
      {tab === 'audit' && (
        <div>
          <div className="mdd-scroll" style={{background:THEME.white,border:`1px solid ${THEME.border}`,borderRadius:10,overflow:'hidden'}}>
            <div style={{display:'grid',gridTemplateColumns:'160px 1fr 1fr 1fr 120px',background:THEME.teal}}>
              {['Timestamp','User','Action','Resource','IP'].map(h=>(
                <div key={h} style={{padding:'10px 14px',fontSize:11,color:'#fff',fontWeight:700,letterSpacing:'.14em',textTransform:'uppercase'}}>{h}</div>
              ))}
            </div>
            {auditLoading ? (
              <div style={{padding:'32px',textAlign:'center',color:THEME.slateText,fontSize:14}}>Loading audit log…</div>
            ) : auditItems.length === 0 ? (
              <div style={{padding:'32px',textAlign:'center',color:THEME.slateText,fontSize:14}}>No audit entries found.</div>
            ) : auditItems.map((a,idx)=>(
              <div key={a.id||idx} style={{display:'grid',gridTemplateColumns:'160px 1fr 1fr 1fr 120px',borderBottom:`1px solid ${THEME.border}`,background:idx%2===0?THEME.white:THEME.cream,alignItems:'center'}}>
                <div style={{padding:'10px 14px',fontSize:12,color:THEME.slateText}}>{new Date(a.created_at||a.timestamp).toLocaleString('en-IN',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}</div>
                <div style={{padding:'10px 14px',fontSize:12,color:THEME.charcoal}}>{a.user_email||a.user_id}</div>
                <div style={{padding:'10px 14px',fontSize:11,fontWeight:700,color:THEME.tealText,textTransform:'uppercase',letterSpacing:'.06em'}}>{a.action}</div>
                <div style={{padding:'10px 14px',fontSize:12,color:THEME.slateText}}>{a.resource_type}{a.resource_id?` / ${String(a.resource_id).slice(0,8)}…`:''}</div>
                <div style={{padding:'10px 14px',fontSize:12,color:THEME.slateText}}>{a.ip_address||'—'}</div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {auditTotal > AUDIT_LIMIT && (
            <div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:12,marginTop:16}}>
              <button disabled={auditOffset===0} onClick={()=>setAuditOffset(o=>Math.max(0,o-AUDIT_LIMIT))}
                style={{padding:'7px 18px',border:`1.5px solid ${THEME.border}`,borderRadius:6,background:THEME.white,color:THEME.slateText,cursor:auditOffset===0?'not-allowed':'pointer',fontSize:12,fontWeight:700,opacity:auditOffset===0?.45:1}}>
                ← Prev
              </button>
              <span style={{fontSize:12,color:THEME.slateText}}>
                {auditOffset+1}–{Math.min(auditOffset+AUDIT_LIMIT,auditTotal)} of {auditTotal}
              </span>
              <button disabled={auditOffset+AUDIT_LIMIT>=auditTotal} onClick={()=>setAuditOffset(o=>o+AUDIT_LIMIT)}
                style={{padding:'7px 18px',border:`1.5px solid ${THEME.border}`,borderRadius:6,background:THEME.white,color:THEME.slateText,cursor:auditOffset+AUDIT_LIMIT>=auditTotal?'not-allowed':'pointer',fontSize:12,fontWeight:700,opacity:auditOffset+AUDIT_LIMIT>=auditTotal?.45:1}}>
                Next →
              </button>
            </div>
          )}
        </div>
      )}
    </PageContainer>
  );
}
