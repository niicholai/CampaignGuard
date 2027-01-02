import { describe, expect, it } from 'vitest'
import {
  HTML_PREVIEW_ALLOWED_TAGS,
  HTML_PREVIEW_MAX_LENGTH,
  HTML_PREVIEW_MAX_NODES,
  SYNTHETIC_PREVIEW_RECIPIENT,
  previewHtmlDocument,
  renderHtmlPreview,
} from '../src/html-preview.js'

function countTreeNodes(nodes) {
  let count = 0
  for (const node of nodes) {
    count += 1
    if (node.children) count += countTreeNodes(node.children)
  }
  return count
}

function walk(nodes, visit) {
  for (const node of nodes) {
    visit(node)
    if (node.children) walk(node.children, visit)
  }
}

function collectTags(nodes) {
  const tags = []
  walk(nodes, (node) => {
    if (node.type === 'element') tags.push(node.tag)
  })
  return tags
}

function collectText(nodes) {
  const parts = []
  walk(nodes, (node) => {
    if (node.type === 'text') parts.push(node.text)
  })
  return parts.join('')
}

function collectAttributes(nodes) {
  const attributes = []
  walk(nodes, (node) => {
    if (node.type === 'element' && node.attributes) {
      for (const [name, value] of Object.entries(node.attributes)) {
        attributes.push([node.tag, name, value])
      }
    }
  })
  return attributes
}

function createMockDocument() {
  const created = []
  const makeNode = (kind, value) => {
    const node = {
      kind,
      value,
      children: [],
      attributes: {},
      className: '',
      append(...items) {
        for (const item of items) {
          if (item.kind === 'fragment') {
            node.children.push(...item.children)
          } else {
            node.children.push(item)
          }
        }
      },
      setAttribute(name, attrValue) {
        node.attributes[name] = attrValue
      },
    }
    created.push(node)
    return node
  }
  const doc = {
    createElement(tag) {
      return makeNode('element', tag)
    },
    createTextNode(text) {
      return makeNode('text', text)
    },
    createDocumentFragment() {
      return makeNode('fragment', '#fragment')
    },
  }
  return { doc, created }
}

