// Blog post HTML touch-ups, matching the JaYus reader:
//  - a paragraph holding only an image with a title becomes <figure> + <figcaption> (the title is the caption)
//  - tables are wrapped in .table-wrap (horizontal scroll, frozen first column; see blog.css)
//  - external links open in a new tab; images load lazily
import { visit } from 'unist-util-visit';

const text = (s) => ({ type: 'text', value: s });

export default function rehypeBlog() {
  return (tree) => {
    let tables = 0;
    visit(tree, 'element', (node, index, parent) => {
      if (!parent || index == null) return;

      if (node.tagName === 'p') {
        const kids = node.children.filter((c) => !(c.type === 'text' && !c.value.trim()));
        if (kids.length === 1 && kids[0].type === 'element' && kids[0].tagName === 'img') {
          const img = kids[0];
          const caption = img.properties?.title;
          if (caption) delete img.properties.title;
          parent.children[index] = {
            type: 'element', tagName: 'figure', properties: {},
            children: [img, ...(caption ? [{ type: 'element', tagName: 'figcaption', properties: {}, children: [text(String(caption))] }] : [])],
          };
        }
      }

      if (node.tagName === 'table' && !(parent.type === 'element' && parent.properties?.className?.includes?.('table-wrap'))) {
        // focusable + labelled so keyboard users can scroll a wide table
        parent.children[index] = { type: 'element', tagName: 'div', properties: { className: ['table-wrap'], tabIndex: 0, role: 'region', ariaLabel: `Table ${++tables} (scrolls sideways)` }, children: [node] };
      }

      if (node.tagName === 'img') {
        node.properties = { loading: 'lazy', decoding: 'async', ...node.properties };
      }

      if (node.tagName === 'a' && /^https?:/.test(String(node.properties?.href || ''))) {
        node.properties.target = '_blank';
        node.properties.rel = ['noopener'];
      }
    });
  };
}
