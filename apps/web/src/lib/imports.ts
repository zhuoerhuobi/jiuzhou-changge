export type ImportStatus = 'uploaded' | 'invalid' | 'preview' | 'committed' | 'cancelled';
export type RecordStatus = 'new' | 'same' | 'conflict' | 'linked';
export interface ImportRecord {
  kind: string; id: string; title: string; status: RecordStatus;
  currentRevision: number | null; fields: string[]; linked: boolean;
}
export interface ImportChange { kind: string; id: string; title: string; before: number | null; after: number }
export interface ImportJob {
  id: string; filename: string; sha256: string; size: number; status: ImportStatus;
  createdAt: string; updatedAt: string; token: string | null;
  records: ImportRecord[]; counts: { new?: number; same?: number; conflict?: number; linked?: number };
  overwrite: string[]; issues: { path: string; message: string }[];
  result: { created: number; updated: number; skipped: number; committedAt: string; changes?: ImportChange[] } | null;
}
export interface ImportDetail { current: Record<string, unknown> | null; incoming: Record<string, unknown> | null; stale: boolean; imageUrl: string | null }
export const kindLabel: Record<string, string> = { objects: '对象', claims: '记载', evidence: '出处', relations: '关系', descriptions: '概述', sources: '来源', editions: '版本', media: '图像', topics: '专题', exhibitions: '特展' };
export const statusLabel: Record<ImportStatus, string> = { uploaded: '待检查', invalid: '检查未通过', preview: '待确认', committed: '已导入', cancelled: '已取消' };
export const recordStatusLabel: Record<RecordStatus, string> = { new: '新增', same: '相同', conflict: '冲突', linked: '关联更新' };
export const recordKey = (record: Pick<ImportRecord, 'kind' | 'id'>) => `${record.kind}:${record.id}`;
export const importDate = (value: string) => new Date(value).toLocaleString('zh-CN', { hour12: false });
export const fieldLabel: Record<string, string> = Object.assign(Object.create(null), {
  type: '类型', name: '名称', names: '分期名称', externalIds: '外部编号', validTime: '年代', footprints: '足迹', claimIds: '所据记载', evidenceIds: '出处关联',
  statement: '陈述', kind: '种类', subjectId: '主题对象', property: '属性', value: '属性值', relatedIds: '涉及对象', qualifiers: '限定说明', certainty: '确定程度',
  reviewStatus: '审核状态', reviewNote: '审核说明', reviewedAt: '审核时间', rights: '使用权限', relationType: '关系类型', fromId: '关系前项', toId: '关系后项', participation: '参与身份',
  title: '标题', creators: '作者', sourceType: '来源类型', url: '链接', coverage: '覆盖范围', objectId: '所属对象', sourceId: '来源', label: '版本名称', publisher: '出版者', publication: '出版信息',
  claimId: '所据记载', editionId: '版本', locator: '定位', relation: '证据关系', excerpt: '引句', interpretation: '判断说明', text: '文字', passages: '所据篇章', authoring: '整理方法',
  file: '图像路径', sourceUrl: '原图地址', pageUrl: '来源页', caption: '图像说明', creator: '创作者', license: '许可', primary: '主图',
  researchQuestion: '核心问题', summary: '概要', scope: '收录范围', year: '年份', order: '排列顺序', plate: '图版', objectIds: '对象', sections: '章节', nodes: '节点', lanes: '列名', topicId: '所属专题',
  subtitle: '副题', genre: '体裁', eraLabel: '时代标签', yearStart: '起年', yearEnd: '止年', audioTracks: '氛围配乐', theme: '王朝主题', scenes: '分幕',
  originalText: '原始纪年', start: '起年', end: '止年', era: '纪元', precision: '精度', conversionBasis: '换算依据', longitude: '经度', latitude: '纬度', geometryRef: '几何记录', nature: '性质', form: '形态',
  method: '方法', aiAssisted: 'AI 辅助', note: '说明', acquisition: '获取', localProcessing: '本地处理', externalModel: '外部模型', publicDisplay: '展示', redistribution: '再分发', commercialUse: '商业使用', termsUrl: '条款链接', checkedAt: '复核时间', notes: '备注',
});
