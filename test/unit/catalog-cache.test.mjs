import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { catalogInfo, configurePricing, loadCommunityPricing, loadRouterPricing, resetPricingForTests, resolvePrice, restoreCatalogCache } from '../../src/pricing.js'
import { loadCatalogCache, saveCatalogCache } from '../../src/store.js'

const MIRROR_OK = {
  updatedAt: '1793236514',
  models: [
    { modelId: 'deepseek-v4.1-flash', provider: 'deepseek', family: 'deepseek', input: 1, cacheRead: 0.02, output: 4 },
    { modelId: 'glm-5.3', provider: 'zhipu', family: 'glm', input: 8, cacheRead: 2, output: 28 },
  ],
}

async function withFetch(stub, run) {
  const real = globalThis.fetch
  globalThis.fetch = stub
  try {
    return await run()
  } finally {
    globalThis.fetch = real
  }
}

/** 每次测试都换一个干净目录，避免缓存互相污染。 */
function freshDir() {
  return mkdtempSync(join(tmpdir(), 'td-cache-'))
}

test('联网成功后把社区表落盘；模拟重启只靠缓存也能恢复（Issue #5）', async () => {
  resetPricingForTests()
  const dir = freshDir()
  await withFetch(
    async () => ({ ok: true, status: 200, json: async () => MIRROR_OK }),
    async () => {
      configurePricing({ persistCatalog: (kind, payload) => { void saveCatalogCache(dir, kind, payload) } })
      const live = await loadCommunityPricing({ force: true })
      assert.equal(live.models, 2)
      assert.equal(live.origin, 'live')
      await new Promise((resolve) => setTimeout(resolve, 50))
      assert.ok(existsSync(join(dir, 'catalog.cache.json')), 'successful fetch must persist a cache file')
    },
  )
  // 模拟进程重启：内存清空，只读盘
  resetPricingForTests()
  const cached = await loadCatalogCache(dir, 'community')
  assert.equal(cached.entries.length, 2)
  const restored = restoreCatalogCache({ community: cached })
  const info = catalogInfo()
  assert.equal(restored, 1)
  assert.equal(info.models, 2)
  assert.equal(info.origin, 'cache')
  assert.equal(info.degraded, true)
  assert.equal(info.reason, 'offline-cache')
  // 离线报价仍然可用
  const quote = resolvePrice('glm-5.3', 'zhipu')
  assert.equal(quote.input, 8)
  resetPricingForTests()
})

test('缓存文件损坏：改名留证并回落内置目录，不抛错（Issue #5）', async () => {
  resetPricingForTests()
  const dir = freshDir()
  writeFileSync(join(dir, 'catalog.cache.json'), '{ not json', 'utf8')
  const cached = await loadCatalogCache(dir, 'community')
  assert.equal(cached, null)
  assert.equal(restoreCatalogCache({ community: cached }), 0)
  assert.equal(catalogInfo().origin, 'bundled')
  assert.equal(catalogInfo().reason, 'bundled-fallback')
  assert.ok(readdirSync(dir).some((name) => name.startsWith('catalog.cache.json.corrupt-')), 'corrupt cache must be renamed')
  resetPricingForTests()
})

test('从未成功拉取过：联网失败也不报错，退回内置目录（Issue #5）', async () => {
  resetPricingForTests()
  const dir = freshDir()
  await withFetch(
    async () => { throw new Error('offline') },
    async () => {
      configurePricing({ persistCatalog: (kind, payload) => { void saveCatalogCache(dir, kind, payload) } })
      const info = await loadCommunityPricing({ force: true })
      assert.equal(info.origin, 'bundled')
      assert.equal(info.reason, 'bundled-fallback')
      assert.equal(existsSync(join(dir, 'catalog.cache.json')), false, 'failed fetch must not write a cache')
    },
  )
  resetPricingForTests()
})

test('路由表缓存同样可恢复：离线时 USD 订阅估算仍在（Issue #5）', async () => {
  resetPricingForTests()
  const dir = freshDir()
  const routerPayload = {
    data: [{ id: 'minimax/minimax-m4', pricing: { prompt: '0.000001', completion: '0.000004' } }],
  }
  await withFetch(
    async () => ({ ok: true, status: 200, json: async () => routerPayload }),
    async () => {
      configurePricing({ persistCatalog: (kind, payload) => { void saveCatalogCache(dir, kind, payload) } })
      assert.equal(await loadRouterPricing(), true)
      await new Promise((resolve) => setTimeout(resolve, 50))
    },
  )
  resetPricingForTests()
  const router = await loadCatalogCache(dir, 'router')
  assert.ok(router !== null)
  assert.equal(restoreCatalogCache({ router }), 1)
  // 恢复后仍需按 provider 声明 USD，才会走路由表（与生产 configurePricing 同序）
  configurePricing({ currencyOf: (id) => (id === 'minimax' ? 'USD' : 'CNY') })
  const info = catalogInfo()
  assert.equal(info.routerOrigin, 'cache')
  assert.ok(info.routerModels >= 1)
  const quote = resolvePrice('minimax-m4', 'minimax')
  assert.equal(quote.currency, 'USD')
  assert.equal(quote.table, 'router')
  resetPricingForTests()
})
