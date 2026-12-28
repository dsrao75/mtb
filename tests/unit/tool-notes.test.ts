import { describe, it, expect } from 'vitest';
import { CATEGORY_ORDER, TOOLS } from '@/config/tools';
import { GUIDES } from '@/content/guides';
import { CATEGORY_NOTES, TOOL_NOTES } from '@/content/tool-notes';

describe('guide text under each calculator', () => {
  it.each(TOOLS.map((t) => [t.name, t.id] as const))('%s has its own guide text, table and questions', (_name, id) => {
    const n = TOOL_NOTES[id];
    expect(n.paragraphs.length).toBeGreaterThanOrEqual(3);
    expect(n.table.rows.length).toBeGreaterThanOrEqual(3);
    expect(n.faq.length).toBeGreaterThanOrEqual(3);
    expect(GUIDES.some((g) => g.slug === n.guide)).toBe(true);
  });

  it('repeats no paragraph, question or answer between pages', () => {
    const all = [...TOOLS.flatMap((t) => { const n = TOOL_NOTES[t.id]; return [n.heading, ...n.paragraphs, ...n.faq.flatMap((f) => [f.q, f.a])]; }), ...CATEGORY_ORDER.flatMap((c) => CATEGORY_NOTES[c])];
    expect(new Set(all).size).toBe(all.length);
  });
});
