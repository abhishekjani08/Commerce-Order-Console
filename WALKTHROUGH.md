# Walkthrough

This tour covers the main workflows. It assumes the app is running as described in the [README](README.md): MongoDB replica set ready, catalogue seeded, API on port `4000`, UI on `http://localhost:5173`.

## 1. Dashboard

![Dashboard](docs/screenshots/01-dashboard.png)

- **Stat cards:** total orders, orders in each status, and order value (cancelled orders excluded).
- **Recent orders:** the six newest orders. Click a row to open its details.
- **Stock summary:** how many products are in stock, low or out, units on hand, and a **Needs attention** list of low-stock and out-of-stock products.

## 2. Take a telephone order: New order

![New order](docs/screenshots/04-new-order.png)

1. Find products with the **category** tabs or the **name/SKU search**.
2. Each product card shows its stock badge:
   - green **In stock · n**
   - amber **Low stock · n** (5 or fewer)
   - red **Out of stock**
   
   Out-of-stock products show **Unavailable** and cannot be added.
3. Click **Add**. The card changes to a quantity stepper, and the item appears in **Order summary** on the right.
4. In the summary you can change quantities (limited to available stock), **Remove** lines, or **Clear** the cart. The summary shows the subtotal and total.
5. Click **Place order**.
   - **Success:** a toast confirms it, and a confirmation screen shows the reference (for example `ORD-100007`) to read back to the customer, with the total the server confirmed.
   - **Failure:** if stock ran out while you were on the call, the server rejects the **whole** order. The affected lines are marked (for example "Only 2 available"), an error toast appears, and the catalogue refreshes so you can adjust and resubmit. Nothing is deducted.

## 3. Manage orders: Orders

![Orders](docs/screenshots/02-orders.png)

- **Status tabs** (with counts) filter the list. The **search** box matches order references and is debounced.
- The table shows reference, created date and time, number of units, total and status badge, with pagination.
- Click a row or **View** to open the details.

### Order details and fulfilment

![Order details](docs/screenshots/03-order-details.png)

- The details show the reference, order date, status, every line (product, SKU, unit price, quantity, line total), the grand total and a status **History** timeline.
- Only valid actions appear:

  | Status | Actions |
  |---|---|
  | Placed | Mark as packed · Cancel order |
  | Packed | Mark as shipped · Cancel order |
  | Shipped / Cancelled | None (terminal) |

- **Cancel order** asks for confirmation. On confirmation the status becomes Cancelled and all units go back to stock in one atomic step. Check the Inventory page to see the restored stock.
- If another user changed the order first, the action fails with a clear message and the details reload.

## 4. Inventory

![Inventory](docs/screenshots/05-inventory.png)

The Inventory page lists every product with its SKU, category, unit price, stock and availability badge. You can filter by availability and search by name, SKU or category.

## 5. Mobile

![Mobile](docs/screenshots/06-mobile-dashboard.png)

Below the `lg` breakpoint the sidebar collapses into a menu button. Cards stack, and wide tables scroll horizontally inside their own card.

## 6. Checking the business rules from the command line

PowerShell examples, with the API running:

```powershell
$api = 'http://localhost:4000/api'
$p = (Invoke-RestMethod "$api/products").data
$kettle = $p | Where-Object sku -eq 'KIT-KTL-001'
$throw  = $p | Where-Object sku -eq 'HOM-THR-115'   # out of stock

# Client-sent prices are ignored; the total is calculated on the server
$o = (Invoke-RestMethod "$api/orders" -Method Post -ContentType 'application/json' `
      -Body (@{ items = @(@{ productId = $kettle.id; quantity = 2; priceCents = 1 }) } | ConvertTo-Json -Depth 3)).data
$o.totalCents   # 6998

# The whole order is rejected if any line lacks stock (HTTP 409); the kettle's stock is unchanged
Invoke-RestMethod "$api/orders" -Method Post -ContentType 'application/json' `
  -Body (@{ items = @(@{ productId = $kettle.id; quantity = 1 }, @{ productId = $throw.id; quantity = 1 }) } | ConvertTo-Json -Depth 3)

# Skipping a status is rejected by the API (HTTP 409 INVALID_STATUS_TRANSITION)
Invoke-RestMethod "$api/orders/$($o.id)/status" -Method Patch -ContentType 'application/json' -Body '{"status":"Shipped"}'

# Cancel restores stock; a second cancel returns 409 and restores nothing
Invoke-RestMethod "$api/orders/$($o.id)/status" -Method Patch -ContentType 'application/json' -Body '{"status":"Cancelled"}'
```

Run `npm test` to exercise every rule automatically, including the concurrency scenarios.
