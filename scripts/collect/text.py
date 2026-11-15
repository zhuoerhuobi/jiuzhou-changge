"""Turn rendered source HTML into paragraphs without changing visible characters."""

from html.parser import HTMLParser

BLOCKS = {"p", "div", "li", "dd", "dt", "blockquote", "tr", "h1", "h2", "h3", "h4",
          "h5", "h6", "section", "article", "pre"}
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta",
        "param", "source", "track", "wbr"}
HIDDEN_CLASSES = {"mw-editsection", "mw-cite-backlink", "reference", "noprint", "noexport",
                  "catlinks", "toc", "navbox", "ws-header", "ws-footer", "sistersitebox"}
EXTRACTOR = "visible-paragraphs-v1"


class VisibleText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack: list[tuple[str, bool]] = []
        self.parts: list[str] = []
        self.paragraphs: list[str] = []

    def flush(self):
        text = "".join(self.parts).strip()
        if text:
            self.paragraphs.append(text)
        self.parts = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        hidden = (bool(self.stack and self.stack[-1][1])
                  or tag in {"head", "script", "style", "nav", "header", "footer"}
                  or "hidden" in attrs or attrs.get("aria-hidden") == "true"
                  or bool(set(attrs.get("class", "").split()) & HIDDEN_CLASSES)
                  or "display:none" in attrs.get("style", "").replace(" ", "").lower())
        if not hidden and tag in BLOCKS:
            self.flush()
        if tag == "br" and not hidden:
            self.parts.append("\n")
        if tag not in VOID:
            self.stack.append((tag, hidden))

    def handle_endtag(self, tag):
        match = next((i for i in range(len(self.stack) - 1, -1, -1)
                      if self.stack[i][0] == tag), None)
        if match is not None:
            hidden = self.stack[match][1]
            del self.stack[match:]
            if tag in BLOCKS and not hidden:
                self.flush()

    def handle_data(self, data):
        if not self.stack or not self.stack[-1][1]:
            self.parts.append(data)


def paragraphs(text: str, html: bool) -> list[dict]:
    if html:
        parser = VisibleText()
        parser.feed(text)
        parser.close()
        parser.flush()
        pieces = parser.paragraphs
    else:
        pieces = [part.strip() for part in text.splitlines() if part.strip()]
    if not pieces:
        raise ValueError("Source has no readable paragraphs")
    return [{"id": f"p{index:06d}", "text": part} for index, part in enumerate(pieces, 1)]
