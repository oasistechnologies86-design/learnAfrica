"""Small server-side PDF renderer for approved payment statements."""
from io import BytesIO
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, LongTable, TableStyle
from reportlab.lib.enums import TA_RIGHT
from xml.sax.saxutils import escape


PDF_SIDE_MARGIN_MM = 18
PDF_TABLE_COLUMN_WIDTHS_MM = (27, 83, 25, 39)


def render_statement_pdf(statement):
    buffer = BytesIO()
    # Use a wider, symmetric safe area so generated statements cannot sit
    # against the page edge or inherit an asymmetric horizontal offset.
    doc = SimpleDocTemplate(buffer, pagesize=A4, rightMargin=PDF_SIDE_MARGIN_MM*mm, leftMargin=PDF_SIDE_MARGIN_MM*mm,
                            topMargin=15*mm, bottomMargin=PDF_SIDE_MARGIN_MM*mm)
    styles = getSampleStyleSheet()
    table_cell_style = ParagraphStyle(
        'StatementCell', parent=styles['BodyText'], fontSize=7, leading=8.4,
        spaceBefore=0, spaceAfter=0,
    )
    amount_cell_style = ParagraphStyle(
        'StatementAmount', parent=table_cell_style, alignment=TA_RIGHT,
    )
    story = [Paragraph("LearnAfrica", styles["Title"]),
             Paragraph("OFFICIAL PAYMENT STATEMENT", styles["Heading2"])]
    student = statement.get("student") or {}
    story += [Paragraph(escape(str(student.get("name") or "Student")), styles["Heading3"]),
              Paragraph(escape(str(student.get("email") or "")), styles["Normal"]),
              Spacer(1, 5*mm)]
    period = f'{statement.get("start_date") or "—"} to {statement.get("end_date") or "—"}'
    story += [Paragraph(f'Statement: {escape(str(statement.get("statement_no") or "—"))}', styles["Normal"]),
              Paragraph(f'Period: {escape(period)}', styles["Normal"]),
              Paragraph(f'Generated: {escape(str(statement.get("generated_at") or "—"))}', styles["Normal"]),
              Spacer(1, 5*mm)]
    rows = [["Date", "Description / reference", "Status", "Amount"]]
    for tx in statement.get("transactions") or []:
        desc = str(tx.get("course_title") or tx.get("type") or "Payment")
        ref = tx.get("receipt_id") or tx.get("provider_ref")
        if ref: desc += " · " + str(ref)
        amount = f'{float(tx.get("amount") or 0):,.2f} {tx.get("currency") or "GHS"}'
        rows.append([
            Paragraph(escape(str(tx.get("created_at") or "—")[:10]), table_cell_style),
            Paragraph(escape(desc), table_cell_style),
            Paragraph(escape(str(tx.get("status") or "unknown").upper()), table_cell_style),
            Paragraph(escape(amount), amount_cell_style),
        ])
    # Exact width matches the 174mm usable A4 frame (210mm - 2 x 18mm).
    # LongTable repeats the header and splits long histories across pages.
    table = LongTable(rows, colWidths=[width*mm for width in PDF_TABLE_COLUMN_WIDTHS_MM], repeatRows=1)
    table.setStyle(TableStyle([
        ("BACKGROUND",(0,0),(-1,0),colors.HexColor("#123d2b")),
        ("TEXTCOLOR",(0,0),(-1,0),colors.white),("FONTNAME",(0,0),(-1,0),"Helvetica-Bold"),
        ("FONTSIZE",(0,0),(-1,-1),7),("VALIGN",(0,0),(-1,-1),"TOP"),
        ("GRID",(0,0),(-1,-1),0.25,colors.HexColor("#d9e2dc")),
        ("ROWBACKGROUNDS",(0,1),(-1,-1),[colors.white,colors.HexColor("#f4f8f5")]),
        ("LEFTPADDING",(0,0),(-1,-1),5),("RIGHTPADDING",(0,0),(-1,-1),5),
        ("TOPPADDING",(0,0),(-1,-1),5),("BOTTOMPADDING",(0,0),(-1,-1),5),
    ]))
    story += [table, Spacer(1, 5*mm), Paragraph("Successful-payment totals", styles["Heading3"])]
    for currency, amount in (statement.get("totals_successful") or {}).items():
        story.append(Paragraph(f'{escape(str(currency))}: {float(amount or 0):,.2f}', styles["Normal"]))
    story.append(Spacer(1, 3*mm))
    story.append(Paragraph("Pending, failed and refunded transactions are itemised separately and are not included in successful-payment totals.", styles["Italic"]))
    doc.build(story)
    return buffer.getvalue()
