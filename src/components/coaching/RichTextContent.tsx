import { FC, ReactNode } from 'react'
import { Linking, useWindowDimensions } from 'react-native'
import { Image } from 'expo-image'
import styled from 'styled-components/native'

/**
 * Renderer for the Contentful rich-text subset the coaching content uses:
 * paragraphs, headings 2-5, ordered/unordered lists, inline hyperlinks and
 * bold text. Embedded assets are skipped. The build-time export
 * (scripts/export-contentful.mjs) emits this shape.
 */

export type RichTextNode = {
  nodeType: string
  value?: string
  marks?: Array<{ type: string }>
  data?: {
    uri?: string
    width?: number
    height?: number
    description?: string
  }
  content?: RichTextNode[]
}

export type RichTextDocument = {
  nodeType: 'document'
  content: RichTextNode[]
}

const renderInline = (nodes: RichTextNode[] | undefined): ReactNode =>
  nodes?.map((node, index) => {
    if (node.nodeType === 'text') {
      const bold = node.marks?.some((mark) => mark.type === 'bold')
      return bold ? <BoldText key={index}>{node.value}</BoldText> : node.value
    }
    if (node.nodeType === 'hyperlink') {
      const uri = node.data?.uri
      return (
        <LinkText
          key={index}
          onPress={uri ? () => Linking.openURL(uri) : undefined}>
          {renderInline(node.content)}
        </LinkText>
      )
    }
    return renderInline(node.content)
  })

const renderList = (
  node: RichTextNode,
  index: number,
  ordered: boolean
): ReactNode => (
  <List key={index}>
    {node.content?.map((item, itemIndex) => (
      <ListItemRow key={itemIndex}>
        <Bullet>{ordered ? `${itemIndex + 1}.` : '•'}</Bullet>
        <ListItemContent>
          {item.content?.map((child, childIndex) => (
            <ListParagraph key={childIndex}>
              {renderInline(child.content)}
            </ListParagraph>
          ))}
        </ListItemContent>
      </ListItemRow>
    ))}
  </List>
)

const AssetBlock: FC<{ node: RichTextNode }> = ({ node }) => {
  const { width: windowWidth } = useWindowDimensions()
  const uri = node.data?.uri
  if (!uri) return null
  const contentWidth = windowWidth - 40
  const ratio =
    node.data?.width && node.data?.height
      ? node.data.width / node.data.height
      : 16 / 9
  return (
    <AssetWrap>
      <Image
        source={{ uri }}
        style={{
          width: contentWidth,
          height: contentWidth / ratio,
          borderRadius: 14
        }}
        contentFit="cover"
        transition={200}
        accessibilityLabel={node.data?.description}
      />
      {node.data?.description ? (
        <Caption>{node.data.description}</Caption>
      ) : null}
    </AssetWrap>
  )
}

const renderBlock = (node: RichTextNode, index: number): ReactNode => {
  switch (node.nodeType) {
    case 'embedded-asset-block':
      return <AssetBlock key={index} node={node} />
    case 'heading-1':
    case 'heading-2':
      return <Heading2 key={index}>{renderInline(node.content)}</Heading2>
    case 'heading-3':
      return <Heading3 key={index}>{renderInline(node.content)}</Heading3>
    case 'heading-4':
    case 'heading-5':
    case 'heading-6':
      return <Heading4 key={index}>{renderInline(node.content)}</Heading4>
    case 'paragraph':
      return <Paragraph key={index}>{renderInline(node.content)}</Paragraph>
    case 'unordered-list':
      return renderList(node, index, false)
    case 'ordered-list':
      return renderList(node, index, true)
    default:
      return null
  }
}

const RichTextContent: FC<{ document: RichTextDocument }> = ({ document }) => (
  <>{document.content.map(renderBlock)}</>
)

export default RichTextContent

const Heading2 = styled.Text`
  margin: 20px 0px 6px;
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 21px;
  line-height: 27px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const Heading3 = styled.Text`
  margin: 14px 0px 4px;
  font-family: ${({ theme }) => theme.FONT_BOLD};
  font-size: 17px;
  line-height: 23px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const Heading4 = styled.Text`
  margin: 12px 0px 2px;
  font-family: ${({ theme }) => theme.FONT_MEDIUM};
  font-size: 15px;
  line-height: 21px;
  letter-spacing: 0.3px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const Paragraph = styled.Text`
  margin: 6px 0px;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 16px;
  line-height: 24px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`

const BoldText = styled.Text`
  font-family: ${({ theme }) => theme.FONT_BOLD};
`

const LinkText = styled.Text`
  color: ${({ theme }) => theme.accent};
  text-decoration-line: underline;
`

const List = styled.View`
  margin: 6px 0px;
`

const AssetWrap = styled.View`
  margin: 12px 0px;
`

const Caption = styled.Text`
  margin-top: 6px;
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 12px;
  line-height: 17px;
  color: ${({ theme }) => theme.SECONDARY_TEXT_COLOR};
`

const ListItemRow = styled.View`
  flex-direction: row;
  margin: 3px 0px;
`

const Bullet = styled.Text`
  margin-right: 8px;
  min-width: 16px;
  font-size: 16px;
  line-height: 24px;
  font-variant: tabular-nums;
  color: ${({ theme }) => theme.accent};
`

const ListItemContent = styled.View`
  flex: 1;
`

const ListParagraph = styled.Text`
  font-family: ${({ theme }) => theme.FONT_REGULAR};
  font-size: 16px;
  line-height: 24px;
  color: ${({ theme }) => theme.PRIMARY_TEXT_COLOR};
`
