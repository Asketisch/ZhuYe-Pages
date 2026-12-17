/**
 * 排行榜列定义（客户端渲染与服务端静态渲染共用，避免两套口径漂移）。
 *
 * 客户端：src/scripts/leaderboards-client.ts
 * 服务端：src/components/pages/LeaderboardsPage.astro、模型详情页
 */

export const PRIMARY_SUMMARY_COLS = [
  { id: 'arena_text', zh: 'Arena 文本', en: 'Arena Text' },
  { id: 'arena_coding', zh: 'Arena 编程', en: 'Arena Code' },
  { id: 'livebench', zh: 'LiveBench 2.0', en: 'LiveBench' },
  { id: 'llm2014_logic', zh: 'LLM2014 逻辑', en: 'LLM2014 Logic' },
  { id: 'llm2014_code', zh: 'LLM2014 编程', en: 'LLM2014 Code' },
  { id: 'rank_hle', zh: 'HLE 终极考试', en: 'HLE Exam' },
] as const;

export interface SummaryColumn {
  id: string;
  zh: string;
  en: string;
}

export const SUMMARY_COLUMNS: SummaryColumn[] = PRIMARY_SUMMARY_COLS.map((col) => ({ ...col }));

/** 综合分的四个评测支柱。 */
export const PILLARS = [
  { id: 'human_preference', zh: '人类偏好', en: 'Human Preference' },
  { id: 'objective_agentic', zh: '客观智能体能力', en: 'Objective Agentic' },
  { id: 'private_rolling', zh: '滚动评测', en: 'Private Rolling' },
  { id: 'frontier_exam', zh: '前沿考试', en: 'Frontier Exams' },
] as const;
