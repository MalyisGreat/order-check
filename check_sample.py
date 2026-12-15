"""Check the shipped example with independent decimal arithmetic, offline."""
from collections import Counter
from decimal import Decimal
from pathlib import Path
from xml.etree import ElementTree as XML
from zipfile import ZipFile

def sheet(book, name):
    strings = [
        "".join(t.text or "" for t in item.findall(".//{*}t"))
        for item in XML.fromstring(book.read("xl/sharedStrings.xml"))
    ] if "xl/sharedStrings.xml" in book.namelist() else []
    cells = {}
    for node in XML.fromstring(book.read(name)).findall(".//{*}c"):
        value = node.findtext("{*}v", "")
        if node.get("t") == "s":
            value = strings[int(value)]
        elif node.get("t") == "inlineStr":
            value = "".join(t.text or "" for t in node.findall(".//{*}t"))
        cells[node.get("r")] = value
    return cells

def verify(label, actual, expected):
    if actual != expected:
        raise ValueError(f"{label} got {actual!r}, expected {expected!r}")

def key(text):
    return text.strip().upper()

def main():
    with ZipFile(Path(__file__).with_name("Order-check.xlsx")) as book:
        review = sheet(book,"xl/worksheets/sheet1.xml")
        payments = sheet(book,"xl/worksheets/sheet2.xml")

    due = {}
    for n in range(13,25):
        order = key(review[f"B{n}"])
        verify(f"Order {n} is unique", order in due, False)
        due[order] = Decimal(review[f"C{n}"]) - Decimal(review[f"D{n}"])
    applied, seen = Counter(), {}
    raw = repeat = unknown = Decimal("0")
    for n in range(13,30):
        tx, order = key(payments[f"B{n}"]), key(payments[f"C{n}"])
        amount = Decimal(payments[f"D{n}"])
        raw += amount
        if tx in seen:
            verify(f"Contents of repeated ID {tx}", seen[tx], (order, amount))
            repeat += amount
            result = "Extra copy"
        elif order not in due:
            unknown += amount
            result = "No order"
        else:
            applied[order] += amount
            result = "Applied"
        seen[tx] = order, amount
        verify(f"Payment {n}", payments[f"G{n}"], result)

    flagged = 0
    for n in range(13,25):
        order = key(review[f"B{n}"])
        gap = applied[order] - due[order]
        result = "No payment" if order not in applied else (
            "Short" if gap < 0 else "Over" if gap > 0 else "Matched"
        )
        verify(order, review[f"I{n}"], result)
        verify(f"{order} gap", Decimal(review[f"H{n}"]), gap)
        if result != "Matched":
            print(f"{order}  {result:12}  {gap:+.2f} USD")
            flagged += 1
    total = sum(due.values())
    paid = sum(applied.values())
    verify("All exported amounts", paid + repeat + unknown, raw)
    verify("Example export total", raw, Decimal("1036.50"))
    totals = {"D8":flagged, "F8":total, "G8":paid, "H8":paid-total,
              "I8":repeat+unknown, "J8":raw-paid-repeat-unknown}
    for address, expected in totals.items():
        verify(address, Decimal(review[address]), expected)
    print(f"Verified {len(due)} orders, {flagged} flagged. {paid:.2f} USD applied of {total:.2f} USD due.")

if __name__ == "__main__":
    main()

