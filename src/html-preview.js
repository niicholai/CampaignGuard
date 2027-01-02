export const HTML_PREVIEW_MAX_LENGTH = 100000

export const HTML_PREVIEW_MAX_NODES = 5000

export const SYNTHETIC_PREVIEW_RECIPIENT = Object.freeze({
  firstName: 'Alex',
})

export const HTML_PREVIEW_FORMATTING_TAGS = Object.freeze([
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'small',
  'code',
  'pre',
  'span',
  'br',
])

export const HTML_PREVIEW_LAYOUT_TAGS = Object.freeze([
  'div',
  'p',
  'hr',
  'h1',
  'h2',
  'h3',
  'h4',
  'blockquote',
  'ul',
  'ol',
  'li',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'caption',
])

export const HTML_PREVIEW_ALLOWED_TAGS = Object.freeze([
  ...HTML_PREVIEW_FORMATTING_TAGS,
  ...HTML_PREVIEW_LAYOUT_TAGS,
])

export const HTML_PREVIEW_VOID_TAGS = Object.freeze(['br', 'hr'])

export const HTML_PREVIEW_BLOCK_TAGS = Object.freeze([
  'div',
  'p',
  'hr',
  'h1',
  'h2',
  'h3',
  'h4',
  'blockquote',
  'ul',
  'ol',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'caption',
])

export const HTML_PREVIEW_DROPPED_CONTENT_TAGS = Object.freeze([
  'script',
  'style',
  'template',
  'noscript',
  'noembed',
  'noframes',
  'iframe',
  'frame',
  'frameset',
  'object',
  'embed',
  'applet',
  'svg',
  'math',
  'textarea',
  'select',
  'option',
  'optgroup',
  'title',
  'head',
  'xmp',
  'plaintext',
])

const ALLOWED_TAG_SET = new Set(HTML_PREVIEW_ALLOWED_TAGS)
const VOID_TAG_SET = new Set(HTML_PREVIEW_VOID_TAGS)
const BLOCK_TAG_SET = new Set(HTML_PREVIEW_BLOCK_TAGS)
const DROPPED_CONTENT_TAG_SET = new Set(HTML_PREVIEW_DROPPED_CONTENT_TAGS)
const RAW_VOID_TAGS = new Set([
  'area',
  'base',
  'col',
  'embed',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
])
const MAX_NESTING_DEPTH = 64
const MAX_NODE_COUNT = HTML_PREVIEW_MAX_NODES
const TABLE_CELL_TAGS = new Set(['td', 'th'])
const TABLE_SECTION_TAGS = new Set(['thead', 'tbody', 'tfoot'])
const TABLE_BOUNDARY_TAGS = new Set(['table', 'thead', 'tbody', 'tfoot'])

const MERGE_FIELD_PATTERN = /\{\{([^{}\r\n]*)\}\}/g

function decodeEntities(text) {
  return String(text).replace(
    /&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g,
    (match, body) => {
      const lower = body.toLowerCase()
      if (lower === 'amp') return '&'
      if (lower === 'lt') return '<'
      if (lower === 'gt') return '>'
      if (lower === 'quot') return '"'
      if (lower === 'apos') return "'"
      if (lower === 'nbsp') return '\u00a0'
      if (lower.startsWith('#x')) {
        const code = Number.parseInt(lower.slice(2), 16)
        return safeCodePoint(code, match)
      }
      if (lower.startsWith('#')) {
        const code = Number.parseInt(lower.slice(1), 10)
        return safeCodePoint(code, match)
      }
      return match
    },
  )
}

function safeCodePoint(code, fallback) {
  if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return fallback
  try {
    return String.fromCodePoint(code)
  } catch {
    return fallback
  }
}

