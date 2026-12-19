"""Mark authored lesson content so the admin can edit it without replacing its layout."""
from html.parser import HTMLParser
from pathlib import Path
import re
from collections import Counter
from hashlib import sha256

VOID = set('area base br col embed hr img input link meta param source track wbr'.split())
SKIP = set('script style template svg noscript iframe textarea select option'.split())

class Marker(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=False)
        self.source = source
        self.lines = [0]
        self.lines.extend(match.end() for match in re.finditer('\n', source))
        self.stack = []
        self.changes = []
        self.fields = Counter()
        self.sections = Counter()

    def source_offset(self):
        line, column = self.getpos()
        return self.lines[line - 1] + column

    def marker(self, field, topic):
        self.fields[topic] += 1
        key = sha256(f'{topic}:{self.fields[topic]}:{field}'.encode()).hexdigest()[:16]
        return f' data-author-field="{field}" data-author-key="original-{key}" data-author-topic="{topic}"'

    def handle_starttag(self, tag, attrs):
        data = dict(attrs)
        classes = (data.get('class') or '').split()
        parent = self.stack[-1] if self.stack else {}
        topic = parent.get('topic')
        if 'accordion-collapse' in classes:
            topic = data.get('id')
        authored = parent.get('authored', False) or data.get('id') == 'topicsAccordion'
        field = None
        if authored and topic:
            if tag == 'iframe' and re.fullmatch(r'https://sketchfab\.com/models/[a-f0-9]{32}/embed(?:[?#].*)?',data.get('src',''),re.I):
                field = 'sketchfab'
            elif tag == 'soma-viewer':
                field = 'model'
            elif tag == 'img' and data.get('src'):
                field = 'image'
            elif tag == 'a' and data.get('href'):
                field = 'link'
            elif tag == 'soma-note':
                field = 'annotation'
            elif 'soma-quiz-question' in classes:
                field = 'answer'
            elif 'qz-o' in classes and data.get('data-c') in ('0','1'):
                field = 'legacy-answer'
            elif 'qz-q' in classes and data.get('data-ex'):
                field = 'explanation'
        section = ''
        if authored and topic and parent.get('body') and tag not in SKIP:
            self.sections[topic] += 1
            key = sha256(f'{topic}:{self.sections[topic]}:{tag}'.encode()).hexdigest()[:16]
            section = f' data-author-section="section-{key}" data-author-section-topic="{topic}"'
        if field or section:
            end = self.source_offset() + len(self.get_starttag_text()) - 1
            if self.source[end-1] == '/':
                end -= 1
            self.changes.append((end,end,(self.marker(field,topic) if field else '')+section))
        if tag not in VOID:
            self.stack.append(dict(tag=tag,topic=topic,authored=authored,body='accordion-body' in classes,skip=parent.get('skip',False) or tag in SKIP or tag=='soma-note' or 'accordion-button' in classes or data.get('data-author-field')=='text'))

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag,attrs)
        if tag not in VOID:
            self.handle_endtag(tag)

    def handle_endtag(self, tag):
        for i in range(len(self.stack)-1,-1,-1):
            if self.stack[i]['tag']==tag:
                del self.stack[i:]
                break

    def handle_data(self, text):
        if not self.stack or not text.strip():
            return
        parent=self.stack[-1]
        topic=parent['topic']
        if not parent['authored'] or not topic or parent['skip'] or parent['tag'] in ('ul','ol','table','tbody','thead','tr'):
            return
        start=self.source_offset()
        if self.changes and self.changes[-1][1] == start and self.changes[-1][0] != start and self.changes[-1][2].startswith('<span data-author-field="text"'):
            previous, _, markup = self.changes.pop()
            self.changes.append((previous,start+len(text),markup[:-7]+text+'</span>'))
        else:
            self.changes.append((start,start+len(text),'<span'+self.marker('text',topic)+'>'+text+'</span>'))

    def handle_entityref(self, name):
        self.handle_data('&'+name+';')

    def handle_charref(self, name):
        self.handle_data('&#'+name+';')

for page in sorted(Path('.').glob('3d*.html')):
    original=page.read_text(encoding='utf-8')
    clean=re.sub(r'<span data-author-field="text" data-author-key="original-[a-f0-9]+" data-author-topic="[^"]+">([^<]*)</span>',r'\1',original)
    clean=re.sub(r' data-author-(?:field|key|topic|section|section-topic)="[^"]*"', '', clean)
    parser=Marker(clean)
    parser.feed(clean)
    result=clean
    for start,end,value in sorted(parser.changes,reverse=True):
        result=result[:start]+value+result[end:]
    page.write_text(result,encoding='utf-8')
    print(page.name,len(parser.changes),'fields marked')
