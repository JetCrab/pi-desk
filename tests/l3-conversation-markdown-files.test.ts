import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { StreamdownProps } from 'streamdown'
import { remarkL4Markdown } from '../src/client/l4_foundation/ui/markdown/l4-markdown-remark'
import {
  getL3ConversationFilePath,
  getL3ConversationFileTarget,
  L3_CONVERSATION_FILE_TAGS,
  remarkL3ConversationFiles
} from '../src/client/l3_modules/conversation/l3-conversation-markdown-files'

let Streamdown: (typeof import('streamdown'))['Streamdown']
let options: StreamdownProps
test.before(async () => {
  const streamdown = await import('streamdown')
  Streamdown = streamdown.Streamdown
  options = {
    plugins: { cjk: (await import('@streamdown/cjk')).cjk },
    remarkPlugins: [
      ...Object.values(streamdown.defaultRemarkPlugins),
      remarkL4Markdown,
      remarkL3ConversationFiles
    ],
    allowedTags: L3_CONVERSATION_FILE_TAGS
  }
})

function render(content: string, mode: 'streaming' | 'static'): string[] {
  const refs: string[] = []
  function record(
    kind: 'link' | 'image',
    props: { 'data-pi-file'?: string; 'data-pi-code'?: string; href?: string; src?: string | Blob }
  ): null {
    const file = props['data-pi-file']
    const target =
      typeof file === 'string'
        ? getL3ConversationFileTarget(file, !!props['data-pi-code'])?.path
        : (props.href ?? props.src)
    if (target) refs.push(`${props['data-pi-code'] ? 'code' : kind}:${target}`)
    return null
  }
  renderToStaticMarkup(
    createElement(
      Streamdown,
      {
        ...options,
        mode,
        isAnimating: mode === 'streaming',
        components: {
          a: (props) => record('link', props),
          img: (props) => record('image', props)
        }
      },
      content
    )
  )
  return refs
}

for (const mode of ['static', 'streaming'] as const) {
  test(`${mode}：项目相对路径、绝对路径和文件 URI 保留各自的定位`, () => {
    const refs = render(
      [
        '![截图](./temp/验收/图片.png)',
        '![图片](images/a.png)',
        '[说明](README.md)',
        '![图片](<D:/My Images/图 1.jpg>)',
        String.raw`[文档](C:\docs\说明.md)`,
        '[页面](/home/demo/a.html)',
        '![图片](file:///C:/temp/a%20b.png)',
        '[文档](file:///tmp/c%2520d.md)'
      ].join('\n\n'),
      mode
    )
    assert.deepEqual(refs, [
      'image:temp/验收/图片.png',
      'image:images/a.png',
      'link:README.md',
      'image:D:/My Images/图 1.jpg',
      'link:C:/docs/说明.md',
      'link:/home/demo/a.html',
      'image:C:/temp/a b.png',
      'link:/tmp/c%20d.md'
    ])
  })

  test(`${mode}：只识别正文路径，不嵌套处理链接标题和代码块`, () => {
    assert.deepEqual(
      render(
        [
          '`src/metrics.ts:128`、`config/app.json`、`index.ts:7`、`npm run dev`、`1.0.0`、`node ./test.ts`',
          '[目录](./output/)',
          '[`src/other.ts`](./src/file.ts#L2-L6)',
          '[`src/a.ts`](https://example.com/)',
          '```ts\nconst f = `src/ignore.ts`\n```'
        ].join('\n\n'),
        mode
      ),
      [
        'code:src/metrics.ts',
        'code:config/app.json',
        'code:index.ts',
        'link:output',
        'link:src/file.ts',
        'link:https://example.com/'
      ]
    )
  })

  test(`${mode}：保留网络地址，代码、未完成图片和越界相对路径不读文件`, () => {
    assert.deepEqual(
      render(
        [
          '![远程](https://example.com/image?id=10)',
          '[网站](http://example.com/)',
          '`![示例](./test.png)`',
          '```md\n[示例](./test.md)\n```',
          '![越界](./%2e%2e/test.png)',
          '![未完成](./test.png'
        ].join('\n\n'),
        mode
      ),
      ['image:https://example.com/image?id=10', 'link:http://example.com/']
    )
  })
}

test('行列、行范围不污染文件名，行内代码保留百分号和盘符', () => {
  assert.deepEqual(getL3ConversationFileTarget('D:\\repo\\a.ts:128:16', true), {
    path: 'D:/repo/a.ts',
    directory: false,
    navigation: { line: 128, column: 16 }
  })
  for (const location of [':5-12', '#L5-L12'])
    assert.deepEqual(getL3ConversationFileTarget('src/a.ts' + location, false)?.navigation, {
      line: 5,
      endLine: 12
    })
  assert.deepEqual(getL3ConversationFileTarget('./docs/', false), { path: 'docs', directory: true })
  assert.equal(getL3ConversationFileTarget('100%.md', true)?.path, '100%.md')
  assert.equal(getL3ConversationFileTarget('../escape/', false), null)
})

test('不将网络共享、其他协议和无效路径作为本地文件', () => {
  for (const path of [
    '//host/a.png',
    String.raw`\\host\a.png`,
    'file://host/a.png',
    'javascript:alert(1)',
    '%00.png',
    'a%zz.png',
    '../a.png'
  ]) {
    assert.equal(getL3ConversationFilePath(path), null, path)
  }
})
