import { useTaskProgress } from '../../src/TaskProgress'
import { localDraft } from './draft.mjs'
import React, { useState as S, useEffect as E, useImperativeHandle, useRef } from 'react'
import Papa from 'papaparse'
import { post, download } from '../../src/common'
import { ISearch, ICheck, IPlus } from '../../src/icons'
import { scrub } from '../../src/privacy.mjs'
import { reviews } from '../../src/data/reviews'
import './desk.css'

const labels = { bad: '差评', neutral: '中评', good: '好评' },
  rank = { bad: 0, neutral: 1, good: 2 }

const SOP_ACTIONS = {
  异物: '立即封存当批现炒鱼籽酱与熟碱面留样，调取装盒台记录，引导订单页私信核实（禁臆断病因）',
  漏错餐: '对照热敏小票与打包留底联核对主食/卤蛋/米酒，执行双人勾核扎袋并在订单页退补',
  洒漏: '干拌面执行面酱独立分盒，汤饮采用 650ml 卡扣碗双层热压封膜并做倒置轻按检查',
  超时: '复核接单、出锅与骑手取餐三节点耗时，午高峰启用保温袋扎口交接，禁做绝对化承诺',
  温度: '核查加厚铝箔保温袋扎口与骑手交接间隔，降温天气缩短出餐台静置等待时间',
  包装: '检查打包餐盒卡扣闭合度与封口贴完整性，汤碗置于袋底居中防倾倒',
  备注: '出餐口按小票二次口头复读“免辣/少辣/免葱蒜/面煮软些”忌口要求',
  分量: '电子秤复核常规碗 180g 熟碱面与 55g 现炒鱼籽肉酱标准配比',
  口味: '将顾客反馈的咸淡或软硬带给掌勺师傅，复核现炒鱼籽肉酱与芝麻酱配比',
  服务: '与当班前厅及打包同事核对沟通记录，改进高峰期消息响应衔接',
  价格: '对照门店统一菜单核对单价（招牌面18元/老卤牛肉面22元）与份量说明',
}

const sort = (a, b) =>
  Number(!!a.done) - Number(!!b.done) ||
  rank[a.category] - rank[b.category] ||
  Number(b.issues.includes('异物')) - Number(a.issues.includes('异物'))

function parse(text, csv) {
  if (!csv)
    return text
      .split(/\n+/)
      .filter((t) => t.trim())
      .map((text) => ({ text }))
  const parsed = Papa.parse(text, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim().toLowerCase(),
  })
  if (parsed.errors.length) throw Error('表格列数不一致，请检查后导入。')
  return parsed.data.map((r) => ({
    text: r.text || r.评价 || r.内容 || r.评价内容,
    stars: Number(r.stars || r.星级) || undefined,
  }))
}

function formatPlatformReply(raw, category) {
  const compact = String(raw || '')
    .replace(/\s*\n+\s*/g, ' ')
    .trim()
  const prefix = category === 'bad' ? '【陶仙居掌柜致歉与跟进】' : '【陶仙居掌柜回复】'
  return `${prefix}${compact}`
}

