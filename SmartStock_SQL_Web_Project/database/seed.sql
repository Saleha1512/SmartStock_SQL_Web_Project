USE smartstock_db;

INSERT IGNORE INTO categories (name) VALUES
('Electronics'), ('Accessories'), ('Office Supplies'), ('Furniture');

INSERT IGNORE INTO products (name,sku,category_id,price,quantity,reorder_level) VALUES
('Wireless Mouse','ELEC-001',1,599.00,35,8),
('Mechanical Keyboard','ELEC-002',1,2499.00,12,5),
('USB-C Hub','ACC-001',2,1299.00,4,6),
('Notebook Pack','OFF-001',3,199.00,60,10),
('Office Chair','FUR-001',4,5499.00,7,3);

INSERT IGNORE INTO customers (name,email,phone) VALUES
('Aarav Sharma','aarav@example.com','9876543210'),
('Priya Reddy','priya@example.com','9876501234'),
('Rahul Kumar','rahul@example.com','9123456780');