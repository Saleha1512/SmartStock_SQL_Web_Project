const express = require("express");
const router = express.Router();
const db = require("./db");

// Dashboard uses SQL aggregates and a database view.
router.get("/dashboard", async (req, res) => {
  try {
    const [[totals]] = await db.query(`
      SELECT
        (SELECT COUNT(*) FROM products) AS productCount,
        (SELECT COUNT(*) FROM customers) AS customerCount,
        (SELECT COUNT(*) FROM orders) AS orderCount,
        (SELECT COALESCE(SUM(total_amount), 0) FROM orders WHERE status <> 'CANCELLED') AS revenue
    `);
    const [lowStock] = await db.query(
      "SELECT id, name, sku, quantity, reorder_level FROM products WHERE quantity <= reorder_level ORDER BY quantity ASC LIMIT 8"
    );
    const [sales] = await db.query("SELECT * FROM v_monthly_sales ORDER BY sales_month DESC LIMIT 6");
    res.json({ totals, lowStock, sales: sales.reverse() });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// Products: list, create, update and delete.
router.get("/products", async (req, res) => {
  try {
    const q = `%${req.query.search || ""}%`;
    const [rows] = await db.query(`
      SELECT p.*, c.name AS category_name
      FROM products p LEFT JOIN categories c ON c.id = p.category_id
      WHERE p.name LIKE ? OR p.sku LIKE ?
      ORDER BY p.id DESC`, [q, q]);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post("/products", async (req, res) => {
  const { name, sku, category_id, price, quantity, reorder_level } = req.body;
  if (!name || !sku || Number(price) < 0 || Number(quantity) < 0) {
    return res.status(400).json({ error: "Enter a name, SKU and valid price/quantity." });
  }
  try {
    const [result] = await db.query(
      `INSERT INTO products (name, sku, category_id, price, quantity, reorder_level)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [name, sku, category_id || null, price, quantity, reorder_level ?? 5]
    );
    res.status(201).json({ id: result.insertId, message: "Product added" });
  } catch (err) {
    res.status(400).json({ error: err.code === "ER_DUP_ENTRY" ? "SKU already exists." : err.message });
  }
});

router.put("/products/:id", async (req, res) => {
  const { name, sku, category_id, price, quantity, reorder_level } = req.body;
  try {
    const [result] = await db.query(
      `UPDATE products SET name=?, sku=?, category_id=?, price=?, quantity=?, reorder_level=?
       WHERE id=?`,
      [name, sku, category_id || null, price, quantity, reorder_level ?? 5, req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ error: "Product not found" });
    res.json({ message: "Product updated" });
  } catch (err) { res.status(400).json({ error: err.message }); }
});

router.delete("/products/:id", async (req, res) => {
  try {
    const [result] = await db.query("DELETE FROM products WHERE id=?", [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ error: "Product not found" });
    res.json({ message: "Product deleted" });
  } catch (err) {
    res.status(400).json({ error: "This product may be used in an existing order and cannot be deleted." });
  }
});

// Categories and customers.
router.get("/categories", async (req, res) => {
  const [rows] = await db.query("SELECT * FROM categories ORDER BY name");
  res.json(rows);
});
router.get("/customers", async (req, res) => {
  const [rows] = await db.query("SELECT * FROM customers ORDER BY id DESC");
  res.json(rows);
});
router.post("/customers", async (req, res) => {
  const { name, email, phone } = req.body;
  if (!name) return res.status(400).json({ error: "Customer name is required." });
  try {
    const [r] = await db.query(
      "INSERT INTO customers (name,email,phone) VALUES (?,?,?)",
      [name, email || null, phone || null]
    );
    res.status(201).json({ id: r.insertId, message: "Customer added" });
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// Order creation is a SQL transaction. Stock is locked and checked before deduction.
router.get("/orders", async (req, res) => {
  const [rows] = await db.query(`
    SELECT o.id, o.order_date, o.status, o.total_amount, c.name AS customer_name,
           COUNT(oi.id) AS item_count
    FROM orders o JOIN customers c ON c.id=o.customer_id
    LEFT JOIN order_items oi ON oi.order_id=o.id
    GROUP BY o.id ORDER BY o.id DESC`);
  res.json(rows);
});

router.post("/orders", async (req, res) => {
  const { customer_id, items } = req.body;
  if (!customer_id || !Array.isArray(items) || items.length === 0)
    return res.status(400).json({ error: "Choose a customer and at least one product." });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    let total = 0;
    const checked = [];
    for (const item of items) {
      const qty = Number(item.quantity);
      if (!Number.isInteger(qty) || qty <= 0) throw new Error("Each item quantity must be a positive whole number.");
      const [rows] = await conn.query("SELECT id, name, price, quantity FROM products WHERE id=? FOR UPDATE", [item.product_id]);
      if (!rows.length) throw new Error("A selected product does not exist.");
      const product = rows[0];
      if (product.quantity < qty) throw new Error(`Not enough stock for ${product.name}. Available: ${product.quantity}`);
      total += Number(product.price) * qty;
      checked.push({ product, qty });
    }
    const [order] = await conn.query(
      "INSERT INTO orders (customer_id,total_amount,status) VALUES (?,?,'PLACED')",
      [customer_id, total]
    );
    for (const item of checked) {
      await conn.query(
        "INSERT INTO order_items (order_id,product_id,quantity,unit_price) VALUES (?,?,?,?)",
        [order.insertId, item.product.id, item.qty, item.product.price]
      );
      await conn.query("UPDATE products SET quantity=quantity-? WHERE id=?", [item.qty, item.product.id]);
    }
    await conn.commit();
    res.status(201).json({ id: order.insertId, total, message: "Order placed and stock updated." });
  } catch (err) {
    await conn.rollback();
    res.status(400).json({ error: err.message });
  } finally { conn.release(); }
});

module.exports = router;