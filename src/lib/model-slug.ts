/**
 * 模型 slug 规范化。客户端渲染与服务端静态渲染必须使用同一套规则，
 * 否则静态行 id 与实时数据行 id 会对不上，页内锚点会失效。
 */
export function slugifyModel(value: unknown): string {
  return (
    String(value || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'model'
  );
}