function substituteMergeFields(text, recipient) {
  return String(text).replace(MERGE_FIELD_PATTERN, (match, inner) => {
    const separatorIndex = inner.indexOf('|')
    const fieldName = (
      separatorIndex === -1 ? inner : inner.slice(0, separatorIndex)
    )
      .trim()
      .toLowerCase()
    if (fieldName !== 'first_name') return match
    const value = String(recipient?.firstName ?? '').trim()
    return value || match
  })
}

function parseAttributes(source) {
  const attributes = {}
  const pattern =
    /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g
  let match
  while ((match = pattern.exec(source)) !== null) {
    const name = match[1].toLowerCase()
    if (!/^[a-z][a-z0-9:-]*$/.test(name)) continue
    const value = match[2] ?? match[3] ?? match[4] ?? ''
    if (!(name in attributes)) attributes[name] = value
  }
  return attributes
}

function tokenizeHtml(source) {
  const tokens = []
  let index = 0
  const length = source.length
  while (index < length) {
    const lt = source.indexOf('<', index)
    if (lt === -1) {
      tokens.push({ type: 'text', value: source.slice(index) })
      break
    }
    if (lt > index) {
      tokens.push({ type: 'text', value: source.slice(index, lt) })
    }
    if (source.startsWith('<!--', lt)) {
      const end = source.indexOf('-->', lt + 4)
      index = end === -1 ? length : end + 3
      continue
    }
    if (source[lt + 1] === '!' || source[lt + 1] === '?') {
      const end = source.indexOf('>', lt + 2)
      index = end === -1 ? length : end + 1
      continue
    }
    if (source[lt + 1] === '/') {
      const closeMatch = /^<\/\s*([a-zA-Z][a-zA-Z0-9:-]*)/.exec(
        source.slice(lt),
      )
      if (!closeMatch) {
        tokens.push({ type: 'text', value: '<' })
        index = lt + 1
        continue
      }
      const end = source.indexOf('>', lt + closeMatch[0].length)
      tokens.push({
        type: 'close',
        name: closeMatch[1].toLowerCase(),
      })
      index = end === -1 ? length : end + 1
      continue
    }
    const openMatch = /^<\s*([a-zA-Z][a-zA-Z0-9:-]*)/.exec(source.slice(lt))
    if (!openMatch) {
      tokens.push({ type: 'text', value: '<' })
      index = lt + 1
      continue
    }
    const name = openMatch[1].toLowerCase()
    let cursor = lt + openMatch[0].length
    let quote = null
    while (cursor < length) {
      const character = source[cursor]
      if (quote) {
        if (character === quote) quote = null
      } else if (character === '"' || character === "'") {
        quote = character
      } else if (character === '>') {
        break
      }
      cursor += 1
    }
    if (cursor >= length) {
      tokens.push({ type: 'text', value: source.slice(lt) })
      index = length
      continue
    }
    const rawAttributes = source.slice(lt + openMatch[0].length, cursor)
    const rawSelfClosing = /(?:^|[\s"'])\/\s*$/.test(rawAttributes)
    const selfClosing = rawSelfClosing || RAW_VOID_TAGS.has(name)
    const attributeSource = rawSelfClosing
      ? rawAttributes.replace(/\/\s*$/, '')
      : rawAttributes
    tokens.push({
      type: 'open',
      name,
      attributes: parseAttributes(attributeSource),
      selfClosing,
    })
    index = cursor + 1
    if (
      DROPPED_CONTENT_TAG_SET.has(name) &&
      !selfClosing &&
      !(name === 'svg' || name === 'math')
    ) {
      const closePattern = new RegExp(`</\\s*${name}\\s*>`, 'i')
      const rest = source.slice(index)
      const closeMatch = closePattern.exec(rest)
      if (!closeMatch) {
        index = length
      } else {
        index += closeMatch.index + closeMatch[0].length
      }
    } else if ((name === 'svg' || name === 'math') && !selfClosing) {
      const closePattern = new RegExp(`</\\s*${name}\\s*>`, 'i')
      const rest = source.slice(index)
      const closeMatch = closePattern.exec(rest)
      if (!closeMatch) {
        index = length
      } else {
        index += closeMatch.index + closeMatch[0].length
      }
      tokens.push({ type: 'close', name })
    }
  }
  return tokens
}

function safeLinkDestination(rawValue) {
  const value = String(rawValue ?? '').trim()
  if (!value) return null
  if (!/^https?:\/\//i.test(value)) return null
  try {
    const url = new URL(value)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.href
  } catch {
    return null
  }
}

function safeNumericAttribute(name, rawValue) {
  if (name === 'colspan' || name === 'rowspan') {
    if (!/^\d{1,3}$/.test(rawValue)) return null
    const value = Number(rawValue)
    if (value < 1 || value > 100) return null
    return String(value)
  }
  if (name === 'start') {
    if (!/^-?\d{1,4}$/.test(rawValue)) return null
    return String(Number(rawValue))
  }
  return null
}

function createElementNode(tag, attributes = null) {
  const node = { type: 'element', tag, children: [] }
  if (attributes && Object.keys(attributes).length > 0) {
    node.attributes = attributes
  }
  return node
}

function sanitizedAttributes(token) {
  const attributes = {}
  if (token.name === 'td' || token.name === 'th') {
    for (const name of ['colspan', 'rowspan']) {
      if (!(name in token.attributes)) continue
      const value = safeNumericAttribute(
        name,
        String(token.attributes[name]).trim(),
      )
      if (value) attributes[name] = value
    }
  }
  if (token.name === 'ol' && 'start' in token.attributes) {
    const value = safeNumericAttribute(
      'start',
      String(token.attributes.start).trim(),
    )
    if (value) attributes.start = value
  }
  return attributes
}

export function previewHtmlDocument(source, options = {}) {
  const stats = {
    removedElements: 0,
    neutralizedLinks: 0,
  }
  const text = String(source ?? '')
  if (text.trim() === '') {
    return {
      ok: true,
      empty: true,
      nodes: [],
      stats,
      error: '',
    }
  }
  if (text.length > HTML_PREVIEW_MAX_LENGTH) {
    return {
      ok: false,
      empty: true,
      nodes: [],
      stats,
      error: `Pasted HTML is too long for the preview (${text.length} characters; limit ${HTML_PREVIEW_MAX_LENGTH}). Shorten it and try again.`,
    }
  }

  const recipient = {
    ...SYNTHETIC_PREVIEW_RECIPIENT,
    ...(options.recipient ?? {}),
  }
  const tokens = tokenizeHtml(text)
  const root = createElementNode('root')
  const stack = [{ name: null, node: root }]
  let nodeCount = 0

  const appendNode = (node) => {
    if (nodeCount >= MAX_NODE_COUNT) {
      stats.removedElements += 1
      return false
    }
    nodeCount += 1
    stack[stack.length - 1].node.children.push(node)
    return true
  }

  const appendLinkDestination = (entry) => {
    if (!entry?.linkDestination || entry.linkDestinationAppended) return
    entry.linkDestinationAppended = true
    if (nodeCount + 2 > MAX_NODE_COUNT) {
      stats.removedElements += 1
      return
    }
    nodeCount += 2
    const destinationNode = createElementNode('span')
    destinationNode.className = 'html-preview-link-destination'
    destinationNode.children.push({
      type: 'text',
      text: ` [link: ${entry.linkDestination}]`,
    })
    entry.node.children.push(destinationNode)
  }

  const closeOpenEntry = () => {
    const entry = stack.pop()
    appendLinkDestination(entry)
  }

  const closeOpenCellAndDescendants = () => {
    let boundary = 0
    for (let i = stack.length - 1; i >= 1; i -= 1) {
      const tag = stack[i].name
      if (tag === 'tr' || TABLE_BOUNDARY_TAGS.has(tag)) {
        boundary = i
        break
      }
    }
    let cellIndex = -1
    for (let i = stack.length - 1; i > boundary; i -= 1) {
      if (TABLE_CELL_TAGS.has(stack[i].name)) {
        cellIndex = i
        break
      }
    }
    if (cellIndex === -1) return
    while (stack.length > cellIndex) closeOpenEntry()
  }

  const popUntil = (name) => {
    for (let i = stack.length - 1; i >= 1; i -= 1) {
      if (stack[i].name === name) {
        for (let j = stack.length - 1; j >= i; j -= 1) {
          appendLinkDestination(stack[j])
        }
        stack.length = i
        return true
      }
    }
    return false
  }

  const topName = () => stack[stack.length - 1].name

  for (const token of tokens) {
    if (token.type === 'text') {
      const decoded = decodeEntities(token.value)
      const merged = substituteMergeFields(decoded, recipient)
      if (merged !== '') {
        appendNode({ type: 'text', text: merged })
      }
      continue
    }
    if (token.type === 'close') {
      popUntil(token.name)
      continue
    }

    const name = token.name
    if (DROPPED_CONTENT_TAG_SET.has(name)) {
      stats.removedElements += 1
      continue
    }

    if (name === 'a') {
      stats.neutralizedLinks += 1
      const destination = safeLinkDestination(token.attributes.href)
      const linkNode = createElementNode('span')
      linkNode.className = 'html-preview-link'
      if (!appendNode(linkNode)) continue
      if (!token.selfClosing && stack.length < MAX_NESTING_DEPTH) {
        stack.push({
          name: 'a',
          node: linkNode,
          linkDestination: destination,
        })
      } else if (destination) {
        appendLinkDestination({ node: linkNode, linkDestination: destination })
      }
      continue
    }

    if (!ALLOWED_TAG_SET.has(name)) {
      stats.removedElements += 1
      continue
    }

    if (BLOCK_TAG_SET.has(name) && topName() === 'p') {
      closeOpenEntry()
    }
    if (name === 'li' && topName() === 'li') {
      closeOpenEntry()
    }
    if (name === 'tr') {
      closeOpenCellAndDescendants()
      while (stack.length > 1 && topName() === 'tr') closeOpenEntry()
    }
    if (TABLE_CELL_TAGS.has(name)) {
      closeOpenCellAndDescendants()
    }
    if (TABLE_SECTION_TAGS.has(name)) {
      closeOpenCellAndDescendants()
      while (
        stack.length > 1 &&
        (topName() === 'tr' || TABLE_SECTION_TAGS.has(topName()))
      ) {
        closeOpenEntry()
      }
    }

    const attributes = sanitizedAttributes(token)
    const node = createElementNode(
      name,
      Object.keys(attributes).length > 0 ? attributes : null,
    )
    if (!appendNode(node)) continue
    if (VOID_TAG_SET.has(name) || token.selfClosing) continue
    if (stack.length >= MAX_NESTING_DEPTH) continue
    stack.push({ name, node })
  }

  for (let i = stack.length - 1; i >= 1; i -= 1) {
    appendLinkDestination(stack[i])
  }

  return {
    ok: true,
    empty: false,
    nodes: root.children,
    stats,
    error: '',
  }
}

function renderNodeInto(parent, node, doc) {
  if (node.type === 'text') {
    parent.append(doc.createTextNode(node.text))
    return
  }
  const element = doc.createElement(node.tag)
  if (node.className) element.className = node.className
  if (node.attributes) {
    for (const [name, value] of Object.entries(node.attributes)) {
      element.setAttribute(name, value)
    }
  }
  for (const child of node.children ?? []) {
    renderNodeInto(element, child, doc)
  }
  parent.append(element)
}

export function renderHtmlPreview(container, result, doc = globalThis.document) {
  container.replaceChildren()
  if (!result?.ok || result.empty) return
  const fragment = doc.createDocumentFragment()
  for (const node of result.nodes) {
    renderNodeInto(fragment, node, doc)
  }
  container.append(fragment)
}

export function createEmptyHtmlPreview() {
  return {
    source: '',
  }
}
