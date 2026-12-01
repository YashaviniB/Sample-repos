import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "src"))

from sales_report import summarize  # noqa: E402


def test_summarize_totals():
    rows = [
        {"region": "North", "product": "Laptop", "units": "2", "unit_price": "100"},
        {"region": "South", "product": "Mouse", "units": "5", "unit_price": "10"},
    ]
    result = summarize(rows)
    assert result["total_revenue"] == 250
    assert result["top_region"] == "North"
    assert result["top_product"] == "Laptop"


def test_summarize_empty():
    result = summarize([])
    assert result["total_revenue"] == 0
    assert result["top_region"] is None
