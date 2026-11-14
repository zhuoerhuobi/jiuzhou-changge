import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, errorMessage, roleLabel, useSession, type InitialPassword, type User } from '@/lib/session';
import { Eyebrow } from '@/ui/marks';

export function AccountPanel() {
  const { session: { user }, loading, error: sessionError, refresh, login, logout, request } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const perform = async (event: FormEvent<HTMLFormElement>, action: (data: FormData) => Promise<void>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true); setError(''); setMessage('');
    try { await action(new FormData(form)); form.reset(); }
    catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  };
  if (loading) return <p className="form-note" role="status">正在读取账户…</p>;
  if (sessionError) return <><p className="form-error" role="alert">{sessionError}</p><button type="button" className="button" onClick={() => void refresh()}>重新连接</button></>;
  return <>
    <h3 className="settings-title">账户</h3>
    {error && <p className="form-error" role="alert">{error}</p>}
    {message && <p className="form-note" role="status">{message}</p>}
    {!user ? <form className="edit-form account-form" onSubmit={event => void perform(event, async data => {
      await login(String(data.get('username')), String(data.get('password')));
    })}>
      <label>用户名<input name="username" autoComplete="username" required minLength={3} maxLength={32} pattern="[a-zA-Z0-9_-]+" /></label>
      <label>密码<input name="password" type="password" autoComplete="current-password" required maxLength={128} /></label>
      <div className="form-actions"><button className="button is-primary" disabled={busy}>{busy ? '正在登录…' : '登录'}</button></div>
    </form> : <>
      <div className="account-identity"><b>{user.displayName}</b><span>{roleLabel[user.role]}</span><small>{user.username}</small></div>
      <form className="edit-form account-form" key={user.displayName} onSubmit={event => void perform(event, async data => {
        await request('/api/v1/account', 'PATCH', { displayName: data.get('displayName') });
        await refresh(); setMessage('账户已保存。');
      })}>
        <label>显示名称<input name="displayName" autoComplete="name" required maxLength={60} defaultValue={user.displayName} /></label>
        <div className="form-actions"><button className="button" disabled={busy}>保存账户</button></div>
      </form>
      <Eyebrow>修改密码</Eyebrow>
      <form className="edit-form account-form" onSubmit={event => void perform(event, async data => {
        if (data.get('password') !== data.get('confirm')) throw new ApiError(422, '两次密码不一致。');
        await request('/api/v1/account/password', 'PUT', { currentPassword: data.get('currentPassword'), password: data.get('password') });
        setMessage('密码已修改，其他设备已退出登录。');
      })} onInput={() => setError('')}>
        <label>当前密码<input name="currentPassword" type="password" autoComplete="current-password" required maxLength={128} /></label>
        <label>新密码<input name="password" type="password" autoComplete="new-password" required minLength={10} maxLength={128} /></label>
        <label>再次输入新密码<input name="confirm" type="password" autoComplete="new-password" required minLength={10} maxLength={128} /></label>
        <small className="form-hint">密码至少 10 位</small>
        <div className="form-actions"><button className="button" disabled={busy}>修改密码</button></div>
      </form>
      <button type="button" className="text-button" disabled={busy} onClick={async () => {
        setBusy(true); setError(''); setMessage('');
        try { await logout(); } catch (cause) { setError(errorMessage(cause)); } finally { setBusy(false); }
      }}>退出登录</button>
    </>}
  </>;
}

export function MembersPanel() {
  const { request, refresh, session } = useSession();
  const [members, setMembers] = useState<User[] | null>(null);
  const [selected, setSelected] = useState<User | 'new' | null>(null);
  const [credentials, setCredentials] = useState<InitialPassword | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = async () => { setMembers(await request<User[]>('/api/v1/users')); };
  useEffect(() => { let active = true; void request<User[]>('/api/v1/users').then(value => { if (active) setMembers(value); }).catch(cause => { if (active) setError(errorMessage(cause)); }); return () => { active = false; }; }, [request]);
  const perform = async (action: () => Promise<void>) => {
    setBusy(true); setError('');
    try { await action(); await load(); await refresh(); }
    catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  };
  return <>
    <div className="settings-title-row"><h3 className="settings-title">成员</h3><button type="button" className="button" disabled={busy} onClick={() => { setSelected('new'); setCredentials(null); setError(''); }}>创建账户</button></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {credentials && <div className="initial-password" role="status">
      <p><b>{credentials.user.username}</b> 的初始密码</p><code>{credentials.initialPassword}</code>
      <small>仅显示这一次，请保存后交给本人。</small>
      <button className="text-button" type="button" onClick={() => setCredentials(null)}>已保存</button>
    </div>}
    {selected && <form className="edit-form member-form" key={selected === 'new' ? 'new' : selected.id} onSubmit={event => {
      event.preventDefault(); const data = new FormData(event.currentTarget);
      void perform(async () => {
        if (selected === 'new') {
          setCredentials(await request<InitialPassword>('/api/v1/users', 'POST', { username: data.get('username'), displayName: data.get('displayName'), role: data.get('role') }));
        } else {
          const active = data.get('active') === 'on';
          if (selected.active && !active && !window.confirm(`停用“${selected.displayName}”的账户？`)) return;
          await request(`/api/v1/users/${selected.id}`, 'PATCH', { displayName: data.get('displayName'), role: data.get('role'), active });
        }
        setSelected(null);
      });
    }}>
      <h4>{selected === 'new' ? '创建账户' : selected.username}</h4>
      {selected === 'new' && <label>用户名<input name="username" required minLength={3} maxLength={32} pattern="[a-zA-Z0-9_-]+" autoComplete="off" /></label>}
      <label>显示名称<input name="displayName" required maxLength={60} defaultValue={selected === 'new' ? '' : selected.displayName} /></label>
      <label>角色<select name="role" defaultValue={selected === 'new' ? 'editor' : selected.role}><option value="editor">编辑者</option><option value="admin">管理员</option></select></label>
      {selected !== 'new' && <label className="check-field"><input name="active" type="checkbox" defaultChecked={selected.active} />账户有效</label>}
      <div className="form-actions"><button type="button" className="button" disabled={busy} onClick={() => setSelected(null)}>取消</button><button className="button is-primary" disabled={busy}>{busy ? '正在保存…' : selected === 'new' ? '创建账户' : '保存成员'}</button></div>
    </form>}
    {!members && !error && <p className="form-note" role="status">正在读取成员…</p>}
    <ul className="member-list">{members?.map(user => <li key={user.id}>
      <div><b>{user.displayName}</b><small>{user.username}</small></div><span>{roleLabel[user.role]}</span><span className="member-status">{user.active ? '正常' : '已停用'}</span>
      <div className="member-actions"><button className="text-button" type="button" disabled={busy} onClick={() => { setSelected(user); setCredentials(null); }}>修改</button>
        {user.id !== session.user?.id && <button className="text-button" type="button" disabled={busy} onClick={() => {
          if (window.confirm(`重设“${user.displayName}”的密码？该账户的所有设备将退出登录。`)) void perform(async () => { setCredentials(await request<InitialPassword>(`/api/v1/users/${user.id}/password`, 'PUT')); });
        }}>重设密码</button>}</div>
    </li>)}</ul>
  </>;
}
