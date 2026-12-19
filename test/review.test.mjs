import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, rmSync } from 'node:fs'
import Papa from 'papaparse'
import app from '../server/main.mjs'
import { reviews } from '../src/data/reviews.ts'
import { scrub } from '../src/privacy.mjs'
import { localDraft } from '../agents/19-takeout-review/draft.mjs'
import { classify, classifyReview, localRow, csv } from '../server/review.mjs'
import { violations } from '../server/guard.mjs'
const read = (f) => readFileSync(f, 'utf8')
const load = (f) => Papa.parse(read('test/' + f + '.csv'), { header: true, skipEmptyLines: true }).data
test('两组样例独立计分，不传入期望标签', () => {
  const expect = load('人工预期'),
    cases = load('模拟评价')
  assert.equal(reviews.length, 50)
  assert.equal(cases.length, 50)
  const first = reviews.filter(({ text, stars, expected }) => classifyReview({ text, stars }) === expected)
  const second = cases.filter(
    ({ id, text, stars }) =>
      ({ bad: '差评', good: '好评', neutral: '中评' })[classifyReview({ text, stars: +stars || null })] ===
      expect.find((e) => e.id === id).category,
  )
  console.log('本地样例', first.length, '/ 50，另组', second.length, '/ 50')
  assert.ok(first.length >= 48 && second.length >= 48)
})
test('10 条一组，失败的组标注来源，顺序不变', async () => {
  let count = 0
  const rows = await classify({ reviews }, async (part) => {
    assert.equal(part.length, 10)
    if (++count === 2) throw Error()
    return part.map(localRow)
  })
  assert.equal(count, 5)
  assert.equal(rows.filter((x) => x.source.includes('自动初分')).length, 10)
  assert.deepEqual(
    rows.map((x) => x.id),
    reviews.map((x) => x.id),
  )
})
test('回复针对具体问题且不包含顾客标识', () => {
  const phone = ['138', '0000', '0000'].join(''),
    s = scrub('王先生，订单号:AB12，电话' + phone + '，送错了，少送面')
  for (const v of [phone, 'AB12', '王先生']) assert.ok(!s.includes(v))
  const draft = localDraft({ text: s, ...localRow({ text: s }) })
  assert.equal(scrub('订单页联系小店'), '订单页联系小店')
  for (const ok of ['2026-12-18', '2036-12-18', '1901-1910', '江汉路128号', '鄱阳街86号']) {
    assert.equal(scrub(ok), ok)
    assert.equal(violations(ok).length, 0)
  }
  for (const ok of ['第一时间处理', '第一次出现这种情况', '第一阶段规划'])
    assert.equal(violations(ok).length, 0)
  for (const bad of ['阳光小区3栋501室', '江汉路12号3栋501室', '027-82811234', '280193847291'])
    assert.ok(violations(bad).length)
  assert.match(draft, /缺错/)
  assert.equal(violations(draft).length, 0)
  for (const t of ['好评返现', '顶 级', '第一品牌', '全网第一', phone, '收货地址：某地']) assert.ok(violations(t).length)
  for (const r of reviews) assert.equal(violations(localDraft({ ...r, ...localRow(r) })).length, 0)
  assert.ok(!read('agents/19-takeout-review/Canvas.jsx').includes('panel-card'))
})
test('差评确认、幂等、不可覆盖与台账隔离', async (t) => {
  const sessionKey = crypto.randomUUID()
  t.after(() => rmSync('.local/ledger/' + sessionKey + '.json', { force: true }))
  const review = { id: 'abc', text: '面凉了', category: 'bad' },
    d = { review, sessionKey, reply: '对不住，我们会查保温。' }
  const post = (body) =>
    app.request('/api/reviews/confirm', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
  const get = async (key) =>
    (await app.request('/api/reviews/export.csv', { headers: { 'X-Session-Key': key } })).text()
  for (const x of [
    d,
    { ...d, confirmed: true },
    { ...d, review: { ...review, category: 'good' }, confirmed: true },
    { ...d, confirmed: true, second: true, reply: '好评返现' },
  ])
    assert.equal((await post(x)).status, 422)
  assert.ok(!(await get(sessionKey)).includes(d.reply))
  const valid = { ...d, confirmed: true, second: true }
  for (let i = 0; i < 2; i++) assert.equal((await post(valid)).status, 200)
  assert.equal((await post({ ...valid, reply: '改过的回复' })).status, 409)
  assert.equal((await get(sessionKey)).split(d.reply).length, 2)
  assert.ok(!(await get(crypto.randomUUID())).includes(d.reply))
  assert.match(csv([{ ...d, reply: '=1+2' }]), /'=1/)
})
