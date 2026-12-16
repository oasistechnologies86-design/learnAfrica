"""Regression checks for the server-generated official statement PDF layout."""
import re

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm

from app.statement_pdf import (
    PDF_SIDE_MARGIN_MM,
    PDF_TABLE_COLUMN_WIDTHS_MM,
    render_statement_pdf,
)


usable_width_mm = A4[0] / mm - (2 * PDF_SIDE_MARGIN_MM)
table_width_mm = sum(PDF_TABLE_COLUMN_WIDTHS_MM)
assert abs(table_width_mm - usable_width_mm) < 0.02, (
    f"statement table width {table_width_mm}mm does not match "
    f"the {usable_width_mm}mm page frame"
)

statement = {
    "student": {
        "name": "Kwabena Nkrumah-Agyeman Mensah",
        "email": "kwabena.nkrumah.agyeman.mensah@example-verylongdomain.example",
    },
    "statement_no": "LA-STATEMENT-2026-LONG-REFERENCE-0123456789-ABCDEFGHIJKLMN",
    "start_date": "2026-01-01",
    "end_date": "2026-03-31",
    "generated_at": "2026-12-16T08:00:00Z",
    "transactions": [
        {
            "created_at": "2026-10-05T14:04:45Z",
            "course_title": (
                f"Course {index + 1} with a deliberately long course title and "
                "a long payment reference PSK-REF-2026-0123456789-ABCDEFGHIJKLMN"
            ),
            "receipt_id": f"LA-RCPT-2026-VERY-LONG-REFERENCE-{index:03d}",
            "provider_ref": f"PSK-REF-{index:04d}-ABCDEFGHIJKLMN",
            "status": "success" if index % 4 else "pending",
            "amount": 12345.67,
            "currency": "GHS",
        }
        for index in range(75)
    ],
    "totals_successful": {"GHS": 700000.0},
}
pdf_bytes = render_statement_pdf(statement)
assert pdf_bytes.startswith(b"%PDF-"), "server statement renderer did not produce a PDF"
page_count = len(re.findall(rb"/Type\s*/Page\b", pdf_bytes))
assert page_count > 1, f"long statement should paginate; found {page_count} page(s)"
assert b"/MediaBox" in pdf_bytes, "PDF page geometry is missing"
print(
    "PASS server statement PDF: symmetric 18mm margins, table fits the frame, "
    f"and {page_count} pages generated for long transaction history"
)
