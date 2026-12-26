import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import DetailedStats from '../.vitepress/theme/maplestory/components/DetailedStats'
import StatTooltip from '../.vitepress/theme/maplestory/components/StatTooltip'

it('keeps stat sources and section toggles keyboard accessible without glass surfaces', () => {
  const source = renderToStaticMarkup(createElement(StatTooltip, {
    label: 'STR', value: '6,771', breakdown: { sections: [] },
  }))
  const group = renderToStaticMarkup(createElement(DetailedStats, {
    data: null, detailedStats: [{ key: 'STR', label: 'STR' }], getStatVal: () => '6,771',
  }))
  for (const html of [source, group]) {
    const trigger = html.match(/<button[^>]*>/)?.[0]
    expect(trigger).toContain('data-no-glass')
    expect(trigger).toContain('type="button"')
    expect(trigger).toContain('aria-expanded=')
  }
})
