"""Write the acceptance result as a portable .xlsx using Python's standard library."""

import json
import math
import re
import sys
from pathlib import Path
from xml.sax.saxutils import escape
from zipfile import ZIP_DEFLATED, ZipFile


MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
RELS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
PACKAGE = "http://schemas.openxmlformats.org/package/2006/relationships"
TYPES = "application/vnd.openxmlformats-officedocument.spreadsheetml."


def string_cell(address, value, style):
    # Inline strings preserve the approved text and cannot execute spreadsheet formulas.
    cleaned = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", str(value))
    return f'<c r="{address}" s="{style}" t="inlineStr"><is><t xml:space="preserve">{escape(cleaned)}</t></is></c>'


def sheet(rows, widths, frozen_columns=0, filtering=False):
    columns = "".join(f'<col min="{i}" max="{i}" width="{width}" customWidth="1"/>'
                      for i, width in enumerate(widths, 1))
    row_xml = []
    for number, row in enumerate(rows, 1):
        cells = []
        height = 22
        for index, (value, width) in enumerate(zip(row, widths), 1):
            address = f"{chr(64 + index)}{number}"
            style = 1 if number == 1 else 2
            if isinstance(value, (int, float)):
                cells.append(f'<c r="{address}" s="{style}"><v>{value}</v></c>')
            elif value not in (None, ""):
                cells.append(string_cell(address, value, style))
                lines = sum(max(1, math.ceil(sum(2 if ord(c) > 255 else 1 for c in line) / max(1, width - 2)))
                            for line in str(value).splitlines())
                height = max(height, min(300, 14 * lines + 4))
        row_xml.append(f'<row r="{number}" ht="{height}" customHeight="1">{"".join(cells)}</row>')
    last_column = chr(64 + len(widths))
    filter_xml = f'<autoFilter ref="A1:{last_column}{len(rows)}"/>' if filtering else ""
    top_left = f"{chr(65 + frozen_columns)}2"
    return (f'<worksheet xmlns="{MAIN}"><sheetViews><sheetView workbookViewId="0">'
            f'<pane xSplit="{frozen_columns}" ySplit="1" topLeftCell="{top_left}" '
            f'activePane="{"bottomRight" if frozen_columns else "bottomLeft"}" state="frozen"/>'
            f'</sheetView></sheetViews><cols>{columns}</cols><sheetData>{"".join(row_xml)}</sheetData>{filter_xml}</worksheet>')


def relationships(links):
    rows = "".join(f'<Relationship Id="rId{i}" Type="{RELS}/{kind}" Target="{target}"/>'
                   for i, (kind, target) in enumerate(links, 1))
    return f'<Relationships xmlns="{PACKAGE}">{rows}</Relationships>'


def write_workbook(path, data):
    sheets = [
        ("驗收摘要", sheet(data["summary"], [21, 100])),
        ("案例結果", sheet(data["matrix"], [13, 13, 23, 14, 12, 12, 15, 27, 50, 50, 65, 33, 15, 15, 80, 62, 22, 18, 55], 2, True)),
        ("執行契約", sheet(data["contract"], [35, 53, 85, 53])),
    ]
    destinations = [("worksheet", f"worksheets/sheet{i}.xml") for i in range(1, len(sheets) + 1)]
    workbook_sheets = "".join(f'<sheet name="{name}" sheetId="{i}" r:id="rId{i}"/>' for i, (name, _) in enumerate(sheets, 1))
    overrides = "".join(f'<Override PartName="/xl/{target}" ContentType="{TYPES}{kind}+xml"/>'
                        for kind, target in destinations + [("styles", "styles.xml"), ("sheet.main", "workbook.xml")])
    content_types = ('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
                     '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
                     f'<Default Extension="xml" ContentType="application/xml"/>{overrides}</Types>')
    styles = f'''<styleSheet xmlns="{MAIN}">
      <fonts count="2"><font><sz val="10"/><name val="Microsoft JhengHei"/></font>
        <font><b/><color rgb="FFFFFFFF"/><sz val="10"/><name val="Microsoft JhengHei"/></font></fonts>
      <fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
        <fill><patternFill patternType="solid"><fgColor rgb="FF233B50"/><bgColor indexed="64"/></patternFill></fill></fills>
      <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
      <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
      <cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
        <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
        <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs>
      <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'''
    temporary = path.with_suffix(".tmp")
    with ZipFile(temporary, "w", ZIP_DEFLATED) as archive:
        archive.writestr("[Content_Types].xml", content_types)
        archive.writestr("_rels/.rels", relationships([("officeDocument", "xl/workbook.xml")]))
        archive.writestr("xl/workbook.xml", f'<workbook xmlns="{MAIN}" xmlns:r="{RELS}"><sheets>{workbook_sheets}</sheets></workbook>')
        archive.writestr("xl/_rels/workbook.xml.rels", relationships(destinations + [("styles", "styles.xml")]))
        archive.writestr("xl/styles.xml", styles)
        for (_, target), (_, xml) in zip(destinations, sheets):
            archive.writestr(f"xl/{target}", xml)
    temporary.replace(path)


if __name__ == "__main__":
    write_workbook(Path(sys.argv[1]), json.load(sys.stdin.buffer))
