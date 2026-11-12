import { useProvenance } from '@/lib/knowledge';

/** 主张的出处：陈述、书名、卷次定位与摘录，展开时才请求。 */
export function ClaimSource({ claimId }: { claimId: string }) {
  const { data, error } = useProvenance(claimId);
  if (error) return <p className="lens-muted">出处暂不可读。</p>;
  if (!data) return <p className="lens-muted">正在读取出处…</p>;
  const editions = new Map(data.editions.map(item => [item.id, item]));
  const sources = new Map(data.sources.map(item => [item.id, item]));
  return <div className="claim-source">
    <p>{data.claim.statement}</p>
    {data.claim.qualifiers && <p className="lens-muted">{data.claim.qualifiers}</p>}
    {data.evidence.map(item => {
      const edition = editions.get(item.editionId);
      const source = edition ? sources.get(edition.sourceId) : undefined;
      return <div key={item.id} className="claim-cite">
        <p><b>{source ? `《${source.title}》` : '出处'}</b> {item.locator}</p>
        {item.excerpt && <p className="ev-excerpt">{item.excerpt}</p>}
      </div>;
    })}
  </div>;
}
