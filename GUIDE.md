# FORGE Inventory — Guide

Offline stock control for Linux. No account, no uploads.

## Items

- Each item has SKU (unique when given), name, category, location, quantity,
  reorder level, unit, and unit price. Money is stored in cents, so totals
  never drift.
- Items at or below their reorder level are flagged low; zero is out of stock.

## Movements

- Select an item, enter a change (positive in, negative out) and a reason.
- Stock can never go below zero; impossible movements are refused.
- Movements are logged and the last one can be undone.

## Files

- Inventory autosaves locally on this device.
- **Export CSV** writes a spreadsheet-ready file; **Import CSV** needs at
  least `name` and `qty` columns and understands quoted fields.
- **Export JSON** includes movement history. Imports are validated and ask
  before replacing your inventory.
