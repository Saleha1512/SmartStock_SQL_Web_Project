# SmartStock – Inventory & Order Management System

A beginner-friendly full-stack web development project with a strong SQL/database focus. It demonstrates CRUD operations, relational database design, joins, aggregate queries, indexes, a SQL view, a stored procedure, and transaction-safe order processing.

## Features
- Dashboard with product, customer, order and revenue totals.
- Monthly sales chart and low-stock alerts.
- Product CRUD (create, read, update, delete), search and category assignment.
- Customer registration and directory.
- Order creation with stock validation and automatic stock deduction.
- SQL transaction with `SELECT ... FOR UPDATE` to prevent overselling.
- Responsive web interface.

## Technology stack
- Frontend: HTML5, CSS3, JavaScript, Chart.js
- Backend: Node.js, Express.js, REST API
- Database: MySQL 8+

## Setup (Windows)
1. Install Node.js LTS and MySQL Community Server (or XAMPP).
2. Open MySQL Workbench or phpMyAdmin.
3. Run `database/schema.sql` first, then `database/seed.sql`.
4. Open this project folder in VS Code.
5. Open the terminal and run:
   ```bash
   npm install
   ```
6. Copy `.env.example` to a new file named `.env`.
7. Update `DB_USER` and `DB_PASSWORD` in `.env` with your local MySQL credentials.
8. Start the app:
   ```bash
   npm start
   ```
9. Open `http://localhost:3000`.

## Example SQL concepts to explain in an interview

### 1. JOIN
The product listing joins `products` with `categories` to show the category name:
```sql
SELECT p.name, p.sku, c.name AS category_name
FROM products p
LEFT JOIN categories c ON c.id = p.category_id;
```

### 2. Aggregate functions
The dashboard uses `COUNT()` and `SUM()` to calculate totals:
```sql
SELECT COUNT(*) AS total_orders, SUM(total_amount) AS revenue
FROM orders
WHERE status <> 'CANCELLED';
```

### 3. GROUP BY and VIEW
`v_monthly_sales` groups order data by month and provides reusable sales reporting.

### 4. Transaction
Order creation runs `BEGIN`, validates stock under row locks, inserts the order and order items, updates inventory, then `COMMIT`s. If anything fails, it uses `ROLLBACK`. This prevents an order from partially updating the database.

### 5. Stored procedure
Run `CALL GetLowStockProducts();` in MySQL to retrieve products that need restocking.

## Main database relationships
- One category can have many products.
- One customer can have many orders.
- One order can have many order items.
- Each order item refers to one product.

## API overview
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/dashboard` | Dashboard metrics |
| GET | `/api/products` | List/search products |
| POST | `/api/products` | Add product |
| PUT | `/api/products/:id` | Update product |
| DELETE | `/api/products/:id` | Delete product |
| GET | `/api/categories` | List categories |
| GET | `/api/customers` | List customers |
| POST | `/api/customers` | Add customer |
| GET | `/api/orders` | Order history |
| POST | `/api/orders` | Place an order |

## Before publishing to GitHub
- Never upload your `.env` file or real database password.
- Keep `.env` in `.gitignore`.
- Add screenshots of the dashboard, products, and orders to your repository.
- Test the app locally and be prepared to explain the SQL queries and transaction.

## Possible future improvements
- User login and role-based access (admin/staff).
- Multiple products in one order.
- Edit order status and cancellation with stock restoration.
- Export reports to CSV/PDF.
- Pagination and server-side filtering.
