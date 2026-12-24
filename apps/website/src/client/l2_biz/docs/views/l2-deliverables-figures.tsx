import { ArrowRight, FileCheck, FileText, Images, ListChecks } from 'lucide-react'
import type { ReactElement } from 'react'
import base from './l2-background-tasks-figures.module.css'
import styles from './l2-deliverables-figures.module.css'

export function DeliverablesEffect(): ReactElement {
  return (
    <figure className={base.effect} aria-label="会话文件作用示意">
      <div className={base.figureTitle}>
        从聊天回复找到相关文件<span>轻舟项目 · 示意</span>
      </div>
      <div className={`${base.flow} ${styles.effectFlow}`}>
        <div>
          <FileCheck size={22} aria-hidden="true" />
          <strong>助手引用文件</strong>
          <span>报告 · HTML · 图片</span>
        </div>
        <ArrowRight className={base.flowArrow} size={18} aria-hidden="true" />
        <div>
          <ListChecks size={22} aria-hidden="true" />
          <strong>自动收集</strong>
          <span>检查文件类型，合并重复路径</span>
        </div>
        <ArrowRight className={base.flowArrow} size={18} aria-hidden="true" />
        <div>
          <Images size={22} aria-hidden="true" />
          <strong>集中预览</strong>
          <span>当前分支的会话文件</span>
        </div>
      </div>
      <figcaption className={base.note}>只收集助手回复中引用的本地文件和目录。</figcaption>
    </figure>
  )
}

export function DeliverablesPrinciple(): ReactElement {
  return (
    <figure className={styles.principle} aria-label="会话文件原理示意">
      <FileText size={18} aria-hidden="true" />
      <div>
        <strong>文件保留在原处</strong>
        <span>清单从会话记录恢复，预览时读取原路径的内容。</span>
      </div>
    </figure>
  )
}

export function DeliverablesConfig(): ReactElement {
  return (
    <figure className={base.config} aria-label="会话文件引用示意">
      <div className={base.figureTitle}>
        会话文件的标题和路径<span>轻舟项目 · 示例</span>
      </div>
      <div className={styles.itemsHeader}>
        <code>[任务总览页面](./output/overview.html)</code>
      </div>
      <dl className={base.parameters}>
        <div>
          <dt>文件路径</dt>
          <dd>
            <code>output/overview.html</code>
            <span>支持相对路径或服务端绝对路径</span>
          </dd>
        </div>
        <div>
          <dt>标题</dt>
          <dd>
            <strong>任务总览页面</strong>
            <span>没有链接文字时显示文件名</span>
          </dd>
        </div>
      </dl>
      <figcaption className={base.note}>图片说明也可以作为标题。</figcaption>
    </figure>
  )
}
