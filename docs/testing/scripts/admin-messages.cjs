const { randomUUID } = require('node:crypto')
const {
  DB, adminLogin, get, hasMarker, listTables, login, post, record, sql, sqlNum, summary, verifyApiTargetsSqlDb,
} = require('./lib.cjs')

const path = '/admin/messages'
const isError = (reply, status, code) => reply.status === status && reply.code === code

async function main() {
  if (!/^[a-z0-9_]+$/i.test(DB) || !hasMarker(listTables(DB))) {
    throw new Error('请先用 init.cjs 初始化专用测试库。')
  }
  await verifyApiTargetsSqlDb()
  const [admin, recipient, otherUser] = await Promise.all([adminLogin(), login('2023001'), login('2023002')])
  if (!admin || !recipient || !otherUser) throw new Error('管理员或种子用户登录失败。')

  const marker = 'it-msg-' + randomUUID()
  const titlePrefix = marker + '%_'
  const title = titlePrefix + '📦'.repeat(128 - titlePrefix.length)
  const content = '文'.repeat(499) + '📦'
  const body = { recipient_user_id: 1, title: ' ' + title + ' ', content: ' ' + content + ' ' }
  const list = (params = {}) => get(path + '?' + new URLSearchParams(params), { token: admin })
  const send = (payload) => post(path, { token: admin, body: payload })
  const fixture = `LOCATE('${marker}', title) > 0 AND order_id IS NULL`

  try {
    const unauthenticated = await Promise.all([get(path), post(path, { body })])
    const forbidden = await Promise.all([get(path, { token: recipient }), post(path, { token: recipient, body })])
    record('MSG-05 读取与发送均要求管理员凭证',
      unauthenticated.every((r) => isError(r, 401, 40101)) && forbidden.every((r) => isError(r, 403, 40301)))

    const initial = await list()
    record('MSG-05 默认分页与后台消息字段', initial.code === 0 && initial.data?.page === 1 &&
      initial.data.page_size === 10 && initial.data.total === sqlNum('SELECT COUNT(*) FROM user_message') &&
      initial.data.list.some((row) => row.recipient_user_id === 1 && row.recipient === '小明') &&
      initial.data.list.every((row) => 'order_id' in row && row.read === (row.read_at !== null) &&
        row.created_at.endsWith('+08:00')))

    const byName = await list({ keyword: ' 小明 ' })
    const byLogin = await list({ keyword: 'xiaoming' })
    const byId = await list({ keyword: '1' })
    const recipientTotal = sqlNum('SELECT COUNT(*) FROM user_message WHERE recipient_user_id = 1')
    record('MSG-05 按显示名、登录名或 ID 查找接收人',
      [byName, byLogin].every((r) => r.code === 0 && r.data?.total === recipientTotal &&
        r.data.list.every((row) => row.recipient_user_id === 1)) &&
      byId.data?.list.some((row) => row.recipient_user_id === 1))

    const invalidFilters = await Promise.all([
      list({ read_state: 'other' }), list({ page: 0 }), list({ page: 'abc' }),
      list({ page_size: 51 }), list({ keyword: '长'.repeat(129) }),
    ])
    record('MSG-05 非法筛选或分页返回 40001', invalidFilters.every((r) => isError(r, 400, 40001)))

    const invalidPayloads = [
      undefined, null, [], {}, { ...body, order_id: 1 }, { ...body, recipient_user_id: 0 },
      { ...body, recipient_user_id: 1.5 }, { ...body, recipient_user_id: '1' },
      { ...body, recipient_user_id: 100000000000000000000 }, { ...body, title: 12 },
      { ...body, title: '　 ' }, { ...body, title: '📦'.repeat(129) },
      { ...body, content: null }, { ...body, content: '\t\n' }, { ...body, content: '文'.repeat(501) },
    ]
    const badPayloads = await Promise.all(invalidPayloads.map(send))
    record('MSG-06 非法类型、缺字段、额外字段、空白与长度校验',
      badPayloads.every((r) => isError(r, 400, 40001)))

    const invalidRecipient = (id) => send({ ...body, recipient_user_id: id })
    const adminId = sqlNum("SELECT MIN(id) FROM user_account WHERE role = 'ADMIN'")
    const nonexistentId = sqlNum('SELECT MAX(id) + 1000 FROM user_account')
    sql(`INSERT INTO user_account (login_name, password_hash, display_name, role, status)
         SELECT '${marker}', password_hash, '停用夹具', 'USER', 'DISABLED' FROM user_account WHERE id = 1`)
    const disabledId = sqlNum(`SELECT id FROM user_account WHERE login_name = '${marker}'`)
    const badRecipients = await Promise.all([adminId, nonexistentId, disabledId].map(invalidRecipient))
    record('MSG-06 管理员、未知用户及停用用户均不可接收',
      badRecipients.every((r) => isError(r, 404, 40401)) &&
      sqlNum(`SELECT COUNT(*) FROM user_message WHERE ${fixture}`) === 0)

    const sent = await Promise.all([send(body), send(body)])
    const ids = sent.map((r) => r.data?.message_id)
    record('MSG-06 并发提交各自产生一条定向通知',
      sent.every((r) => r.status === 200 && r.code === 0 && r.data?.recipient_user_id === 1 &&
        r.data.created_at.endsWith('+08:00') && Number.isSafeInteger(r.data.message_id)) &&
      new Set(ids).size === 2 &&
      sqlNum(`SELECT COUNT(*) FROM user_message WHERE ${fixture} AND recipient_user_id = 1 AND read_at IS NULL`) === 2)

    const [first, second, beyond, wildcard] = await Promise.all([
      list({ keyword: titlePrefix, read_state: 'unread', page_size: 1 }),
      list({ keyword: titlePrefix, read_state: 'unread', page_size: 1, page: 2 }),
      list({ keyword: titlePrefix, page_size: 1, page: 2147483647 }),
      list({ keyword: titlePrefix + '%' }),
    ])
    const rows = [first.data?.list?.[0], second.data?.list?.[0]]
    const expectedOrder = sent.map((r) => r.data).sort((a, b) =>
      b.created_at.localeCompare(a.created_at) || b.message_id - a.message_id).map((row) => row.message_id)
    record('MSG-05 筛选、字面关键词、稳定倒序及超页',
      JSON.stringify(rows.map((row) => row?.message_id)) === JSON.stringify(expectedOrder) &&
      rows.every((row) => row.title === title && row.content === content && row.recipient === '小明' &&
        row.order_id === null && row.read === false && row.read_at === null) &&
      first.data.total === 2 && second.data.total === 2 && beyond.data?.total === 2 &&
      beyond.data.list.length === 0 && wildcard.data?.total === 0)

    const [inbox, otherInbox, otherRead] = await Promise.all([
      get('/messages?read_state=unread&page_size=50', { token: recipient }),
      get('/messages?page_size=50', { token: otherUser }),
      post(`/messages/${ids[0]}/read`, { token: otherUser }),
    ])
    record('MSG-07 指定用户收到通知，其他用户不可见也不可标记',
      ids.every((id) => inbox.data?.list.some((row) => row.message_id === id && row.title === title)) &&
      otherInbox.code === 0 && otherInbox.data.list.every((row) => !ids.includes(row.message_id)) &&
      isError(otherRead, 404, 40401))

    const marked = await post(`/messages/${ids[0]}/read`, { token: recipient })
    const read = await list({ keyword: titlePrefix, read_state: 'read' })
    const unread = await list({ keyword: titlePrefix, read_state: 'unread' })
    record('MSG-07 用户标记后，后台按相同的已读状态筛选',
      marked.code === 0 && read.data?.total === 1 && read.data.list[0]?.message_id === ids[0] &&
      read.data.list[0]?.read_at === marked.data?.read_at && unread.data?.total === 1 &&
      unread.data.list[0]?.message_id === ids[1])
  } finally {
    sql(`DELETE FROM user_message WHERE ${fixture};
         DELETE FROM user_account WHERE login_name = '${marker}' AND status = 'DISABLED'`)
  }
}

main().then(() => {
  process.exitCode = summary() ? 1 : 0
}).catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
