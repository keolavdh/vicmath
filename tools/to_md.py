"""Convert every docx in a pack to markdown and every overview pdf to text, into work/<pack>/md/.

Word equations (m:oMath) are turned into $…$ text runs first, because markitdown drops
equations that sit inside table cells (most of the lesson-structure table)."""
import sys, pathlib, zipfile, tempfile, re, shutil
import pdfplumber
from lxml import etree
from markitdown import MarkItDown

M = "http://schemas.openxmlformats.org/officeDocument/2006/math"
W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"


def omath_text(el):
    tag = etree.QName(el).localname
    if tag == "t":
        return el.text or ""
    if tag == "f":
        num = el.find(f"{{{M}}}num"); den = el.find(f"{{{M}}}den")
        return f" {omath_text(num) if num is not None else ''}/{omath_text(den) if den is not None else ''}"
    if tag == "sSup":
        e = el.find(f"{{{M}}}e"); s = el.find(f"{{{M}}}sup")
        return f"{omath_text(e)}^{omath_text(s)}"
    if tag in ("rPr", "ctrlPr", "fPr", "sSupPr"):
        return ""
    return "".join(omath_text(c) for c in el)


def fix_docx(src, dst):
    zin = zipfile.ZipFile(src)
    zout = zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED)
    for item in zin.infolist():
        data = zin.read(item.filename)
        if item.filename == "word/document.xml":
            root = etree.fromstring(data)
            def run(txt):
                r = etree.Element(f"{{{W}}}r")
                t = etree.SubElement(r, f"{{{W}}}t")
                t.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
                t.text = f" ${txt}$ " if txt else " "
                return r
            for para in list(root.iter(f"{{{M}}}oMathPara")):
                txt = "  ".join(re.sub(r"\s+", " ", omath_text(om)).strip() for om in para.iter(f"{{{M}}}oMath"))
                para.getparent().replace(para, run(txt))
            for om in list(root.iter(f"{{{M}}}oMath")):
                if om.getparent() is None:
                    continue
                om.getparent().replace(om, run(re.sub(r"\s+", " ", omath_text(om)).strip()))
            data = etree.tostring(root, xml_declaration=True, encoding="UTF-8", standalone=True)
        zout.writestr(item, data)
    zout.close()


md = MarkItDown()
pack = pathlib.Path(sys.argv[1]); raw = pack / "raw"; out = pack / "md"; out.mkdir(exist_ok=True)
tmpd = pathlib.Path(tempfile.mkdtemp())
for f in sorted(raw.rglob("*")):
    rel = str(f.relative_to(raw)).replace("/", "__")
    if f.suffix == ".docx":
        fixed = tmpd / "x.docx"
        fix_docx(f, fixed)
        (out / (rel + ".md")).write_text(md.convert(str(fixed)).text_content)
    elif f.suffix == ".pdf" and "overview" in f.name.lower():
        with pdfplumber.open(f) as p:
            (out / (rel + ".txt")).write_text("\n\n=====PAGE=====\n\n".join((pg.extract_text() or "") for pg in p.pages))
shutil.rmtree(tmpd)
