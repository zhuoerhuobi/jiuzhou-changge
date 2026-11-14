import { useState } from 'react';
import { useObjectSearch } from '@/lib/knowledge';
import { objectType, type ObjectTypeRegistry } from '@/lib/catalog';

export function ManagementPanel({ onEdit, registry }: { onEdit: (id: string) => void; registry: ObjectTypeRegistry | null }) {
  const [query, setQuery] = useState('');
  const { data, error, loading } = useObjectSearch(query);
  return <>
    <div className="settings-title-row"><h3 className="settings-title">资料管理</h3><button type="button" className="button" disabled={!registry} onClick={() => onEdit('new')}>新建对象</button></div>
    <div className="edit-form"><label>检索资料<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="输入名称或外部编号" /></label></div>
    {loading && <p className="form-note" role="status">正在检索…</p>}
    {error && <p className="form-error" role="alert">检索失败，请重新输入。</p>}
    {data && <ul className="management-list">{data.items.map(item => <li key={item.id}><div><b>{item.name}</b><span>{objectType(registry, item.type)?.label}</span></div><button className="text-button" type="button" disabled={!registry} onClick={() => onEdit(item.id)}>编辑</button></li>)}</ul>}
    {data && !data.items.length && <p className="form-note">没有找到这条资料，可以新建对象。</p>}
  </>;
}
