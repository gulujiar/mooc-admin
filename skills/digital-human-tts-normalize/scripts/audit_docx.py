"""Read a DOCX and report items to review when preparing it for TTS."""

import argparse
import json
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from zipfile import BadZipFile, ZipFile


WORD = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
MATH = "{http://schemas.openxmlformats.org/officeDocument/2006/math}"
TEXT_PART = re.compile(r"word/(?:document|(?:header|footer)\d*|footnotes|endnotes)\.xml")

TEXT_CHECKS = {
    "数字或上下标字符": re.compile(r"[\d₀-₉⁰¹²³⁴-⁹ₐ-ₜ]"),
    "运算符或专业符号": re.compile(
        r"[=＝<>＜＞≤≥≠≈±＋+−×÷∕⁄%％‰℃°√∑∏∫∞→^µ\u0300-\u036f\u0370-\u03ff]"
    ),
    "连接符或分隔符": re.compile(r"[-‐‑–—－~～/／:：]"),
    "标题或屏显标记": re.compile(
        r"^(?:\s*#|\s*\*{2}|\s*(?:PPT\s*(?:第\s*)?\d|P\s*\d+(?=\s|[:：]|$)))"
        r"|〔\s*(?:本页幻灯片正文|讲师口播稿)\s*〕",
        re.IGNORECASE | re.MULTILINE,
    ),
    "带圈或括号序号": re.compile(r"[⓪①-⑳⓵-⓾㉑-㉟㊱-㊿]|[（(]\s*[〇零一二三四五六七八九十百\d]+\s*[）)]"),
    "编码空白或格式残留": re.compile(
        r"&(?:#(?:x[0-9a-f]+|\d+)|nbsp);|\\[\\<>()_#*]|[\u200b-\u200f\u2060\ufeff]",
        re.IGNORECASE,
    ),
}


def items_in_paragraph(paragraph):
    pieces = []
    flags = set()

    def read(node):
        tag = node.tag
        if tag in {WORD + "p", WORD + "del", WORD + "moveFrom"}:
            return
        if tag in {WORD + "t", MATH + "t"}:
            pieces.append(node.text or "")
        elif tag in {WORD + "br", WORD + "tab", WORD + "cr"}:
            pieces.append("\n" if tag != WORD + "tab" else "\t")
        elif tag in {MATH + "oMath", MATH + "oMathPara"}:
            flags.add("内嵌 Word 公式")
        elif tag == WORD + "sym":
            flags.add("字体编码符号")
        elif tag == WORD + "vertAlign" and node.get(WORD + "val") in {"superscript", "subscript"}:
            flags.add("Word 上下标样式")
        elif tag == WORD + "numPr":
            flags.add("自动列表编号")
        elif tag in {WORD + "instrText", WORD + "fldSimple"}:
            instruction = node.text if tag == WORD + "instrText" else node.get(WORD + "instr")
            if re.match(r"\s*(PAGE|NUMPAGES|SECTIONPAGES)\b", instruction or "", re.IGNORECASE):
                flags.add("页码字段")
        for child in node:
            read(child)

    for child in paragraph:
        read(child)
    raw = "".join(pieces)
    found = {kind: sorted({m[0].strip() for m in pattern.finditer(raw)})
             for kind, pattern in TEXT_CHECKS.items() if pattern.search(raw)}
    found.update({flag: [] for flag in sorted(flags)})
    ending = raw.rstrip().rstrip("”’」』》】）)]").rstrip()
    if ending and ending[-1].isalnum():
        found["句末标点待核对"] = []
    return raw, found


def inspect(path):
    parts = {}
    findings = []
    with ZipFile(path) as archive:
        for name in archive.namelist():
            part = name.replace("\\", "/")
            if not TEXT_PART.fullmatch(part):
                continue
            root = ET.fromstring(archive.read(name))
            paragraphs = list(root.iter(WORD + "p"))
            parts[part] = len(paragraphs)
            for index, paragraph in enumerate(paragraphs, start=1):
                raw, found = items_in_paragraph(paragraph)
                if found:
                    sample = re.sub(r"\s+", " ", raw).strip()
                    findings.append({
                        "part": part,
                        "paragraph": index,
                        "review": found,
                        "excerpt": sample[:120] + ("…" if len(sample) > 120 else ""),
                    })
    if "word/document.xml" not in parts:
        raise ValueError("缺少 Word 正文")
    return {"file": path.name, "paragraphs_by_part": parts, "findings": findings}


def main():
    parser = argparse.ArgumentParser(description="检查 DOCX 中待确认的朗读标记")
    parser.add_argument("input", type=Path, help="单个 DOCX 或直接包含 DOCX 的目录")
    path = parser.parse_args().input
    candidates = sorted(path.iterdir()) if path.is_dir() else [path]
    files = [p for p in candidates if p.is_file() and p.suffix.lower() == ".docx" and not p.name.startswith("~$")]
    if not files:
        parser.error(f"未找到可检查的 DOCX：{path}")
    reports = []
    for file in files:
        try:
            reports.append(inspect(file))
        except (BadZipFile, ET.ParseError, OSError, ValueError) as error:
            reports.append({"file": file.name, "error": str(error)})
    json.dump(reports, sys.stdout, ensure_ascii=False, indent=2)
    print()
    return int(any("error" in report for report in reports))


if __name__ == "__main__":
    sys.exit(main())
