# Sales Insights Demo

A small sample Python project that reads sales data from a CSV file and prints a summary report (total revenue, top region, top product).

## Project structure

```
sample-repo/
├── .github/workflows/ci.yml   # Runs tests automatically on every push
├── data/sample_sales.csv      # Sample input data
├── src/sales_report.py        # Main script
├── tests/test_sales_report.py # Unit tests
├── .gitignore
├── CONTRIBUTING.md
├── LICENSE
├── README.md
└── requirements.txt
```

## Getting started

```bash
git clone https://github.com/<your-username>/sales-insights-demo.git
cd sales-insights-demo
pip install -r requirements.txt
python src/sales_report.py data/sample_sales.csv
```

## Running tests

```bash
pytest
```

## License

This project is licensed under the MIT License – see the LICENSE file for details.
