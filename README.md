# Why the order total doesn't match the payment export

One customer is $10 short. Another paid $10.05 too much. A check on the total alone would show a five-cent difference between those two orders.

**[Check your own ID columns](https://malyisgreat.github.io/order-check/id-check/)**. Paste two lists to see which rows an inner join would repeat or leave out. The check happens in your browser. It can export line numbers and counts without the ID text.

[Try the interactive example](https://malyisgreat.github.io/order-check/) or [download the Excel workbook](https://github.com/MalyisGreat/order-check/raw/refs/heads/main/Order-check.xlsx). Both use the same fictional orders in USD. Neither asks for a login or your records.

**[See a full 5,000-row comparison](https://malyisgreat.github.io/order-check/review-5000.html)**. Two fictional exports both total $329,054.98. The report shows which 37 orders and 46 payment rows deserve a second look, with record numbers for each. A separate SQL check agreed on all 2,400 orders and 2,600 payment rows. The $2,094 difference is the amount left to review. It doesn't tell you how much money is missing.

In the browser, choose **Set aside** and change the second copy of TX-9104 to $68. Both copies are held for review because the amounts disagree. Use **Reset** to return to the original numbers. Trying a change does not edit the download.

## What needs attention

![Excel sheet showing a short payment, an overpayment and a missing payment](Review.png)

The example has twelve orders. Nine match. BK-404 is $10 short, BK-405 is $10.05 over and BK-407 has no payment on file. Together they leave a $31.95 shortfall. BK-406 was refunded in full. BK-408 was paid in two installments. Both match.

![Payments sheet showing an extra copy of TX-9104 and an unmatched payment](Payments.png)

The payment export totals $1,036.50. It includes a repeated $64.50 payment and a $39 payment with no matching order. Excluding those two leaves $933 against $964.95 due. Each row stays visible.

## Try it

Download a copy and change the $79 payment in Payments D18 to $89. BK-404 should switch to Matched. Undo the change, then set Payments D17 to $68. The two rows with the same payment ID now disagree, so both should go on hold.

The yellow cells are the inputs. The sample covers exactly 12 orders and 17 payment rows. Use text IDs made from letters, numbers and hyphens. The match ignores case and trims spaces. Sales and expected refunds are positive on Review. Refunds are negative on Payments. Use one currency and amounts with at most two decimal places.

For a separate check, run `python check_sample.py` with Python 3.10 or newer beside the original workbook. It reads the saved example values and adds the amounts independently. It doesn't edit the file or connect to anything.

To run the interactive example offline, keep `index.html`, `paper.css`, `example.js` and the workbook in the same folder. Open `index.html` in your browser. Run `node check_example.cjs` with Node.js 18 or newer to check all 16 combinations of the four changes. The browser can simulate adding an eighteenth payment. The workbook has 17 payment rows.

## Compare two ID columns

Open [ID Check](https://malyisgreat.github.io/order-check/id-check/) or keep the `id-check` folder together and open its `index.html` offline. It runs without an account. In the example, eight rows in A turn into eight output rows. Four rows in A didn't match. Four extra copies filled the gap. Expand AO-622 to see why.

Paste plain text without a header, one ID per line. Each column can hold 25,000 lines, up to one million characters and 512 per ID. The first paste replaces both sample columns. The default matches text exactly. Preview trimming spaces, ignoring case for A–Z or dropping leading zeros from digit-only IDs. The original columns stay intact.

The CSV gives each nonblank input line its own row. Rows with the same group number share a matching key. The `other_lines_matched` column counts how often the line appears in the result. Sum it for A alone or B alone to check the output count. The last three columns record which options were on. Blank lines count toward the original line position.

The tool does not upload your input or put it in site storage. Your browser, clipboard or extensions might keep their own copies. Use made-up values for sensitive records. The report omits the ID text but preserves line relationships. Run `node --test id-check/test.cjs` on Node.js 18 or newer for the matching and export checks.

## Need a version for your exports?

| Work | Fixed quote in USD |
| --- | ---: |
| Fix one broken formula or lookup in one workbook | $29 |
| Match two CSV exports and return a printable report of discrepancies, up to 5,000 data rows combined | $75 |
| Set up a reusable workbook for two recurring exports, with a summary and refresh instructions | $149 |

Email [j6236960@gmail.com](mailto:j6236960@gmail.com?subject=Spreadsheet%20work) with the column names, approximate row counts and one made-up example of the result you need. Leave out customer information, passwords and payment details. We'll confirm the scope and price before work starts.

Built with OpenAI Codex. The workbook was tested by reopening it and changing the sample values, including blank amounts, zero payments, refunds and conflicting IDs.

