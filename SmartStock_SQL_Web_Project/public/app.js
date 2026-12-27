const $ = id => document.getElementById(id);
let products = [], customers = [], categories = [], salesChart;
const money = n => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(Number(n||0));
async function api(url, options={}) {
  const response = await fetch("/api"+url,{headers:{"Content-Type":"application/json"},...options});
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}
function toast(message){$("toast").textContent=message;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2800)}
function showPage(page){
  document.querySelectorAll(".page").forEach(p=>p.classList.add("hidden"));
  $(page+"-page").classList.remove("hidden");
  document.querySelectorAll(".nav").forEach(n=>n.classList.toggle("active",n.dataset.page===page));
  $("page-title").textContent=page[0].toUpperCase()+page.slice(1);
  if(page==="dashboard")loadDashboard(); if(page==="products")loadProducts();
  if(page==="customers")loadCustomers(); if(page==="orders")loadOrders();
}
document.querySelectorAll(".nav").forEach(b=>b.addEventListener("click",()=>showPage(b.dataset.page)));
async function loadDashboard(){
  try{
    const d=await api("/dashboard");
    $("product-count").textContent=d.totals.productCount;
    $("customer-count").textContent=d.totals.customerCount;
    $("order-count").textContent=d.totals.orderCount;
    $("revenue").textContent=money(d.totals.revenue);
    $("low-stock").innerHTML=d.lowStock.length?d.lowStock.map(p=>`<div class="stock-row"><div><b>${escapeHtml(p.name)}</b><small>${escapeHtml(p.sku)} · Reorder at ${p.reorder_level}</small></div><span class="stock-pill">${p.quantity} left</span></div>`).join(""):'<div class="empty">All products are sufficiently stocked.</div>';
    const labels=d.sales.map(x=>x.sales_month), values=d.sales.map(x=>Number(x.revenue));
    if(salesChart)salesChart.destroy();
    salesChart=new Chart($("sales-chart"),{type:"bar",data:{labels,datasets:[{label:"Revenue (₹)",data:values,backgroundColor:"#7188f4",borderRadius:6}]},options:{responsive:true,plugins:{legend:{display:false}},scales:{y:{beginAtZero:true,grid:{color:"#f0f2f6"}},x:{grid:{display:false}}}}});
  }catch(e){toast(e.message)}
}
async function loadProducts(){
  try{
    products=await api("/products?search="+encodeURIComponent($("product-search").value));
    $("products-table").innerHTML=products.length?products.map(p=>`<tr><td class="product-name">${escapeHtml(p.name)}</td><td>${escapeHtml(p.sku)}</td><td>${escapeHtml(p.category_name||"Uncategorised")}</td><td>${money(p.price)}</td><td>${p.quantity<=p.reorder_level?'<span class="stock-pill">':''}${p.quantity}${p.quantity<=p.reorder_level?' low':''}</td><td><button class="action" onclick="editProduct(${p.id})">Edit</button><button class="action delete" onclick="deleteProduct(${p.id})">Delete</button></td></tr>`).join(""):'<tr><td colspan="6" class="empty">No products found.</td></tr>';
  }catch(e){toast(e.message)}
}
async function loadCategories(){categories=await api("/categories")}
function openProductModal(p=null){
  loadCategories().then(()=>{
    $("modal-title").textContent=p?"Edit product":"Add product";
    $("modal-form").innerHTML=`
      <div class="field"><label>Product name</label><input name="name" required value="${escapeAttr(p?.name||"")}"></div>
      <div class="field"><label>SKU (unique code)</label><input name="sku" required value="${escapeAttr(p?.sku||"")}"></div>
      <div class="field"><label>Category</label><select name="category_id"><option value="">No category</option>${categories.map(c=>`<option value="${c.id}" ${p?.category_id===c.id?"selected":""}>${escapeHtml(c.name)}</option>`).join("")}</select></div>
      <div class="field"><label>Price (₹)</label><input name="price" type="number" min="0" step=".01" required value="${p?.price??""}"></div>
      <div class="field"><label>Available quantity</label><input name="quantity" type="number" min="0" required value="${p?.quantity??0}"></div>
      <div class="field"><label>Reorder alert level</label><input name="reorder_level" type="number" min="0" value="${p?.reorder_level??5}"></div>
      <div class="form-actions"><button type="button" class="secondary" onclick="closeModal()">Cancel</button><button class="primary">Save product</button></div>`;
    $("modal-form").onsubmit=async e=>{e.preventDefault();const body=Object.fromEntries(new FormData(e.target));body.category_id=body.category_id||null;body.price=Number(body.price);body.quantity=Number(body.quantity);body.reorder_level=Number(body.reorder_level);try{await api(p?"/products/"+p.id:"/products",{method:p?"PUT":"POST",body:JSON.stringify(body)});closeModal();toast("Product saved successfully");loadProducts();loadDashboard()}catch(err){toast(err.message)}};
    openModal();
  }).catch(e=>toast(e.message));
}
function editProduct(id){const p=products.find(x=>x.id===id);if(p)openProductModal(p)}
async function deleteProduct(id){if(!confirm("Delete this product?"))return;try{await api("/products/"+id,{method:"DELETE"});toast("Product deleted");loadProducts();loadDashboard()}catch(e){toast(e.message)}}
async function loadCustomers(){
  try{customers=await api("/customers");$("customers-table").innerHTML=customers.length?customers.map(c=>`<tr><td class="product-name">${escapeHtml(c.name)}</td><td>${escapeHtml(c.email||"—")}</td><td>${escapeHtml(c.phone||"—")}</td><td>${new Date(c.created_at).toLocaleDateString("en-IN")}</td></tr>`).join(""):'<tr><td colspan="4" class="empty">No customers yet.</td></tr>'}catch(e){toast(e.message)}
}
function openCustomerModal(){
  $("modal-title").textContent="Add customer";
  $("modal-form").innerHTML=`<div class="field"><label>Customer name</label><input name="name" required></div><div class="field"><label>Email</label><input name="email" type="email"></div><div class="field"><label>Phone</label><input name="phone"></div><div class="form-actions"><button type="button" class="secondary" onclick="closeModal()">Cancel</button><button class="primary">Save customer</button></div>`;
  $("modal-form").onsubmit=async e=>{e.preventDefault();const body=Object.fromEntries(new FormData(e.target));try{await api("/customers",{method:"POST",body:JSON.stringify(body)});closeModal();toast("Customer added");loadCustomers();loadDashboard()}catch(err){toast(err.message)}};openModal();
}
async function loadOrders(){
  try{const orders=await api("/orders");$("orders-table").innerHTML=orders.length?orders.map(o=>`<tr><td class="product-name">#SS-${o.id}</td><td>${escapeHtml(o.customer_name)}</td><td>${new Date(o.order_date).toLocaleDateString("en-IN")}</td><td>${o.item_count}</td><td>${money(o.total_amount)}</td><td><span class="status">${o.status}</span></td></tr>`).join(""):'<tr><td colspan="6" class="empty">No orders have been placed.</td></tr>'}catch(e){toast(e.message)}
}
async function openOrderModal(){
  try{
    customers=await api("/customers");products=await api("/products");
    if(!customers.length||!products.length){toast("Add at least one customer and one product first.");return}
    $("modal-title").textContent="Create new order";
    $("modal-form").innerHTML=`<div class="field"><label>Customer</label><select name="customer_id" required>${customers.map(c=>`<option value="${c.id}">${escapeHtml(c.name)}</option>`).join("")}</select></div><div class="field"><label>Product</label><select name="product_id" required>${products.map(p=>`<option value="${p.id}" ${p.quantity===0?"disabled":""}>${escapeHtml(p.name)} · ${money(p.price)} · ${p.quantity} in stock</option>`).join("")}</select></div><div class="field"><label>Quantity</label><input name="quantity" type="number" min="1" value="1" required></div><p class="muted">This starter form creates one product line per order. Stock is checked and deducted in a database transaction.</p><div class="form-actions"><button type="button" class="secondary" onclick="closeModal()">Cancel</button><button class="primary">Place order</button></div>`;
    $("modal-form").onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);const body={customer_id:Number(f.get("customer_id")),items:[{product_id:Number(f.get("product_id")),quantity:Number(f.get("quantity"))}]};try{const result=await api("/orders",{method:"POST",body:JSON.stringify(body)});closeModal();toast(`Order #SS-${result.id} placed · ${money(result.total)}`);loadOrders();loadDashboard();loadProducts()}catch(err){toast(err.message)}};openModal();
  }catch(e){toast(e.message)}
}
function openModal(){$("modal-backdrop").classList.remove("hidden")}
function closeModal(){$("modal-backdrop").classList.add("hidden")}
function escapeHtml(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function escapeAttr(v){return escapeHtml(v)}
loadDashboard();
