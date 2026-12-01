"""Simple sales report generator.

Usage:
    python src/sales_report.py data/sample_sales.csv
"""
import csv
import sys
from collections import defaultdict


def load_sales(path):
    """Read the CSV file and return a list of row dictionaries."""
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def summarize(rows):
    """Return total revenue plus revenue by region and by product."""
    by_region = defaultdict(float)
    by_product = defaultdict(float)
    total = 0.0
    for row in rows:
        revenue = int(row["units"]) * float(row["unit_price"])
        total += revenue
        by_region[row["region"]] += revenue
        by_product[row["product"]] += revenue
    return {
        "total_revenue": total,
        "top_region": max(by_region, key=by_region.get) if by_region else None,
        "top_product": max(by_product, key=by_product.get) if by_product else None,
        "by_region": dict(by_region),
        "by_product": dict(by_product),
    }


def main():
    if len(sys.argv) != 2:
        print("Usage: python src/sales_report.py <csv_file>")
        sys.exit(1)
    summary = summarize(load_sales(sys.argv[1]))
    print("=== Sales Summary ===")
    print(f"Total revenue : {summary['total_revenue']:,.2f}")
    print(f"Top region    : {summary['top_region']}")
    print(f"Top product   : {summary['top_product']}")
    print("\nRevenue by region:")
    for region, value in sorted(summary["by_region"].items()):
        print(f"  {region:<8} {value:>10,.2f}")


if __name__ == "__main__":
    main()