export default function ReviewTriageDesk({
  c,
  change,
  active: a,
  chat,
  busy,
  onImport,
  phase,
  showError,
  desk,
  sessionKey,
  configured,
}) {
  const [filter, set] = S('all'),
    [q, search] = S(''),
    [checked, check] = S(null),
    [second, ask] = S(null),
    [copyMode, setCopyMode] = S(''),
    [pending, save] = S(false),
    [err, fail] = S(''),
    [patchMeta, setPatchMeta] = S({ id: '', at: 0 })

  const f = useRef(),
    lock = useRef(false),
    prevVerCount = useRef({})

  const all = [...(c.rows || [])].sort(sort),
    rows = all.filter(
      (r) =>
        (filter === 'all' || (filter === 'done' ? r.done : r.category === filter && !r.done)) &&
        [r.text, ...r.issues].join(' ').includes(q),
    )

  const draft = a?.draft || '',
    valid = checked?.text === draft && !checked.hits.length && !!draft.trim()

  // 检测 AI canvas_patch 或本地起草新版本落盘，触发 patchMeta 行级与编辑器脉冲高亮
  E(() => {
    if (!a?.id) return
    const vLen = a.versions?.length || 0
    const prev = prevVerCount.current[a.id] ?? 0
    if (vLen > prev) {
      setPatchMeta({ id: a.id, at: Date.now() })
      const timer = setTimeout(() => {
        setPatchMeta((cur) => (cur.id === a.id ? { id: '', at: 0 } : cur))
      }, 760)
      prevVerCount.current[a.id] = vLen
      return () => clearTimeout(timer)
    }
    prevVerCount.current[a.id] = vLen
  }, [a?.id, a?.versions?.length])

  function edit(p) {
    change((x) => ({ rows: x.rows.map((r) => (r.id === a.id && !r.done ? { ...r, ...p } : r)) }))
    ask(null)
    setCopyMode('')
  }

  function select(id) {
    change({ active: id })
    ask(null)
    setCopyMode('')
    fail('')
  }

  E(() => {
    let live = true
    if (draft)
      post('/api/hub/check', { text: draft })
        .then((d) => {
          if (live) check({ ...d, text: draft })
        })
        .catch(() => {
          if (live) fail('暂时无法检查用语')
        })
    return () => {
      live = false
    }
  }, [draft])

  E(() => {
    document.querySelector('.queue .picked')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [a?.id])

  const [startTask,progress]=useTaskProgress()
  async function ingest(data, csv = false, localOnly = false) {
    if (lock.current || busy) return
    lock.current = true
    const advance=startTask('解析评价','分类','整理队列')
    try {
      const entries = typeof data === 'string' ? parse(data, csv) : data
      if (!entries.length || entries.length > 50 || entries.some((r) => !r.text?.trim()))
        throw Error('请导入 1 至 50 条评价，CSV 需包含 text 或「评价」列。')
      phase({ phase: 'calling_tool', label: '正在分类 ' + entries.length + ' 条', look: 'sonar' })
      const list = entries.map(({ text, stars }) => ({ id: crypto.randomUUID(), text: scrub(text), stars }))
      advance()
      const { reviews: result } = await post('/api/reviews/batch-classify', {
        reviews: list,
        local: localOnly || !configured,
      })
      advance()
      const next = result
        .map((r, i) => ({
          ...r,
          localOnly,
          channel: entries[i].channel || '外卖门店导入',
          time: entries[i].time || '',
          tone: '诚恳',
          versions: [],
          draft: '',
        }))
        .sort(sort)
      set('all')
      search('')
      ask(null)
      onImport(next)
      advance()
    } catch (e) {
      advance(e.message)
      showError(e.message)
    } finally {
      lock.current = false
    }
  }

  const demo = () => ingest(reviews, false, true)
  useImperativeHandle(desk, () => ({ ingest, demo }))

  function batchDraftGood() {
    change((x) => ({
      rows: (x.rows || []).map((r) => {
        if (r.done || r.category !== 'good' || r.draft?.trim()) return r
        const text = localDraft(r)
        return { ...r, draft: text, versions: [...new Set([...(r.versions || []), text])] }
      }),
    }))
  }

  async function finish() {
    if (!valid || a.done || pending || busy) return
    if (a.category === 'bad' && second !== a.id) {
      ask(a.id)
      return
    }
    const finishStep=startTask('核对回复','登记定稿')
    save(true)
    fail('')
    try {
      const saved = await post('/api/reviews/confirm', {
        sessionKey,
        review: a,
        reply: draft,
        confirmed: true,
        second: second === a.id,
      })
      finishStep()
      const next = rows.find((r) => r.id !== a.id && !r.done) || all.find((r) => r.id !== a.id && !r.done)
      if (!rows.includes(next)) {
        set('all')
        search('')
      }
      change({
        rows: all.map((r) => (r.id === a.id ? { ...r, done: saved.at } : r)),
        active: next?.id || a.id,
      })
      ask(null)
      setCopyMode('');finishStep()
    } catch (e) {
      finishStep(e.message);fail(e.message)
      ask(a.id)
    } finally {
      save(false)
    }
  }

  async function clipboard(mode = 'plain') {
    if (!valid || !a.done) return
    try {
      const outText = mode === 'platform' ? formatPlatformReply(draft, a.category) : draft
      await navigator.clipboard.writeText(outText)
      setCopyMode(mode)
      setTimeout(() => setCopyMode(''), 1800)
    } catch {
      fail('无法访问剪贴板，请选中文字复制。')
    }
  }

  async function exportCSV() {
    const nextExport=startTask('读取定稿','导出表格')
    try {
      const r = await fetch('/api/reviews/export.csv', { headers: { 'X-Session-Key': sessionKey } })
      if (!r.ok) throw Error()
      nextExport();download('店主定稿.csv', await r.blob());nextExport()
    } catch {
      nextExport('导出失败')
      fail('导出失败，请重试。')
    }
  }

  E(() => {
    const key = (e) => {
      if (
        !document.querySelector('.desk')?.getClientRects().length ||
        getComputedStyle(document.querySelector('.desk')).visibility === 'hidden' ||
        e.isComposing ||
        e.repeat ||
        pending ||
        document.querySelector('dialog[open]')
      )
        return
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault()
        finish()
        return
      }
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.ctrlKey || e.altKey || e.metaKey) return
      const k = e.key.toLowerCase(),
        i = rows.findIndex((r) => r.id === a?.id)
      if (k === 'c') clipboard('plain')
      if (['j', 'k'].includes(k) && rows.length)
        select(rows[(i + (k === 'j' ? 1 : -1) + rows.length) % rows.length].id)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  function applyFilter(v, term) {
    set(v)
    search(term)
    select(
      all.find(
        (r) =>
          (v === 'all' || (v === 'done' ? r.done : r.category === v && !r.done)) &&
          [r.text, ...r.issues].join(' ').includes(term),
      )?.id,
    )
  }

  const pendingBad = all.filter((r) => r.category === 'bad' && !r.done)
  const undraftedGood = all.filter((r) => r.category === 'good' && !r.done && !r.draft?.trim())

  // Linear 风格分组构建（差评置顶粘性标头 -> 中评 -> 好评 -> 已核定归档）
  const groupDefs = [
    { key: 'bad', title: '需立即跟进 · 差评', match: (r) => !r.done && r.category === 'bad', cls: 'is-bad' },
    { key: 'neutral', title: '待回应建议 · 中评', match: (r) => !r.done && r.category === 'neutral', cls: '' },
    { key: 'good', title: '街坊认可 · 好评', match: (r) => !r.done && r.category === 'good', cls: '' },
    { key: 'done', title: '已核定锁定台账', match: (r) => !!r.done, cls: '' },
  ]
  const groupedSections = groupDefs
    .map((g) => ({ ...g, items: rows.filter(g.match) }))
    .filter((g) => g.items.length > 0)

  const sopLine = a
    ? a.issues
        .map((iss) => SOP_ACTIONS[iss])
        .filter(Boolean)
        .slice(0, 2)
        .join('；')
    : ''

  return (
    <div className="desk">
      {progress}
      <input
        hidden
        ref={f}
        type="file"
        accept=".txt,.csv"
        onChange={async (e) => {
          const file = e.target.files[0]
          e.target.value = ''
          if (file) ingest(await file.text(), /\.csv$/i.test(file.name))
        }}
      />
      {!all.length ? (
        <div className="empty">
          <svg width="112" height="90" viewBox="0 0 112 90" fill="none" stroke="#929999" strokeWidth="1.2">
            <g transform="rotate(-12 45 46)">
              <rect x="13" y="16" width="63" height="48" rx="6" fill="#f1f3f2" />
              <path d="M23 27h40M23 34h28" />
            </g>
            <rect x="31" y="28" width="68" height="48" rx="6" fill="#fff" />
            <path d="M41 52h43M41 59h31" />
            {[0, 1, 2, 3, 4].map((n) => (
              <circle cx={44 + 10 * n} cy="40" r="2.4" fill="#c8102e" stroke="none" key={n} />
            ))}
          </svg>
          <h2>从一条评价开始</h2>
          <p>每行一条，单次最多 50 条 · 自动隐藏手机号与门牌隐私</p>
          <button className="line" onClick={() => f.current.click()}>
            <IPlus />
            导入 CSV 或 TXT
          </button>
          <button onClick={demo} disabled={busy}>
            试用 50 条示例评价 →
          </button>
        </div>
      ) : (
        <>
          {pendingBad.length > 0 && (
            <div className="urgent-bar" role="status">
              <span>
                差评即时预警：共 <b>{pendingBad.length}</b> 条待店主优先核对承诺后定稿
                {pendingBad.some((x) => x.issues.includes('异物')) ? '（含食安留样高优单）' : ''}
              </span>
              <button
                type="button"
                onClick={() => {
                  set('bad')
                  select(pendingBad[0].id)
                }}
              >
                定位首条差评 →
              </button>
            </div>
          )}

          <div className="filters">
            {Object.entries({ all: '全部', ...labels, done: '已定稿' }).map(([k, v]) => (
              <button className={k === filter ? 'current' : ''} key={k} onClick={() => applyFilter(k, q)}>
                {v}{' '}
                <small>
                  {
                    all.filter((r) => k === 'all' || (k === 'done' ? r.done : r.category === k && !r.done))
                      .length
                  }
                </small>
              </button>
            ))}
            <span className="stretch" />
            {undraftedGood.length > 0 && (
              <button
                type="button"
                title="仅预填好评草稿，仍须店主逐条人工确认定稿"
                onClick={batchDraftGood}
              >
                预填好评草稿 ({undraftedGood.length})
              </button>
            )}
            <button onClick={() => f.current.click()}>导入</button>
            <button onClick={exportCSV} disabled={!all.some((r) => r.done)}>
              导出 CSV
            </button>
          </div>

          <div className="split">
            <div className="leftQueue">
              <label className="query">
                <ISearch size={15} />
                <input
                  placeholder="按菜名、问题标签筛选"
                  value={q}
                  onChange={(e) => applyFilter(filter, e.target.value)}
                />
                <kbd>J / K</kbd>
              </label>

              <div className="queue">
                {groupedSections.map((group) => (
                  <React.Fragment key={group.key}>
                    <div className={`queue-group-head ${group.cls}`}>
                      <span>{group.title}</span>
                      <span>{group.items.length}</span>
                    </div>
                    {group.items.map((r, i) => {
                      const isPicked = r.id === a?.id
                      const isPatched = patchMeta.id === r.id
                      const isHazard = !r.done && r.issues.includes('异物')
                      return (
                        <button
                          key={r.id}
                          title={r.text}
                          className={[
                            isPicked ? 'picked' : '',
                            isPatched ? 'is-patched-row' : '',
                            isHazard ? 'is-hazard' : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                          onClick={() => select(r.id)}
                        >
                          <i
                            className={r.done ? 'good' : r.category}
                            style={{ animationDelay: Math.min(i, 16) * 16 + 'ms' }}
                          />
                          <span>{r.text}</span>
                          <small>{r.done ? '✓' : r.issues[0] || labels[r.category]}</small>
                        </button>
                      )
                    })}
                  </React.Fragment>
                ))}
              </div>
            </div>

            {!a ? (
              <p className="empty">没有匹配的评价</p>
            ) : (
              <article>
                <div className="original">
                  <div className="meta">
                    <span>{a.channel}</span>
                    <span>·</span>
                    <span>{a.stars ? '★'.repeat(a.stars) + '☆'.repeat(5 - a.stars) : labels[a.category]}</span>
                    {a.time && <span>· {a.time}</span>}
                    <span className="stretch" />
                    {a.done && <span className="lock-tag">防篡改已锁定，不可修改</span>}
                  </div>
                  <blockquote>
                    {a.text
                      .split(/(\[[^\]]*已隐藏\])/g)
                      .map((t, i) => (i % 2 ? <mark key={i}>{t}</mark> : t))}
                  </blockquote>
                  <div className="meta">
                    <span>识别标签：{a.issues.join(' · ') || labels[a.category]}</span>
                    <span>/</span>
                    <span>{a.source}</span>
                  </div>
                  {sopLine && (
                    <div className="sop-hint">
                      <b>后厨整改建议（仅店主可见）：</b>
                      {sopLine}
                    </div>
                  )}
                </div>

                <div className={`editor ${patchMeta.id === a.id ? 'is-patched-editor' : ''}`}>
                  <div className="actions">
                    <b>{a.done ? '店主已核定台账正文' : '公开回复草稿'}</b>
                    {a.versions?.length > 0 && (
                      <select
                        aria-label="历史版本"
                        disabled={!!a.done}
                        value={a.versions.indexOf(draft)}
                        onChange={(e) => edit({ draft: a.versions[e.target.value] })}
                      >
                        <option value="-1" disabled>
                          手改
                        </option>
                        {a.versions.map((_, i) => (
                          <option value={i} key={i}>
                            v{i + 1}
                          </option>
                        ))}
                      </select>
                    )}
                    <span className="stretch" />
                    {!a.done &&
                      ['诚恳', '简短', '街坊'].map((t) => (
                        <button
                          key={t}
                          className={a.tone === t ? 'current' : ''}
                          onClick={() => edit({ tone: t })}
                        >
                          {t}
                        </button>
                      ))}
                  </div>

                  <textarea
                    aria-label="店主回复"
                    readOnly={!!a.done || pending}
                    maxLength={1200}
                    value={draft}
                    onChange={(e) => edit({ draft: e.target.value })}
                    placeholder={
                      configured
                        ? '可直接写回复，或点击下方起草（定稿前禁止复制外发）。'
                        : '暂未连接在线生成，请在此填写或手动起草。'
                    }
                  />

                  {err && <p className="warn">{err}</p>}
                  {checked?.text === draft && checked.hits.length > 0 && (
                    <p className="warn">合规检查 · 请修改：{checked.hits.join('、')}</p>
                  )}

                  {second === a.id ? (
                    <div className="actions confirm">
                      <span>差评二次核对：确认回复中的核查动作真实可兑现，且无诱导改评承诺？</span>
                      <span className="stretch" />
                      <button onClick={() => ask(null)}>返回修改</button>
                      <button disabled={pending || !valid} className="line" onClick={finish}>
                        确认锁定记入台账
                      </button>
                    </div>
                  ) : (
                    <div className="actions end">
                      <small>{draft.length} 字</small>
                      {!a.done && (
                        <button
                          disabled={busy}
                          onClick={() => {
                            const text = localDraft(a)
                            edit({
                              draft: text,
                              versions: [...new Set([...(a.versions || []), draft, text].filter(Boolean))],
                            })
                          }}
                        >
                          手动起草
                        </button>
                      )}
                      {configured && !a.done && (
                        <button
                          disabled={busy}
                          onClick={() =>
                            chat(
                              '请用' + a.tone + '的语气' + (draft ? '重写' : '起草') + '当前评价的回复。',
                              a,
                              true,
                            )
                          }
                        >
                          {draft ? '在线重写' : '在线起草'}
                        </button>
                      )}
                      <span className="stretch" />
                      <button
                        title="定稿后可复制纯正文"
                        disabled={!valid || !a.done}
                        onClick={() => clipboard('plain')}
                      >
                        {copyMode === 'plain' ? (
                          <span className="copy-ok-badge">
                            <ICheck size={13} /> 已复制正文
                          </span>
                        ) : (
                          '复制 C'
                        )}
                      </button>
                      <button
                        title="复制美团/饿了么商家后台单段标准格式"
                        disabled={!valid || !a.done}
                        onClick={() => clipboard('platform')}
                      >
                        {copyMode === 'platform' ? (
                          <span className="copy-ok-badge">
                            <ICheck size={13} /> 已复制美团/饿了么格式
                          </span>
                        ) : (
                          '美团/饿了么格式'
                        )}
                      </button>
                      {a.done ? (
                        <small className="lock-tag">✓ 已定稿</small>
                      ) : (
                        <button className="line" disabled={!valid || busy || pending} onClick={finish}>
                          确认定稿 →
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            )}
          </div>
        </>
      )}
    </div>
  )
}
