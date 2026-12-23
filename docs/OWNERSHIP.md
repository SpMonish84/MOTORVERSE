# Estimating vehicle ownership costs

Enter amounts in Indian rupees. Existing USD demonstration prices never populate this tool. All amounts are user assumptions. Inputs stay in component state. The calculator uses JavaScript numbers at full precision until formatting monetary outputs to two decimal places in the Indian grouping style.

## Loan

Let P equal purchase price less down payment. The monthly rate r equals annual percentage divided by 1200. For a fixed loan of n monthly payments, EMI equals P × r / (1 − (1 + r)⁻ⁿ). The implementation uses log1p and expm1 for numerical stability. At zero interest EMI equals P / n. A cash purchase has no instalments. Total interest equals all instalments minus P.

At horizon h years let k equal the smaller of n and 12h. Outstanding principal is the present value of n − k remaining instalments at the monthly rate. At zero interest this equals EMI × (n − k). After the loan ends the balance is zero.

## Running expenses and horizons

- Fuel expense equals monthly kilometres divided by kilometres per litre times rupees per litre.
- Electricity expense equals monthly kilometres times kWh per 100 km divided by 100 times rupees per kWh.
- Annual expenses equal 12 months of energy plus annual insurance, maintenance and other recurring expenses.
- Average monthly cash flow during repayment equals EMI plus annual expenses divided by 12. The initial down payment is separate.
- Cash spent through year three or five equals down payment plus k instalments plus h years of expenses.
- Estimated economic cost equals cash spent plus outstanding principal less the optional horizon-specific resale credit. Blank resale gives no credit. The purchase price is never added twice.

For a ₹1,00,000 principal at 12% for 12 months, EMI rounds to ₹8,884.88. With zero interest over 100 months the same principal has ₹64,000 outstanding after 36 months. These are arithmetic test cases. There is no market quotation, tax model, loan approval, inflation forecast or financial recommendation. The model covers one energy source at a time. Users must account for any omitted costs themselves.
