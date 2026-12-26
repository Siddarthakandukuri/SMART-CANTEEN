# Smart Canteen Management and Food Demand Prediction Using Linear Equations

## Included
- Responsive web dashboard
- Python Flask backend
- NumPy multiple linear regression engine
- Least-squares matrix solution for four menu items
- Demand prediction using student attendance, rain and event indicators
- Sales recording and stock deduction
- Inventory replenishment
- Sample historical CSV data and local JSON storage

## Run on macOS
1. Install Python 3.10+.
2. Open Terminal and `cd` into this folder.
3. Create a virtual environment: `python3 -m venv .venv`
4. Activate it: `source .venv/bin/activate`
5. Install packages: `pip install -r requirements.txt`
6. Run: `python app.py`
7. Open http://127.0.0.1:5000

## Mathematical model
For each food item:
`demand = a + b*(students/100) + c*rainy + d*event`

The design matrix is `X = [1, students/100, rainy, event]` and the coefficient vector is `β = [a,b,c,d]ᵀ`. Coefficients are estimated by minimizing `||Xβ-Y||²`, using `numpy.linalg.lstsq(X,Y,rcond=None)`. When X has full column rank, this is equivalent to the normal equations `XᵀXβ = XᵀY`.

Rainy and event are binary indicators (0=no, 1=yes). Student attendance is stored as a headcount and scaled to hundreds for fitting.

## Replace sample data
`data/historical_sales.csv` contains 30 days of illustrative sample data, not actual canteen records. Replace it with real verified data for credible evaluation. Preserve these columns: `date, students, rainy, event, samosa, fried_rice, dosa, sandwich`.

## Files and storage
`data/store.json` stores current stock and recorded sales. Back it up if you need to preserve transactions. This is a local classroom prototype, not a production multi-user application.

## Limitations
Training R² is a fit statistic, not independent test accuracy. Predictions depend on the quantity and quality of historical data. Weather/event coefficients show associations, not causation. The app does not include login, cloud hosting, payment processing or multi-user security.