describe('Safe inert HTML preview', () => {
  it('keeps the documented formatting and layout allowlist', () => {
    const source =
      '<h1>Title</h1><h2>Sub</h2><h3>Small</h3><h4>Tiny</h4><p>Hello <strong>bold</strong> <b>b</b> <em>em</em> <i>i</i> <u>u</u> <s>s</s> <small>sm</small> <code>c</code> <span>sp</span><br>after</p><hr><div><blockquote>Quote</blockquote><ul><li>One</li><li>Two</li></ul><ol start="3"><li>Three</li></ol></div><table><caption>Cap</caption><thead><tr><th>H</th></tr></thead><tbody><tr><td colspan="2">Cell</td></tr></tbody><tfoot><tr><td>F</td></tr></tfoot></table><pre>pre</pre>'
    const result = previewHtmlDocument(source)
    expect(result.ok).toBe(true)
    expect(result.empty).toBe(false)
    const tags = collectTags(result.nodes)
    for (const tag of [
      'h1',
      'h2',
      'h3',
      'h4',
      'p',
      'strong',
      'b',
      'em',
      'i',
      'u',
      's',
      'small',
      'code',
      'span',
      'br',
      'hr',
      'div',
      'blockquote',
      'ul',
      'ol',
      'li',
      'table',
      'caption',
      'thead',
      'tbody',
      'tfoot',
      'tr',
      'th',
      'td',
      'pre',
    ]) {
      expect(tags).toContain(tag)
      expect(HTML_PREVIEW_ALLOWED_TAGS).toContain(tag)
    }
    expect(collectText(result.nodes)).toContain('Hello bold b em i u s sm c sp')
    expect(collectAttributes(result.nodes)).toEqual(
      expect.arrayContaining([
        ['td', 'colspan', '2'],
        ['ol', 'start', '3'],
      ]),
    )
  })

  it('removes scripts, styles, embedded content, and their contents', () => {
    const source =
      '<p>Before</p><script>window.alert("x")</script><style>body{background:url(https://evil.example/x)}</style><iframe src="https://evil.example/frame">frame</iframe><object data="https://evil.example/o">obj</object><embed src="https://evil.example/e"><svg><script>alert(1)</script><text>svgtext</text></svg><math><mi>m</mi></math><textarea>text</textarea><select><option>opt</option></select><!-- comment --><p>After</p>'
    const result = previewHtmlDocument(source)
    expect(result.ok).toBe(true)
    expect(collectTags(result.nodes)).toEqual(['p', 'p'])
    const text = collectText(result.nodes)
    expect(text).toContain('Before')
    expect(text).toContain('After')
    expect(text).not.toContain('alert')
    expect(text).not.toContain('background')
    expect(text).not.toContain('frame')
    expect(text).not.toContain('svgtext')
    expect(text).not.toContain('comment')
    expect(result.stats.removedElements).toBeGreaterThanOrEqual(8)
  })

  it('drops unsupported elements and dangerous or arbitrary attributes', () => {
    const source =
      '<form action="https://evil.example/submit" method="post"><input type="password" value="x"><button onclick="steal()">Send</button><img src="https://evil.example/pixel.png" alt="pixel" onerror="steal()"><link rel="stylesheet" href="https://evil.example/a.css"><meta http-equiv="refresh" content="0;url=https://evil.example"><video src="https://evil.example/v.mp4">v</video><div id="x" style="background-image:url(https://evil.example/bg.png)" onclick="steal()" data-x="1">Safe <p class="c" dir="rtl">Text</p></div></form>'
    const result = previewHtmlDocument(source)
    expect(result.ok).toBe(true)
    expect(collectTags(result.nodes)).toEqual(['div', 'p'])
    expect(collectAttributes(result.nodes)).toEqual([])
    expect(collectText(result.nodes)).toContain('Send')
    expect(collectText(result.nodes)).toContain('Safe')
    expect(collectText(result.nodes)).toContain('Text')
    expect(result.stats.removedElements).toBeGreaterThanOrEqual(7)
  })

  it('renders links as non-navigating text with only http(s) destinations', () => {
    const source =
      '<p>Apply <a href="https://apply.example.test/bridge?utm_source=email" target="_blank">now</a> or <a href="javascript:alert(1)">bad</a> or <a href="//evil.example/x">proto</a> or <a href="/relative">rel</a>.</p>'
    const result = previewHtmlDocument(source)
    expect(result.ok).toBe(true)
    expect(collectTags(result.nodes)).toEqual(['p', 'span', 'span', 'span', 'span', 'span'])
    expect(collectAttributes(result.nodes)).toEqual([])
    const text = collectText(result.nodes)
    expect(text).toContain('Apply now [link: https://apply.example.test/bridge?utm_source=email]')
    expect(text).toContain('bad')
    expect(text).toContain('proto')
    expect(text).toContain('rel')
    expect(text).not.toContain('javascript:')
    expect(text).not.toContain('evil.example')
    expect(result.stats.neutralizedLinks).toBe(4)
    for (const node of result.nodes) {
      expect(node.tag).not.toBe('a')
    }
  })

  it('treats escaped markup as literal text and decodes basic entities', () => {
    const result = previewHtmlDocument(
      '<p>&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;quoted&quot; &#39;apos&#39; &#x41;</p>',
    )
    expect(result.ok).toBe(true)
    expect(collectTags(result.nodes)).toEqual(['p'])
    const text = collectText(result.nodes)
    expect(text).toContain('<script>alert(1)</script>')
    expect(text).not.toContain('&lt;')
    expect(text).toContain('& "quoted" \'apos\' A')
  })

  it('fills first-name merge tokens with a synthetic recipient value', () => {
    const result = previewHtmlDocument(
      '<p>Hi {{first_name}} and {{ first_name | Friend }} and {{other_field}}</p>',
    )
    expect(result.ok).toBe(true)
    const name = SYNTHETIC_PREVIEW_RECIPIENT.firstName
    const text = collectText(result.nodes)
    expect(text).toBe(`Hi ${name} and ${name} and {{other_field}}`)
  })

  it('supports a custom synthetic recipient without changing source semantics', () => {
    const result = previewHtmlDocument('<p>Hi {{first_name}}</p>', {
      recipient: { firstName: 'Jordan' },
    })
    expect(collectText(result.nodes)).toBe('Hi Jordan')
  })

  it('balances unclosed and mismatched tags and ignores comments or doctypes', () => {
    const source =
      '<!DOCTYPE html><p>Open <strong>bold <em>both</p>text</strong><ul><li>a<li>b</ul><div>tail'
    const result = previewHtmlDocument(source)
    expect(result.ok).toBe(true)
    const tags = collectTags(result.nodes)
    expect(tags).toEqual(['p', 'strong', 'em', 'ul', 'li', 'li', 'div'])
    const text = collectText(result.nodes)
    expect(text).toContain('Open bold both')
    expect(text).toContain('tail')
  })

  it('closes optional table end tags into sibling rows and cells', () => {
    const result = previewHtmlDocument(
      '<table><tr><td>First<tr><td>Second</table>',
    )
    expect(result.ok).toBe(true)
    const table = result.nodes[0]
    expect(table.tag).toBe('table')
    expect(table.children).toHaveLength(2)
    const rows = table.children.filter((node) => node.tag === 'tr')
    expect(rows).toHaveLength(2)
    for (const [row, expectedText] of [
      [rows[0], 'First'],
      [rows[1], 'Second'],
    ]) {
      expect(row.children).toHaveLength(1)
      expect(row.children[0].tag).toBe('td')
      expect(row.children[0].children).toHaveLength(1)
      expect(row.children[0].children[0].text).toBe(expectedText)
    }
  })

  it('closes an open cell and its descendants when a sibling cell starts', () => {
    const result = previewHtmlDocument(
      '<table><tr><td><p>First<td>Second</table>',
    )
    expect(result.ok).toBe(true)
    const table = result.nodes[0]
    expect(table.tag).toBe('table')
    expect(table.children).toHaveLength(1)
    const row = table.children[0]
    expect(row.tag).toBe('tr')
    expect(row.children.map((node) => node.tag)).toEqual(['td', 'td'])
    const [firstCell, secondCell] = row.children
    expect(collectText([firstCell])).toBe('First')
    expect(collectText([secondCell])).toBe('Second')
    expect(firstCell.children.map((node) => node.tag)).toEqual(['p'])
    expect(secondCell.children).toEqual([{ type: 'text', text: 'Second' }])
  })

  it('preserves nested tables when optional tags close cells', () => {
    const result = previewHtmlDocument(
      '<table><tr><td><table><tr><td>Inner<tr><td>Second inner</table><p>Outer<td>Second</table>',
    )
    expect(result.ok).toBe(true)
    const outerTable = result.nodes[0]
    const outerRow = outerTable.children[0]
    expect(outerRow.children.map((node) => node.tag)).toEqual(['td', 'td'])
    const [firstCell, secondCell] = outerRow.children
    const nestedTable = firstCell.children.find((node) => node.tag === 'table')
    expect(nestedTable).toBeTruthy()
    expect(nestedTable.children).toHaveLength(2)
    for (const [row, expected] of [
      [nestedTable.children[0], 'Inner'],
      [nestedTable.children[1], 'Second inner'],
    ]) {
      expect(row.children).toHaveLength(1)
      expect(collectText([row.children[0]])).toBe(expected)
    }
    expect(collectText([secondCell])).toBe('Second')
  })

  it('preserves trailing slashes in unquoted link destinations', () => {
    const result = previewHtmlDocument(
      '<a href=https://example.test/folder/>Open folder</a>',
    )
    expect(result.ok).toBe(true)
    expect(collectTags(result.nodes)).toEqual(['span', 'span'])
    expect(collectAttributes(result.nodes)).toEqual([])
    const text = collectText(result.nodes)
    expect(text).toBe('Open folder [link: https://example.test/folder/]')
    expect(text.indexOf('Open folder')).toBeLessThan(text.indexOf('[link:'))
    expect(result.stats.neutralizedLinks).toBe(1)
  })

  it('enforces the node budget across rendered nodes including link destinations', () => {
    const linkCount = 3000
    const source = '<a href=https://a/>x</a>'.repeat(linkCount)
    expect(source.length).toBeLessThan(HTML_PREVIEW_MAX_LENGTH)
    const result = previewHtmlDocument(source)
    expect(result.ok).toBe(true)
    expect(countTreeNodes(result.nodes)).toBeLessThanOrEqual(
      HTML_PREVIEW_MAX_NODES,
    )
    expect(countTreeNodes(result.nodes)).toBe(HTML_PREVIEW_MAX_NODES)
    expect(result.stats.removedElements).toBeGreaterThan(0)
    expect(result.stats.neutralizedLinks).toBe(linkCount)
  })

  it('rejects oversized pasted HTML and treats blank input as empty', () => {
    const tooLong = previewHtmlDocument(`<p>${'a'.repeat(HTML_PREVIEW_MAX_LENGTH)}</p>`)
    expect(tooLong.ok).toBe(false)
    expect(tooLong.nodes).toEqual([])
    expect(tooLong.error).toContain('too long')

    const blank = previewHtmlDocument('   \n  ')
    expect(blank.ok).toBe(true)
    expect(blank.empty).toBe(true)
    expect(blank.nodes).toEqual([])
  })

  it('renders allowlisted DOM nodes with text nodes and safe numeric attributes only', () => {
    const result = previewHtmlDocument(
      '<table><tr><td colspan="2" onclick="x" style="color:red">Hi <a href="https://apply.example.test/x">link</a></td></tr></table>',
    )
    const { doc, created } = createMockDocument()
    const container = {
      children: [],
      replaceChildren() {
        this.children = []
      },
      append(...items) {
        this.children.push(...items)
      },
    }
    renderHtmlPreview(container, result, doc)
    expect(container.children).toHaveLength(1)
    const elements = created.filter((node) => node.kind === 'element')
    const tags = elements.map((node) => node.value)
    for (const tag of tags) {
      expect(HTML_PREVIEW_ALLOWED_TAGS).toContain(tag)
    }
    expect(tags).not.toContain('a')
    expect(tags).not.toContain('script')
    expect(tags).not.toContain('img')
    expect(
      elements.every((node) =>
        Object.keys(node.attributes).every((name) =>
          ['colspan', 'rowspan', 'start'].includes(name),
        ),
      ),
    ).toBe(true)
    for (const element of elements) {
      expect(element.attributes.src).toBeUndefined()
      expect(element.attributes.href).toBeUndefined()
      expect(element.attributes.style).toBeUndefined()
    }
    const textNodes = created.filter((node) => node.kind === 'text')
    expect(textNodes.map((node) => node.value).join('')).toContain(
      'Hi link [link: https://apply.example.test/x]',
    )
  })
})
