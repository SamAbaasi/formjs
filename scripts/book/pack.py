"""Writes a PDF again with its small objects packed and compressed (object streams, PDF 1.5), about half the size.
pypdf writes each object as plain text, and the tags for screen readers are 40,000 of them.   python3 pack.py <file.pdf>"""
import io, sys, zlib
from pypdf import PdfReader, PdfWriter
from pypdf.generic import StreamObject

path = sys.argv[1]
w = PdfWriter(clone_from=PdfReader(path))
out = io.BytesIO(b'%PDF-1.7\n%\xe2\xe3\xcf\xd3\n')
out.seek(0, 2)
where = {0: (0, 0, 65535)}  # object number -> its line in the cross-reference table


def text(o):
    b = io.BytesIO()
    o.write_to_stream(b)
    return b.getvalue()


def stream(num, head, data):
    where[num] = (1, out.tell(), 0)
    data = zlib.compress(data, 9)
    out.write(b'%d 0 obj\n<<%s /Filter /FlateDecode /Length %d>>\nstream\n' % (num, head, len(data)) + data + b'\nendstream\nendobj\n')


small = []
for i, o in enumerate(w._objects):
    if o is None:
        continue
    if isinstance(o, StreamObject):
        where[i + 1] = (1, out.tell(), 0)
        out.write(b'%d 0 obj\n' % (i + 1) + text(o) + b'\nendobj\n')
    else:
        small.append((i + 1, text(o)))
free = len(w._objects) + 1
for at in range(0, len(small), 200):
    head, body = b'', b''
    for k, (num, data) in enumerate(small[at:at + 200]):
        where[num] = (2, free, k)
        head += b'%d %d ' % (num, len(body))
        body += data + b'\n'
    stream(free, b'/Type /ObjStm /N %d /First %d' % (len(small[at:at + 200]), len(head)), head + body)
    free += 1
start = out.tell()
where[free] = (1, start, 0)
rows = b''.join(bytes([a]) + b.to_bytes(4, 'big') + c.to_bytes(2, 'big') for a, b, c in (where.get(n, (0, 0, 0)) for n in range(free + 1)))
info = b' /Info ' + text(w._info.indirect_reference) if w._info else b''
stream(free, b'/Type /XRef /Size %d /W [1 4 2] /Root %s%s' % (free + 1, text(w.root_object.indirect_reference), info), rows)
out.write(b'startxref\n%d\n%%%%EOF\n' % start)
again = PdfReader(io.BytesIO(out.getvalue()), strict=True)
assert len(again.pages) == len(w.pages) and len(again.outline) and again.metadata.title, 'the packed file does not read back'
open(path, 'wb').write(out.getvalue())
