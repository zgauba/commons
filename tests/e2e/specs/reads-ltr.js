// Where a value (a phone number, a link) is drawn inside a line of Arabic: the left edge of its first and last character, and of
// the line's own first letter. Read from the screen, not from the markup.
module.exports = (line, value) => line.evaluate((n, v) => {
  const texts = [], walk = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) texts.push(walk.currentNode);
  const left = (node, i) => { const r = document.createRange(); r.setStart(node, i); r.setEnd(node, i + 1); return r.getBoundingClientRect().left; };
  const own = texts.find((t) => t.data.includes(v)), at = own.data.indexOf(v);
  return { first: left(own, at), last: left(own, at + v.length - 1), words: left(texts[0], 0) };
}, value);
