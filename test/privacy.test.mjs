import assert from 'node:assert/strict'
import test from 'node:test'
import { clean, detectPrivate, scrub } from '../src/privacy.mjs'

test('隐藏全角数字和零宽字符组成的电话，保留评价内容', () => {
  assert.deepEqual(detectPrivate('少送一份 １３８\u200b００００１２３４'), {
    detected: true, scrubbed: '少送一份 [电话已隐藏]',
  })
})

test('清理嵌套评价的字段名和正文，不改变原始记录', () => {
  const original = [{ 'guest@example.invalid': '订单号:ABC123,面凉了', stars: 2 }]
  assert.deepEqual(clean(original), [{ '[邮箱已隐藏]': '[信息已隐藏],面凉了', stars: 2 }])
  assert.equal(original[0]['guest@example.invalid'], '订单号:ABC123,面凉了')
})

test('普通评价保留价格、份数和用餐时间', () => {
  const text = '2份36元 12:30到店'
  assert.equal(scrub(text), text)
  assert.equal(detectPrivate(text).detected, false)
})
